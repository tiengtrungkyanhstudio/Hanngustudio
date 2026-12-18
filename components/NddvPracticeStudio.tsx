'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Crown,
  Keyboard,
  Languages,
  Layers,
  Lock,
  Mic,
  Repeat2,
  RotateCcw,
  Sparkles,
  Volume2,
  Zap,
} from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import { BeijingPhoneticRecorder } from '@/components/BeijingPhoneticRecorder';
import { QuickGuideButton } from '@/components/QuickGuideButton';
import { QuickSignInModal } from '@/components/QuickSignInModal';
import { VietQrCheckoutModal } from '@/components/VietQrCheckoutModal';
import { useBeijingTTS } from '@/hooks/useBeijingTTS';
import { DEFAULT_HSK1_PRODUCT } from '@/lib/digitalProducts';
import { shuffleList } from '@/lib/hsk1SrsEngine';
import {
  buildAdaptiveNddvSession,
  createEmptyMastery,
  DEFAULT_NDDV_EXERCISES,
  diagnoseNddvPillars,
  getMasteryTierLabel,
  getPillarPercent,
  getRemainingAiQuota,
  gradeHanziInput,
  gradePinyinInput,
  gradeZhToViKeywords,
  loadNddvExercises,
  loadUserNddvProgress,
  NDDV_CONTEXT_LABEL_MAP,
  NDDV_CONTEXT_OPTIONS,
  NDDV_PILLAR_META,
  recordNddvAttemptAndMastery,
  type HanziGradeResult,
  type KeywordGradeResult,
  type NddvExercise,
  type NddvHskLevel,
  type NddvPillar,
  type PinyinGradeResult,
  type UserNddvMastery,
} from '@/lib/nddvData';
import { NDDV_DAILY_AI_LIMIT } from '@/lib/nddvPricing';
import type { PhoneticAnalysisResult } from '@/lib/phoneticAnalysisTypes';
import { getBrowserSupabaseClient } from '@/lib/supabase';

type LevelFilter = 'all' | NddvHskLevel;
type PracticeMode = 'adaptive' | 'speaking' | 'pinyin' | 'hanzi' | 'translate' | 'reverse';
type ViToZhSubMode = 'tiles' | 'type';

interface InstantFeedbackState {
  isCorrect: boolean;
  isToneMismatch?: boolean;
  score: number;
  message: string;
  aiSuggestion?: string;
  pinyinResult?: PinyinGradeResult;
  hanziResult?: HanziGradeResult;
  keywordResult?: KeywordGradeResult;
}

const PILLAR_ORDER: NddvPillar[] = ['nghe', 'doc', 'dich', 'viet'];

export function NddvPracticeStudio() {
  const { user, loading: authLoading } = useAuth();
  const { speak } = useBeijingTTS();
  const isAdmin = Boolean(user && isOfficialAdminEmail(user.email));

  const [exercises, setExercises] = useState<NddvExercise[]>(DEFAULT_NDDV_EXERCISES);
  const [mastery, setMastery] = useState<UserNddvMastery>(createEmptyMastery);
  const [wrongIds, setWrongIds] = useState<Set<string>>(new Set());
  const [cloudSynced, setCloudSynced] = useState(false);
  const [unlockedLevels, setUnlockedLevels] = useState<Record<NddvHskLevel, boolean>>({
    1: false,
    2: false,
    3: false,
  });

  // Filters
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('all');
  const [contextFilter, setContextFilter] = useState<string>('all');
  const [activeMode, setActiveMode] = useState<PracticeMode>('adaptive');

  // Session runner state
  const [sessionQueue, setSessionQueue] = useState<NddvExercise[]>([]);
  const [sessionIndex, setSessionIndex] = useState(0);
  const [sessionCorrect, setSessionCorrect] = useState(0);
  const [sessionFinished, setSessionFinished] = useState(false);
  const [sessionLabel, setSessionLabel] = useState('Phiên khắc phục điểm yếu 60/25/15');

  // Per-question interactive input state
  const [textInput, setTextInput] = useState('');
  const [viToZhSubMode, setViToZhSubMode] = useState<ViToZhSubMode>('tiles');
  const [shuffledTiles, setShuffledTiles] = useState<{ id: string; text: string }[]>([]);
  const [pickedTileIds, setPickedTileIds] = useState<string[]>([]);
  const [mcOptions, setMcOptions] = useState<string[]>([]);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<InstantFeedbackState | null>(null);
  const [aiGradingLoading, setAiGradingLoading] = useState(false);
  const [aiErrorMsg, setAiErrorMsg] = useState<string | null>(null);

  // Modals
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const hasAnyVip = isAdmin || unlockedLevels[1] || unlockedLevels[2] || unlockedLevels[3];
  const remainingAiQuota = isAdmin ? NDDV_DAILY_AI_LIMIT : getRemainingAiQuota(mastery);

  // Load exercises from Supabase (with 48 built-in fallback)
  useEffect(() => {
    let active = true;
    void loadNddvExercises().then((res) => {
      if (!active) return;
      setExercises(res.exercises);
    });
    return () => {
      active = false;
    };
  }, []);

  // Load mastery & wrong history
  useEffect(() => {
    if (authLoading) return;
    let active = true;
    void loadUserNddvProgress(user?.id).then((res) => {
      if (!active) return;
      setMastery(res.mastery);
      setWrongIds(res.wrongIds);
      setCloudSynced(res.cloudSynced);
    });
    return () => {
      active = false;
    };
  }, [authLoading, user?.id]);

  // Verify HSK 1/2/3/Combo unlock status
  const checkAccess = useCallback(async () => {
    if (!user) {
      setUnlockedLevels({ 1: false, 2: false, 3: false });
      return;
    }
    if (isAdmin) {
      setUnlockedLevels({ 1: true, 2: true, 3: true });
      return;
    }
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) return;
      const res = await fetch('/api/nddv/access', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const payload = (await res.json()) as {
          ok?: boolean;
          levels?: Record<string, boolean>;
        };
        if (payload.ok && payload.levels) {
          setUnlockedLevels({
            1: Boolean(payload.levels['1']),
            2: Boolean(payload.levels['2']),
            3: Boolean(payload.levels['3']),
          });
        }
      }
    } catch {
      // default free
    }
  }, [isAdmin, user]);

  useEffect(() => {
    void checkAccess();
  }, [checkAccess]);

  const isExerciseUnlocked = useCallback(
    (ex: NddvExercise) => isAdmin || unlockedLevels[ex.hsk_level] || ex.is_free_sample,
    [isAdmin, unlockedLevels]
  );

  // Free sample counts per level
  const freeCounts = useMemo(() => {
    const map: Record<NddvHskLevel, { free: number; total: number }> = {
      1: { free: 0, total: 0 },
      2: { free: 0, total: 0 },
      3: { free: 0, total: 0 },
    };
    for (const ex of exercises) {
      map[ex.hsk_level].total += 1;
      if (ex.is_free_sample) map[ex.hsk_level].free += 1;
    }
    return map;
  }, [exercises]);

  const eligiblePool = useMemo(() => {
    return exercises.filter((ex) => {
      if (levelFilter !== 'all' && ex.hsk_level !== levelFilter) return false;
      if (contextFilter !== 'all' && ex.context_tag !== contextFilter) return false;
      return isExerciseUnlocked(ex);
    });
  }, [contextFilter, exercises, isExerciseUnlocked, levelFilter]);

  const lockedCountInFilter = useMemo(() => {
    return exercises.filter((ex) => {
      if (levelFilter !== 'all' && ex.hsk_level !== levelFilter) return false;
      if (contextFilter !== 'all' && ex.context_tag !== contextFilter) return false;
      return !isExerciseUnlocked(ex);
    }).length;
  }, [contextFilter, exercises, isExerciseUnlocked, levelFilter]);

  const diagnosis = useMemo(() => diagnoseNddvPillars(mastery), [mastery]);

  const currentExercise = sessionQueue[sessionIndex] ?? null;

  // Prepare per-question tiles / choices whenever currentExercise changes
  useEffect(() => {
    setTextInput('');
    setSelectedOption(null);
    setFeedback(null);
    setAiErrorMsg(null);
    setPickedTileIds([]);

    if (!currentExercise) {
      setShuffledTiles([]);
      setMcOptions([]);
      return;
    }

    if (currentExercise.exercise_type === 'vi_to_zh') {
      const tokens =
        currentExercise.tile_tokens.length > 0
          ? currentExercise.tile_tokens
          : Array.from(currentExercise.hanzi);
      const combined = [...tokens, ...currentExercise.distractor_options.slice(0, 2)];
      setShuffledTiles(
        shuffleList(combined).map((text, idx) => ({ id: `${currentExercise.id}-t-${idx}`, text }))
      );
      setViToZhSubMode('tiles');
    } else if (currentExercise.exercise_type === 'reverse_recall') {
      const pool = Array.from(
        new Set([currentExercise.hanzi, ...currentExercise.distractor_options.slice(0, 3)])
      );
      setMcOptions(shuffleList(pool));
    } else if (currentExercise.exercise_type === 'reverse_pair') {
      const pair = [currentExercise.hanzi, currentExercise.reverse_pair_hanzi].filter(Boolean);
      setMcOptions(shuffleList(pair));
    } else {
      setShuffledTiles([]);
      setMcOptions([]);
    }
  }, [currentExercise]);

  const startSession = useCallback(
    (mode: PracticeMode) => {
      setActiveMode(mode);
      setSessionFinished(false);
      setSessionIndex(0);
      setSessionCorrect(0);

      let pool = eligiblePool;
      if (mode === 'speaking') {
        pool = eligiblePool.filter((e) => e.exercise_type === 'speaking_audio');
        setSessionLabel('Luyện Nói Audio Blob (Trụ cột Nghe)');
      } else if (mode === 'pinyin') {
        pool = eligiblePool.filter((e) => e.exercise_type === 'type_pinyin');
        setSessionLabel('Gõ Pinyin chuẩn thanh điệu (Trụ cột Viết)');
      } else if (mode === 'hanzi') {
        pool = eligiblePool.filter((e) => e.exercise_type === 'type_hanzi');
        setSessionLabel('Gõ chữ Hán trực tiếp (Trụ cột Viết)');
      } else if (mode === 'translate') {
        pool = eligiblePool.filter(
          (e) => e.exercise_type === 'zh_to_vi' || e.exercise_type === 'vi_to_zh'
        );
        setSessionLabel('Dịch 2 đầu Trung ↔ Việt (Trụ cột Dịch)');
      } else if (mode === 'reverse') {
        pool = eligiblePool.filter(
          (e) => e.exercise_type === 'reverse_recall' || e.exercise_type === 'reverse_pair'
        );
        setSessionLabel('Đảo ngược từ & Cặp đảo chữ (Trụ cột Đọc)');
      } else {
        setSessionLabel('Luyện nhanh 10 câu khắc phục điểm yếu (60/25/15)');
      }

      if (mode === 'adaptive') {
        setSessionQueue(buildAdaptiveNddvSession(pool, mastery, wrongIds, 10));
      } else {
        // Fallback to full level pool if the context filter has 0 items for this specific mode
        const effectivePool =
          pool.length > 0
            ? pool
            : exercises.filter((ex) => {
                if (levelFilter !== 'all' && ex.hsk_level !== levelFilter) return false;
                if (!isExerciseUnlocked(ex)) return false;
                if (mode === 'speaking') return ex.exercise_type === 'speaking_audio';
                if (mode === 'pinyin') return ex.exercise_type === 'type_pinyin';
                if (mode === 'hanzi') return ex.exercise_type === 'type_hanzi';
                if (mode === 'translate')
                  return ex.exercise_type === 'zh_to_vi' || ex.exercise_type === 'vi_to_zh';
                return ex.exercise_type === 'reverse_recall' || ex.exercise_type === 'reverse_pair';
              });
        setSessionQueue(shuffleList(effectivePool).slice(0, 10));
      }
    },
    [eligiblePool, exercises, isExerciseUnlocked, levelFilter, mastery, wrongIds]
  );

  // Auto-seed initial session once exercises load
  useEffect(() => {
    if (sessionQueue.length === 0 && !sessionFinished && eligiblePool.length > 0) {
      setSessionQueue(buildAdaptiveNddvSession(eligiblePool, mastery, wrongIds, 10));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eligiblePool.length]);

  const recordOutcome = async (
    ex: NddvExercise,
    outcome: { isCorrect: boolean; userAnswer: string; score: number; aiFeedback?: string },
    consumeAiQuota = false
  ) => {
    if (outcome.isCorrect) {
      setSessionCorrect((c) => c + 1);
      setWrongIds((prev) => {
        const next = new Set(prev);
        next.delete(ex.id);
        return next;
      });
    } else {
      setWrongIds((prev) => new Set(prev).add(ex.id));
    }

    const nextMastery = await recordNddvAttemptAndMastery(
      user?.id,
      mastery,
      {
        exercise_id: ex.id,
        hsk_level: ex.hsk_level,
        pillar: ex.pillar,
        exercise_type: ex.exercise_type,
        is_correct: outcome.isCorrect,
        user_answer: outcome.userAnswer,
        score: outcome.score,
        ai_feedback: outcome.aiFeedback,
        created_at: new Date().toISOString(),
      },
      { consumeAiQuota }
    );
    setMastery(nextMastery);
  };

  const handleGradePinyin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentExercise || feedback) return;
    const result = gradePinyinInput(textInput, currentExercise.pinyin);
    const isCorrect = result.status === 'correct';
    setFeedback({
      isCorrect,
      isToneMismatch: result.status === 'tone_mismatch',
      score: result.score,
      message: result.message,
      pinyinResult: result,
    });
    await recordOutcome(currentExercise, {
      isCorrect,
      userAnswer: textInput,
      score: result.score,
    });
  };

  const handleGradeHanzi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentExercise || feedback) return;
    const result = gradeHanziInput(textInput, currentExercise.hanzi);
    const isCorrect = result.status === 'correct';
    setFeedback({
      isCorrect,
      score: result.score,
      message: result.message,
      hanziResult: result,
    });
    await recordOutcome(currentExercise, {
      isCorrect,
      userAnswer: textInput,
      score: result.score,
    });
  };

  const handleGradeZhToViLocal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentExercise || feedback) return;
    const result = gradeZhToViKeywords(
      textInput,
      currentExercise.keywords_vi,
      currentExercise.meaning_vi
    );
    const isCorrect = result.status === 'correct';
    setFeedback({
      isCorrect,
      score: result.score,
      message: result.message,
      keywordResult: result,
    });
    await recordOutcome(currentExercise, {
      isCorrect,
      userAnswer: textInput,
      score: result.score,
    });
  };

  const handleGradeViToZh = async () => {
    if (!currentExercise || feedback) return;
    const builtSentence =
      viToZhSubMode === 'tiles'
        ? pickedTileIds
            .map((id) => shuffledTiles.find((t) => t.id === id)?.text ?? '')
            .join('')
        : textInput;
    const result = gradeHanziInput(builtSentence, currentExercise.hanzi);
    const isCorrect = result.status === 'correct';
    setFeedback({
      isCorrect,
      score: result.score,
      message: result.message,
      hanziResult: result,
    });
    await recordOutcome(currentExercise, {
      isCorrect,
      userAnswer: builtSentence,
      score: result.score,
    });
  };

  const handleSelectChoice = async (opt: string) => {
    if (!currentExercise || feedback) return;
    setSelectedOption(opt);
    const isCorrect = opt === currentExercise.hanzi;
    setFeedback({
      isCorrect,
      score: isCorrect ? 100 : 0,
      message: isCorrect
        ? `Chính xác! ${currentExercise.hanzi} (${currentExercise.pinyin}) = ${currentExercise.meaning_vi}.`
        : `Chưa đúng. Đáp án chuẩn là ${currentExercise.hanzi} (${currentExercise.pinyin}) — ${currentExercise.meaning_vi}.`,
    });
    await recordOutcome(currentExercise, {
      isCorrect,
      userAnswer: opt,
      score: isCorrect ? 100 : 0,
    });
  };

  const handleSpeakingEvaluated = async (result: PhoneticAnalysisResult) => {
    if (!currentExercise) return;
    const score = Math.max(0, Math.min(100, Math.round(result.overall_score)));
    const isCorrect = score >= 70;
    setFeedback({
      isCorrect,
      score,
      message: isCorrect
        ? `Đạt chuẩn phát âm (${score}/100 điểm)! ${result.mouth_tongue_tip}`
        : `Cần luyện thêm (${score}/100 điểm). ${result.mouth_tongue_tip}`,
    });
    await recordOutcome(
      currentExercise,
      {
        isCorrect,
        userAnswer: result.heard_raw_pinyin,
        score,
        aiFeedback: result.mouth_tongue_tip,
      },
      true
    );
  };

  const handleAiGradeTranslation = async (direction: 'zh_to_vi' | 'vi_to_zh') => {
    if (!currentExercise) return;
    setAiErrorMsg(null);
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    if (!hasAnyVip) {
      setCheckoutOpen(true);
      return;
    }
    const candidate =
      direction === 'vi_to_zh' && viToZhSubMode === 'tiles'
        ? pickedTileIds
            .map((id) => shuffledTiles.find((t) => t.id === id)?.text ?? '')
            .join('')
        : textInput;
    if (!candidate.trim()) {
      setAiErrorMsg('Hãy nhập hoặc xếp câu trả lời trước khi nhờ AI chấm.');
      return;
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setAiGradingLoading(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) {
        setAuthModalOpen(true);
        return;
      }

      const res = await fetch('/api/nddv/ai-grade', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          direction,
          sourceText: direction === 'zh_to_vi' ? currentExercise.hanzi : currentExercise.meaning_vi,
          referenceText: direction === 'zh_to_vi' ? currentExercise.meaning_vi : currentExercise.hanzi,
          userAnswer: candidate,
          hskLevel: currentExercise.hsk_level,
        }),
      });
      const payload = (await res.json()) as {
        ok?: boolean;
        error?: string;
        isCorrect?: boolean;
        score?: number;
        feedback?: string;
        naturalSuggestion?: string;
        quotaUsed?: number;
      };

      if (!res.ok || !payload.ok) {
        setAiErrorMsg(payload.error || 'Chưa thể gọi AI lúc này. Bạn có thể dùng chấm nhanh 0đ.');
        return;
      }

      const isCorrect = Boolean(payload.isCorrect);
      const score = Number(payload.score ?? (isCorrect ? 85 : 50));
      setFeedback({
        isCorrect,
        score,
        message: `AI chấm (${score}/100): ${payload.feedback ?? ''}`,
        aiSuggestion: payload.naturalSuggestion,
      });

      if (!feedback) {
        await recordOutcome(
          currentExercise,
          {
            isCorrect,
            userAnswer: candidate,
            score,
            aiFeedback: payload.feedback,
          },
          true
        );
      } else if (typeof payload.quotaUsed === 'number') {
        setMastery((prev) => ({
          ...prev,
          ai_quota_used: payload.quotaUsed ?? prev.ai_quota_used + 1,
        }));
      }
    } catch {
      setAiErrorMsg('Mất kết nối tới máy chủ AI. Bạn vẫn có thể chấm nhanh 0đ bình thường.');
    } finally {
      setAiGradingLoading(false);
    }
  };

  const handleNextQuestion = () => {
    if (sessionIndex + 1 >= sessionQueue.length) {
      setSessionFinished(true);
    } else {
      setSessionIndex((i) => i + 1);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 pb-28 sm:px-6 sm:py-8">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/luyen-tap"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5]"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span>Về mục Luyện tập</span>
          </Link>
          <span className="text-xs text-[var(--text-muted)]">
            {user ? (cloudSynced ? 'Đồng bộ Supabase' : 'Lưu cục bộ an toàn') : 'Chế độ khách dùng thử'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-[11px] font-semibold text-[var(--text-muted)]">
            AI hôm nay: <strong className="text-[#0F294A] dark:text-[#D4AF37]">{remainingAiQuota}/{NDDV_DAILY_AI_LIMIT}</strong> lượt
          </span>
          <QuickGuideButton guideSlug="luyen-tap-chuan-nddv" label="Hướng dẫn ?" />
        </div>
      </div>

      {/* Hero Header + 4 NDĐV Mastery Bars + Diagnosis */}
      <section className="rounded-2xl border border-[#D4AF37]/45 bg-[#0F294A] p-5 text-[#FAF8F5] sm:p-6">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-center">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#D4AF37]">
              <Sparkles className="h-4 w-4" />
              <span>Tiêu Chuẩn Riêng NDĐV · HSK 1 – 2 – 3 (3.0)</span>
            </span>
            <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
              Nghe – Đọc – Dịch – Viết Thích Ứng
            </h1>
            <p className="text-xs leading-relaxed text-[#FAF8F5]/80 sm:text-sm">
              90% bài tập chấm tự động 0đ siêu tốc (gõ Pinyin, gõ chữ Hán, xếp thẻ, đảo từ); thuật
              toán <strong>60/25/15</strong> tập trung đánh thẳng vào trụ cột bạn còn yếu nhất.
            </p>

            {/* 2 Instant Diagnosis Lines */}
            <div className="space-y-1.5 rounded-xl border border-[#FAF8F5]/15 bg-[#FAF8F5]/10 p-3.5 text-xs">
              <p>
                <strong className="text-[#5EEAD4]">Điểm mạnh nhất:</strong>{' '}
                {NDDV_PILLAR_META[diagnosis.strongest.pillar].title}{' '}
                <span className="font-mono-tabular font-bold text-white">
                  ({diagnosis.strongest.percent}%)
                </span>
              </p>
              <p>
                <strong className="text-[#FBBF24]">Điểm cần khắc phục ngay:</strong>{' '}
                {NDDV_PILLAR_META[diagnosis.weakest.pillar].title}{' '}
                <span className="font-mono-tabular font-bold text-[#D4AF37]">
                  ({diagnosis.weakest.percent}%)
                </span>
              </p>
            </div>

            <button
              type="button"
              onClick={() => startSession('adaptive')}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-5 text-xs font-bold text-[#0F294A] transition-colors hover:bg-[#E5C158] cursor-pointer sm:text-sm"
            >
              <Zap className="h-4 w-4" />
              <span>Luyện nhanh 10 câu khắc phục điểm yếu</span>
            </button>
          </div>

          {/* 4 Mastery Bars */}
          <div className="space-y-3 rounded-xl border border-[#FAF8F5]/15 bg-[#FAF8F5]/5 p-4">
            {PILLAR_ORDER.map((pillar) => {
              const pct = getPillarPercent(mastery, pillar);
              const total = mastery[`${pillar}_total`];
              const tier = getMasteryTierLabel(pct);
              const barColor =
                tier.tone === 'high' || tier.tone === 'pass'
                  ? 'bg-[#0D9488]'
                  : tier.tone === 'mid'
                  ? 'bg-[#D4AF37]'
                  : 'bg-[#D97706]';

              return (
                <div key={pillar} className="space-y-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                    <span className="font-bold text-white">
                      <span className="mr-1.5 inline-flex h-5 w-5 items-center justify-center rounded bg-[#D4AF37] text-[11px] font-bold text-[#0F294A]">
                        {NDDV_PILLAR_META[pillar].code}
                      </span>
                      {NDDV_PILLAR_META[pillar].title}
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#FAF8F5]/80">
                      <strong className="text-white">{pct}%</strong> · {tier.label}
                      {total > 0 ? ` (${total} câu)` : ''}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#FAF8F5]/15">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${Math.max(total > 0 ? 4 : 0, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Level Bar & 9 Context Filter Bar */}
      <section className="space-y-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          {([
            { key: 'all', label: 'Tất cả cấp' },
            { key: 1, label: 'HSK 1 (3.0)' },
            { key: 2, label: 'HSK 2 (3.0)' },
            { key: 3, label: 'HSK 3 (3.0)' },
          ] as { key: LevelFilter; label: string }[]).map((lv) => {
            const active = levelFilter === lv.key;
            const isUnlocked = lv.key === 'all' ? hasAnyVip : isAdmin || unlockedLevels[lv.key];
            const counts = lv.key === 'all' ? null : freeCounts[lv.key];
            return (
              <button
                key={String(lv.key)}
                type="button"
                onClick={() => {
                  setLevelFilter(lv.key);
                  setSessionQueue([]);
                  setSessionFinished(false);
                }}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3.5 text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'border-[#D4AF37] bg-[#0F294A] text-[#FAF8F5]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5]'
                }`}
              >
                {!isUnlocked && lv.key !== 'all' && <Lock className="h-3 w-3 text-[#D4AF37]" />}
                <span>{lv.label}</span>
                {counts && !isUnlocked && (
                  <span className="text-[10px] font-medium opacity-80">
                    ({counts.free} thử)
                  </span>
                )}
              </button>
            );
          })}

          {lockedCountInFilter > 0 && !isAdmin && (
            <Link
              href="/tai-lieu#bang-gia-tron-doi"
              className="ml-auto inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-[#FAF8F5] px-3 text-xs font-bold text-[#0F294A] hover:bg-[#D4AF37]/15 dark:bg-[#1E232E] dark:text-[#D4AF37]"
            >
              <Crown className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>Mở thêm {lockedCountInFilter} câu VIP trọn đời</span>
            </Link>
          )}
        </div>

        {/* 9 Real-world Context Chips */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {NDDV_CONTEXT_OPTIONS.map((ctx) => {
            const active = contextFilter === ctx.slug;
            return (
              <button
                key={ctx.slug}
                type="button"
                onClick={() => {
                  setContextFilter(ctx.slug);
                  setSessionQueue([]);
                  setSessionFinished(false);
                }}
                className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#D4AF37] text-[#0F294A]'
                    : 'border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:border-[#D4AF37] hover:text-[#0F294A] dark:hover:text-[#FAF8F5]'
                }`}
              >
                {ctx.label}
              </button>
            );
          })}
        </div>

        {/* 5+ Practice Mode Switcher */}
        <div className="flex flex-wrap gap-2 border-t border-[var(--border-hairline)] pt-3">
          {([
            { id: 'adaptive', label: 'Thích ứng 60/25/15', icon: Zap },
            { id: 'speaking', label: 'Nói (Audio Blob)', icon: Mic },
            { id: 'pinyin', label: 'Gõ Pinyin', icon: Keyboard },
            { id: 'hanzi', label: 'Gõ chữ Hán', icon: Layers },
            { id: 'translate', label: 'Dịch 2 đầu Trung ↔ Việt', icon: Languages },
            { id: 'reverse', label: 'Đảo từ & Cặp dễ nhầm', icon: Repeat2 },
          ] as { id: PracticeMode; label: string; icon: React.ComponentType<{ className?: string }> }[]).map(
            (m) => {
              const Icon = m.icon;
              const active = activeMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => startSession(m.id)}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition-colors cursor-pointer ${
                    active
                      ? 'border-[#0F294A] bg-[#0F294A] text-white'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 text-[#D4AF37]" />
                  <span>{m.label}</span>
                </button>
              );
            }
          )}
        </div>
      </section>

      {/* Active Interactive Exercise Runner */}
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-7">
        {sessionQueue.length === 0 ? (
          <div className="space-y-3 py-8 text-center">
            <p className="font-display text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5]">
              Chưa có câu hỏi khớp bộ lọc hiện tại
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Hãy chọn &ldquo;Tất cả&rdquo; ở bối cảnh hoặc bấm nút bên dưới để bắt đầu phiên 10 câu.
            </p>
            <button
              type="button"
              onClick={() => {
                setContextFilter('all');
                startSession('adaptive');
              }}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#D4AF37] px-5 text-xs font-bold text-[#0F294A] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Tải bộ 10 câu mới</span>
            </button>
          </div>
        ) : sessionFinished ? (
          <div className="mx-auto max-w-lg space-y-4 py-6 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-[#0D9488]" />
            <h2 className="font-display text-2xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
              Hoàn thành phiên luyện: {sessionCorrect}/{sessionQueue.length} câu đạt
            </h2>
            <p className="text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
              Bảng điểm chuẩn NDĐV của bạn đã được cập nhật tức thì. Hãy tiếp tục 1 phiên mới để
              nâng trụ cột yếu nhất lên trên 75%!
            </p>
            <div className="flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={() => startSession('adaptive')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#D4AF37] px-5 text-xs font-bold text-[#0F294A] cursor-pointer"
              >
                <Zap className="h-4 w-4" />
                <span>Luyện tiếp 10 câu khắc phục điểm yếu</span>
              </button>
              <button
                type="button"
                onClick={() => startSession(activeMode)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 text-xs font-bold cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Làm lại chế độ này</span>
              </button>
            </div>
          </div>
        ) : (
          currentExercise && (
            <div className="mx-auto max-w-2xl space-y-5">
              {/* Session Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-[#0F294A] px-2 py-0.5 font-bold text-[#D4AF37]">
                    HSK {currentExercise.hsk_level}
                  </span>
                  <span className="rounded bg-[#FAF8F5] px-2 py-0.5 font-semibold text-[#0F294A] dark:bg-[#1E232E] dark:text-[#FAF8F5]">
                    {NDDV_CONTEXT_LABEL_MAP.get(currentExercise.context_tag) ?? currentExercise.context_tag}
                  </span>
                  <span className="font-semibold text-[var(--text-muted)]">
                    Trụ cột {NDDV_PILLAR_META[currentExercise.pillar].code}
                  </span>
                </div>
                <span className="font-mono-tabular font-bold text-[#0F294A] dark:text-[#D4AF37]">
                  {sessionLabel} · Câu {sessionIndex + 1}/{sessionQueue.length}
                </span>
              </div>

              {/* Prompt Text */}
              <div className="space-y-2 text-center">
                <p className="text-xs font-bold text-[#B45309] dark:text-[#D4AF37] sm:text-sm">
                  {currentExercise.prompt_vi}
                </p>

                {/* Show target according to exercise type */}
                {currentExercise.exercise_type === 'type_pinyin' && (
                  <div className="space-y-2">
                    <p className="font-hanzi text-4xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                      {currentExercise.hanzi}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      Nghĩa: {currentExercise.meaning_vi}
                    </p>
                  </div>
                )}

                {(currentExercise.exercise_type === 'type_hanzi' ||
                  currentExercise.exercise_type === 'vi_to_zh' ||
                  currentExercise.exercise_type === 'reverse_recall') && (
                  <div className="space-y-1">
                    <p className="text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                      &ldquo;{currentExercise.meaning_vi}&rdquo;
                    </p>
                    {currentExercise.han_viet &&
                      currentExercise.exercise_type !== 'reverse_recall' && (
                        <p className="text-xs text-[var(--text-muted)]">
                          Gợi ý Hán Việt: {currentExercise.han_viet}
                        </p>
                      )}
                  </div>
                )}

                {currentExercise.exercise_type === 'zh_to_vi' && (
                  <p className="font-hanzi text-3xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                    {currentExercise.hanzi}
                  </p>
                )}

                {/* Audio Controls (always available except when spoiling reverse recall hanzi? Speaking/reading target is safe) */}
                {currentExercise.exercise_type !== 'speaking_audio' && (
                  <div className="flex justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => speak(currentExercise.hanzi, { rate: 1.0 })}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs font-semibold hover:border-[#D4AF37] cursor-pointer"
                    >
                      <Volume2 className="h-3.5 w-3.5 text-[#D4AF37]" />
                      <span>Nghe 1.0x</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => speak(currentExercise.hanzi, { rate: 0.75 })}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs font-semibold text-[var(--text-muted)] hover:border-[#D4AF37] cursor-pointer"
                    >
                      <span>Chậm 0.75x</span>
                    </button>
                  </div>
                )}
              </div>

              {/* ----- 1. SPEAKING (Audio Blob +400ms) ----- */}
              {currentExercise.exercise_type === 'speaking_audio' && (
                <div className="space-y-3">
                  <BeijingPhoneticRecorder
                    key={currentExercise.id}
                    targetSentence={currentExercise.hanzi}
                    targetPinyin={currentExercise.pinyin}
                    meaning={currentExercise.meaning_vi}
                    onEvaluated={(res) => void handleSpeakingEvaluated(res)}
                  />
                  {!feedback && (
                    <p className="text-center text-[11px] text-[var(--text-muted)]">
                      Bấm nút micro phía trên để thu âm (tự động giữ +400ms âm cuối và tính điểm
                      vào trụ cột Nghe).
                    </p>
                  )}
                </div>
              )}

              {/* ----- 2. TYPE PINYIN (0đ smart tone checker) ----- */}
              {currentExercise.exercise_type === 'type_pinyin' && (
                <form onSubmit={(e) => void handleGradePinyin(e)} className="space-y-3">
                  <input
                    type="text"
                    value={textInput}
                    disabled={Boolean(feedback)}
                    onChange={(e) => setTextInput(e.target.value)}
                    placeholder="Gõ Pinyin có dấu hoặc số thanh điệu (vd: xie4xie5 nin2 hoặc nv3er2)"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    className="min-h-[48px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 text-center text-base font-semibold text-[var(--text-ink)]"
                  />
                  {!feedback && (
                    <button
                      type="submit"
                      className="min-h-[44px] w-full rounded-xl bg-[#0F294A] px-5 text-xs font-bold text-[#FAF8F5] hover:bg-[#0A1D36] cursor-pointer sm:text-sm"
                    >
                      Kiểm tra Pinyin (Chấm tức thì 0đ)
                    </button>
                  )}
                </form>
              )}

              {/* ----- 3. TYPE HANZI (0đ normalized diff) ----- */}
              {currentExercise.exercise_type === 'type_hanzi' && (
                <form onSubmit={(e) => void handleGradeHanzi(e)} className="space-y-3">
                  <input
                    type="text"
                    value={textInput}
                    disabled={Boolean(feedback)}
                    onChange={(e) => setTextInput(e.target.value)}
                    placeholder="Chuyển bàn phím tiếng Trung và gõ chữ Hán..."
                    className="font-hanzi min-h-[52px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 text-center text-2xl font-bold text-[#0F294A] dark:text-[#FAF8F5]"
                  />
                  {!feedback && (
                    <button
                      type="submit"
                      className="min-h-[44px] w-full rounded-xl bg-[#0F294A] px-5 text-xs font-bold text-[#FAF8F5] hover:bg-[#0A1D36] cursor-pointer sm:text-sm"
                    >
                      Kiểm tra chữ Hán (Chấm tức thì 0đ)
                    </button>
                  )}
                </form>
              )}

              {/* ----- 4A. ZH -> VI TRANSLATION (0đ keywords + optional AI) ----- */}
              {currentExercise.exercise_type === 'zh_to_vi' && (
                <form onSubmit={(e) => void handleGradeZhToViLocal(e)} className="space-y-3">
                  <textarea
                    rows={2}
                    value={textInput}
                    disabled={aiGradingLoading}
                    onChange={(e) => setTextInput(e.target.value)}
                    placeholder="Nhập bản dịch tiếng Việt tự nhiên..."
                    className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 text-sm text-[var(--text-ink)]"
                  />
                  <div className="flex flex-wrap gap-2">
                    {!feedback && (
                      <button
                        type="submit"
                        className="min-h-[44px] flex-1 rounded-xl bg-[#0F294A] px-4 text-xs font-bold text-[#FAF8F5] cursor-pointer sm:text-sm"
                      >
                        Chấm nhanh 0đ (Từ khóa cốt lõi)
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={aiGradingLoading}
                      onClick={() => void handleAiGradeTranslation('zh_to_vi')}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#D4AF37] bg-[#D4AF37]/15 px-4 text-xs font-bold text-[#92400E] hover:bg-[#D4AF37]/25 dark:text-[#D4AF37] cursor-pointer disabled:opacity-50"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>
                        {aiGradingLoading ? 'AI đang chấm...' : 'Nhờ AI chấm sắc thái tự nhiên'}
                      </span>
                    </button>
                  </div>
                </form>
              )}

              {/* ----- 4B. VI -> ZH TRANSLATION (1-tap toggle Tiles vs Typing + optional AI) ----- */}
              {currentExercise.exercise_type === 'vi_to_zh' && (
                <div className="space-y-3">
                  <div className="flex justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setViToZhSubMode('tiles')}
                      className={`min-h-[36px] rounded-lg px-3.5 text-xs font-bold cursor-pointer ${
                        viToZhSubMode === 'tiles'
                          ? 'bg-[#0F294A] text-white'
                          : 'border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)]'
                      }`}
                    >
                      Chạm xếp thẻ từ (0đ)
                    </button>
                    <button
                      type="button"
                      onClick={() => setViToZhSubMode('type')}
                      className={`min-h-[36px] rounded-lg px-3.5 text-xs font-bold cursor-pointer ${
                        viToZhSubMode === 'type'
                          ? 'bg-[#0F294A] text-white'
                          : 'border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)]'
                      }`}
                    >
                      Tự gõ cả câu tiếng Trung
                    </button>
                  </div>

                  {viToZhSubMode === 'tiles' ? (
                    <div className="space-y-3">
                      <div className="flex min-h-[60px] flex-wrap items-center justify-center gap-2 rounded-xl border border-dashed border-[#D4AF37]/65 bg-[var(--bg-canvas)] p-3">
                        {pickedTileIds.length === 0 ? (
                          <span className="text-xs text-[var(--text-muted)]">
                            Chạm các thẻ từ bên dưới để ghép câu...
                          </span>
                        ) : (
                          pickedTileIds.map((id) => {
                            const tile = shuffledTiles.find((t) => t.id === id);
                            if (!tile) return null;
                            return (
                              <button
                                key={id}
                                type="button"
                                disabled={Boolean(feedback)}
                                onClick={() =>
                                  setPickedTileIds((prev) => prev.filter((x) => x !== id))
                                }
                                className="font-hanzi min-h-[42px] rounded-lg bg-[#0F294A] px-3.5 text-lg font-bold text-[#FAF8F5] cursor-pointer"
                              >
                                {tile.text}
                              </button>
                            );
                          })
                        )}
                      </div>

                      <div className="flex flex-wrap justify-center gap-2">
                        {shuffledTiles.map((tile) => {
                          const used = pickedTileIds.includes(tile.id);
                          return (
                            <button
                              key={tile.id}
                              type="button"
                              disabled={used || Boolean(feedback)}
                              onClick={() => setPickedTileIds((prev) => [...prev, tile.id])}
                              className={`font-hanzi min-h-[44px] rounded-xl border px-4 text-lg font-bold transition-colors cursor-pointer ${
                                used
                                  ? 'border-[var(--border-hairline)] opacity-30'
                                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5]'
                              }`}
                            >
                              {tile.text}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <input
                      type="text"
                      value={textInput}
                      disabled={aiGradingLoading}
                      onChange={(e) => setTextInput(e.target.value)}
                      placeholder="Gõ cả câu tiếng Trung giản thể..."
                      className="font-hanzi min-h-[50px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 text-center text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5]"
                    />
                  )}

                  <div className="flex flex-wrap gap-2">
                    {!feedback && (
                      <button
                        type="button"
                        onClick={() => void handleGradeViToZh()}
                        className="min-h-[44px] flex-1 rounded-xl bg-[#0F294A] px-4 text-xs font-bold text-[#FAF8F5] cursor-pointer sm:text-sm"
                      >
                        Kiểm tra câu (0đ)
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={aiGradingLoading}
                      onClick={() => void handleAiGradeTranslation('vi_to_zh')}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#D4AF37] bg-[#D4AF37]/15 px-4 text-xs font-bold text-[#92400E] hover:bg-[#D4AF37]/25 dark:text-[#D4AF37] cursor-pointer disabled:opacity-50"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>
                        {aiGradingLoading ? 'AI đang chấm...' : 'AI chấm ngữ pháp & bẫy dịch'}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {/* ----- 5A & 5B. REVERSE RECALL & REVERSE PAIR (牛奶 ↔ 奶牛) ----- */}
              {(currentExercise.exercise_type === 'reverse_recall' ||
                currentExercise.exercise_type === 'reverse_pair') && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {mcOptions.map((opt) => {
                    const isPicked = selectedOption === opt;
                    const isRight = opt === currentExercise.hanzi;
                    const isPairAlt =
                      currentExercise.exercise_type === 'reverse_pair' &&
                      opt === currentExercise.reverse_pair_hanzi;

                    let cardClass =
                      'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5]';
                    if (feedback) {
                      if (isRight) {
                        cardClass = 'border-[#0D9488] bg-[#F0FDFA] text-[#0F766E] dark:bg-[#0D9488]/20 dark:text-[#5EEAD4]';
                      } else if (isPicked) {
                        cardClass = 'border-[#D97706] bg-[#FFFBEB] text-[#92400E] dark:bg-[#78350F]/25 dark:text-[#FCD34D]';
                      }
                    }

                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={Boolean(feedback)}
                        onClick={() => void handleSelectChoice(opt)}
                        className={`flex min-h-[78px] flex-col items-center justify-center gap-1 rounded-2xl border p-4 transition-colors cursor-pointer ${cardClass}`}
                      >
                        <span className="font-hanzi text-3xl font-bold">{opt}</span>
                        {feedback && isRight && (
                          <span className="text-xs font-semibold opacity-90">
                            {currentExercise.pinyin} · {currentExercise.meaning_vi}
                          </span>
                        )}
                        {feedback && isPairAlt && (
                          <span className="text-xs font-semibold opacity-90">
                            {currentExercise.reverse_pair_pinyin} ·{' '}
                            {currentExercise.reverse_pair_meaning}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {aiErrorMsg && (
                <div className="rounded-xl border border-[#D97706]/50 bg-[#FFFBEB] px-4 py-2.5 text-xs font-medium text-[#92400E] dark:bg-[#78350F]/25 dark:text-[#FCD34D]">
                  {aiErrorMsg}
                </div>
              )}

              {/* Instant Result & 1-line Grammar Note */}
              {feedback && (
                <div
                  className={`space-y-2.5 rounded-xl border p-4 text-xs sm:text-sm ${
                    feedback.isCorrect
                      ? 'border-[#0D9488]/55 bg-[#F0FDFA] text-[#0F766E] dark:bg-[#0D9488]/15 dark:text-[#5EEAD4]'
                      : 'border-[#D97706]/55 bg-[#FFFBEB] text-[#92400E] dark:bg-[#78350F]/25 dark:text-[#FCD34D]'
                  }`}
                >
                  <p className="font-bold">
                    {feedback.isCorrect
                      ? 'Đạt chuẩn!'
                      : feedback.isToneMismatch
                      ? 'Đúng chữ — Lệch/thiếu thanh điệu'
                      : 'Cần sửa lại ngay'}
                    {' · '}
                    {feedback.message}
                  </p>

                  {/* Pinyin syllable-level visual diff */}
                  {feedback.pinyinResult && feedback.pinyinResult.syllableFeedback.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {feedback.pinyinResult.syllableFeedback.map((s, i) => (
                        <span
                          key={i}
                          className={`rounded-md px-2 py-1 text-xs font-bold ${
                            s.status === 'ok'
                              ? 'bg-[#0D9488]/20 text-[#0F766E] dark:text-[#5EEAD4]'
                              : s.status === 'tone'
                              ? 'bg-[#D97706]/25 text-[#92400E] dark:text-[#FCD34D]'
                              : 'bg-[#0F294A]/15 text-[#0F294A] dark:text-[#FAF8F5]'
                          }`}
                        >
                          {s.actual} {s.status !== 'ok' ? `→ ${s.expected}` : '✓'}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Hanzi character-level visual diff */}
                  {feedback.hanziResult && feedback.hanziResult.charDiffs.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {feedback.hanziResult.charDiffs.map((c, i) => (
                        <span
                          key={i}
                          className={`font-hanzi inline-flex flex-col items-center rounded-md px-2 py-1 text-sm font-bold ${
                            c.ok
                              ? 'bg-[#0D9488]/20 text-[#0F766E] dark:text-[#5EEAD4]'
                              : 'bg-[#D97706]/25 text-[#92400E] dark:text-[#FCD34D]'
                          }`}
                        >
                          <span>{c.char}</span>
                          {!c.ok && (
                            <span className="font-sans text-[10px] font-semibold">
                              chuẩn: {c.expected}
                            </span>
                          )}
                        </span>
                      ))}
                    </div>
                  )}

                  {feedback.aiSuggestion && (
                    <p className="rounded-lg bg-white/75 px-3 py-2 text-xs font-semibold text-[#0F294A] dark:bg-[#14171F] dark:text-[#FAF8F5]">
                      Gợi ý tự nhiên: {feedback.aiSuggestion}
                    </p>
                  )}

                  {currentExercise.grammar_note && (
                    <p className="border-t border-current/20 pt-2 text-xs">
                      <strong>Ghi chú 1 dòng:</strong> {currentExercise.grammar_note}
                    </p>
                  )}

                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={handleNextQuestion}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0F294A] px-4 text-xs font-bold text-[#FAF8F5] cursor-pointer"
                    >
                      <span>
                        {sessionIndex + 1 >= sessionQueue.length ? 'Xem tổng kết phiên' : 'Câu tiếp theo'}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-[#D4AF37]" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )
        )}
      </section>

      <QuickSignInModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        title="Đăng nhập lưu điểm chuẩn NDĐV"
        subtitle="Đồng bộ 4 trụ cột Nghe – Đọc – Dịch – Viết và 20 lượt chấm AI/ngày"
        description="Đăng nhập để lưu lịch sử làm bài, theo dõi điểm yếu cần khắc phục trên mọi thiết bị và sử dụng nút AI chấm sắc thái dịch."
      />

      <VietQrCheckoutModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        product={DEFAULT_HSK1_PRODUCT}
        onPaidSuccess={() => {
          setCheckoutOpen(false);
          void checkAccess();
        }}
      />
    </div>
  );
}
