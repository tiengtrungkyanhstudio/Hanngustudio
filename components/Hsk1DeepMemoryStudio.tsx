'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  BookOpenCheck,
  CheckCircle2,
  Crown,
  Eye,
  EyeOff,
  Layers,
  Lock,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import {
  DeepPracticeBank,
} from '@/components/deep-memory/DeepPracticeBank';
import {
  SrsSessionRunner,
  type SessionStartStep,
} from '@/components/deep-memory/SrsSessionRunner';
import { PlaybackSpeedControl } from '@/components/PlaybackSpeedControl';
import { QuickSignInModal } from '@/components/QuickSignInModal';
import { VietQrCheckoutModal } from '@/components/VietQrCheckoutModal';
import { DEFAULT_HSK1_PRODUCT, HSK1_30_PRODUCT_SLUG } from '@/lib/digitalProducts';
import { HSK1_GRAMMAR_15_QUESTIONS } from '@/lib/hsk1Practice75Part2';
import { HSK1_VOCAB_15_QUESTIONS } from '@/lib/hsk1Practice75Part1';
import {
  applyExerciseAttemptToSrs,
  applySrsSelfRating,
  buildHsk1DeepVocabPool,
  computeSrsDashboardStats,
  loadUserVocabSrs,
  persistVocabSrsRecords,
  type DeepVocabItem,
  type SrsRating,
  type SupabaseFlashcardRow,
  type VocabScopeFilter,
  type VocabSrsMap,
} from '@/lib/hsk1SrsEngine';
import { DEFAULT_HSK_QUESTIONS } from '@/lib/learningData';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import { normalizeHskQuestionRecord, type HskQuestionRecord } from '@/lib/types';
import { warmUpMandarinVoices } from '@/lib/vocabAudio';

type MainTab = 'session' | 'bank';

const BEGINNER_ASSIST_STORAGE_KEY = 'hanngu_deep_beginner_assist_v1';

export function Hsk1DeepMemoryStudio() {
  const { user, loading: authLoading } = useAuth();
  const isAdmin = Boolean(user && isOfficialAdminEmail(user.email));

  const [isVipOwned, setIsVipOwned] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(true);

  const [supabaseFlashcards, setSupabaseFlashcards] = useState<SupabaseFlashcardRow[]>([]);
  const [supabaseHskQuestions, setSupabaseHskQuestions] = useState<HskQuestionRecord[]>([]);
  const [srsMap, setSrsMap] = useState<VocabSrsMap>({});
  const [cloudSynced, setCloudSynced] = useState(false);

  // Page-wide controls
  const [scope, setScope] = useState<VocabScopeFilter>('survival100');
  const [beginnerAssist, setBeginnerAssist] = useState(true);
  const [autoPlayOnNext, setAutoPlayOnNext] = useState(true);
  const [hanziOnlyExamMode, setHanziOnlyExamMode] = useState(false);
  const [activeTab, setActiveTab] = useState<MainTab>('session');

  // Active 10-word session state
  const [activeSession, setActiveSession] = useState<{
    id: number;
    title: string;
    words: DeepVocabItem[];
    step: SessionStartStep;
  } | null>(null);

  // Modals
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);

  const hasFullVip = isAdmin || isVipOwned;

  useEffect(() => {
    warmUpMandarinVoices();
    if (typeof window !== 'undefined') {
      try {
        const stored = window.localStorage.getItem(BEGINNER_ASSIST_STORAGE_KEY);
        if (stored === '0') setBeginnerAssist(false);
      } catch {
        // Ignore storage restrictions
      }
    }
  }, []);

  const checkVipAccess = useCallback(async () => {
    if (authLoading) return;
    if (!user) {
      setIsVipOwned(false);
      setCheckingAccess(false);
      return;
    }
    if (isAdmin) {
      setIsVipOwned(true);
      setCheckingAccess(false);
      return;
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setIsVipOwned(false);
      setCheckingAccess(false);
      return;
    }

    setCheckingAccess(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) {
        setIsVipOwned(false);
        return;
      }

      const res = await fetch(
        `/api/payment/access?productSlug=${encodeURIComponent(HSK1_30_PRODUCT_SLUG)}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (res.ok) {
        const payload = (await res.json()) as { ok?: boolean; owned?: boolean };
        setIsVipOwned(Boolean(payload.ok && payload.owned));
      }
    } catch {
      setIsVipOwned(false);
    } finally {
      setCheckingAccess(false);
    }
  }, [authLoading, isAdmin, user]);

  useEffect(() => {
    void checkVipAccess();
  }, [checkVipAccess]);

  // Load flashcards + hsk_questions from Supabase seamlessly
  useEffect(() => {
    let active = true;
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    const loadCurriculumFromSupabase = async () => {
      try {
        const [fcRes, qRes] = await Promise.all([
          supabase.from('flashcards').select('*').eq('hsk_level', 1),
          supabase.from('hsk_questions').select('*').eq('hsk_level', 1),
        ]);

        if (!active) return;

        if (!fcRes.error && Array.isArray(fcRes.data)) {
          const parsedFc: SupabaseFlashcardRow[] = [];
          for (const raw of fcRes.data as Record<string, unknown>[]) {
            const hanzi = typeof raw.hanzi === 'string' ? raw.hanzi.trim() : '';
            const meaning = typeof raw.meaning === 'string' ? raw.meaning.trim() : '';
            if (!hanzi || !meaning) continue;
            parsedFc.push({
              id: String(raw.id ?? hanzi),
              hanzi,
              pinyin: typeof raw.pinyin === 'string' ? raw.pinyin : '',
              han_viet: typeof raw.han_viet === 'string' ? raw.han_viet : '',
              meaning,
              example_sentence:
                typeof raw.example_sentence === 'string' ? raw.example_sentence : '',
              example_pinyin:
                typeof raw.example_pinyin === 'string' ? raw.example_pinyin : '',
              example_meaning:
                typeof raw.example_meaning === 'string' ? raw.example_meaning : '',
              hsk_level: 1,
              is_premium:
                typeof raw.is_premium === 'boolean' ? raw.is_premium : undefined,
            });
          }
          setSupabaseFlashcards(parsedFc);
        }

        if (!qRes.error && Array.isArray(qRes.data)) {
          const parsedQ = qRes.data
            .map((row) => normalizeHskQuestionRecord(row as Record<string, unknown>))
            .filter((q): q is HskQuestionRecord => Boolean(q));
          setSupabaseHskQuestions(parsedQ);
        }
      } catch {
        // Fallback smoothly to built-in 300 words & built-in HSK 1 bank
      }
    };

    void loadCurriculumFromSupabase();
    return () => {
      active = false;
    };
  }, []);

  // Load user_vocab_srs (Supabase for signed-in users, localStorage fallback always)
  useEffect(() => {
    if (authLoading) return;
    let active = true;
    void loadUserVocabSrs(user?.id).then((res) => {
      if (!active) return;
      setSrsMap(res.map);
      setCloudSynced(res.cloudSynced);
    });
    return () => {
      active = false;
    };
  }, [authLoading, user?.id]);

  const fullPool = useMemo(
    () => buildHsk1DeepVocabPool(supabaseFlashcards),
    [supabaseFlashcards]
  );

  // Merge Supabase HSK 1 questions with built-in HSK 1 drill questions
  const mergedHsk1Questions = useMemo<HskQuestionRecord[]>(() => {
    const out: HskQuestionRecord[] = [...supabaseHskQuestions];
    const seen = new Set(out.map((q) => q.question_text.trim()));

    for (const q of DEFAULT_HSK_QUESTIONS) {
      if (q.hsk_level === 1 && !seen.has(q.question_text.trim())) {
        seen.add(q.question_text.trim());
        out.push(q);
      }
    }

    for (const dq of [...HSK1_VOCAB_15_QUESTIONS, ...HSK1_GRAMMAR_15_QUESTIONS]) {
      if (dq.kind !== 'choice' || !dq.options || dq.options.length < 2) continue;
      if (seen.has(dq.prompt.trim())) continue;
      seen.add(dq.prompt.trim());
      out.push({
        id: dq.id,
        hsk_level: 1,
        question_type: dq.id.startsWith('q_g') ? 'grammar' : 'vocab',
        question_text: dq.prompt,
        audio_text: dq.audioText ?? null,
        options: [...dq.options],
        correct_answer: dq.correctAnswer,
        explanation: dq.explanation,
        source: 'default',
      });
    }

    return out;
  }, [supabaseHskQuestions]);

  const dashboardStats = useMemo(
    () => computeSrsDashboardStats(fullPool, srsMap, scope, hasFullVip),
    [fullPool, hasFullVip, scope, srsMap]
  );

  const handleToggleBeginnerAssist = () => {
    setBeginnerAssist((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(BEGINNER_ASSIST_STORAGE_KEY, next ? '1' : '0');
        } catch {
          // Ignore storage errors
        }
      }
      return next;
    });
  };

  const handleRateWord = useCallback(
    (hanzi: string, rating: SrsRating) => {
      setSrsMap((prev) => {
        const updatedRec = applySrsSelfRating(prev[hanzi], hanzi, rating);
        const nextMap = {
          ...prev,
          [hanzi]: updatedRec,
        };
        void persistVocabSrsRecords(user?.id, [updatedRec], nextMap);
        return nextMap;
      });
    },
    [user?.id]
  );

  const handleRecordExerciseAttempt = useCallback(
    (hanzi: string, isCorrect: boolean) => {
      setSrsMap((prev) => {
        const updatedRec = applyExerciseAttemptToSrs(prev[hanzi], hanzi, isCorrect);
        const nextMap = {
          ...prev,
          [hanzi]: updatedRec,
        };
        void persistVocabSrsRecords(user?.id, [updatedRec], nextMap);
        return nextMap;
      });
    },
    [user?.id]
  );

  const launchSession = useCallback(
    (words: DeepVocabItem[], title: string, step: SessionStartStep = 'step1') => {
      setActiveSession({
        id: Date.now(),
        title,
        words: words.slice(0, 10),
        step,
      });
      setActiveTab('session');
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    []
  );

  const handleStartDueReview = () => {
    if (dashboardStats.dueWords.length === 0) return;
    const batch = dashboardStats.dueWords.slice(0, 10);
    launchSession(batch, `Ôn ${batch.length} từ đến hạn (SRS)`, 'step1');
  };

  const handleStartNew10Batch = () => {
    if (dashboardStats.unlearnedWords.length > 0) {
      const batch = dashboardStats.unlearnedWords.slice(0, 10);
      launchSession(batch, `Chặng ${batch.length} từ mới`, 'step1');
      return;
    }

    // If all unlocked words were studied, offer either VIP unlock (for free) or top 10 due/lowest-stage words
    if (!hasFullVip) {
      setCheckoutOpen(true);
      return;
    }

    const lowestStage = [...fullPool]
      .sort((a, b) => (srsMap[a.hanzi]?.stage ?? 0) - (srsMap[b.hanzi]?.stage ?? 0))
      .slice(0, 10);
    launchSession(lowestStage, 'Củng cố 10 từ tiếp theo', 'step1');
  };

  const totalCurriculumCount = Math.max(300, fullPool.length);
  const overallDeepPct = Math.min(
    100,
    Math.round((dashboardStats.masteredDeepTotal / totalCurriculumCount) * 100)
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 pb-28 sm:px-6 sm:py-8">
      {/* Top Breadcrumb & Speed Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/luyen-tap"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-semibold text-[#0F294A] transition-colors hover:border-[#D4AF37] dark:text-[#FAF8F5]"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span>Về mục Luyện tập</span>
          </Link>

          <Link
            href="/tai-lieu-cua-toi"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-[#0F294A] px-3.5 py-1.5 text-xs font-bold text-[#FAF8F5] transition-colors hover:bg-[#0A1D36]"
          >
            <BookMarked className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span>Sổ Từ Vựng Cá Nhân (Biến tấu HSK 1+)</span>
          </Link>

          <span className="text-xs font-medium text-[var(--text-muted)]">
            {user
              ? cloudSynced
                ? 'Đã đồng bộ tài khoản'
                : 'Lưu tiến độ cá nhân'
              : 'Lưu tạm trên trình duyệt · Đăng nhập để đồng bộ'}
          </span>
        </div>

        <PlaybackSpeedControl compact />
      </div>

      {/* =================================================================== */}
      {/* 1. KHỐI "VIỆC HÔM NAY CHO NGƯỜI MỚI"                              */}
      {/* =================================================================== */}
      <section
        aria-label="Việc hôm nay cho người mới"
        className="rounded-2xl border border-[#D4AF37]/60 bg-[var(--bg-surface)] p-5 sm:p-7 space-y-5"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
              Việc hôm nay cho người mới · Chặng gọn 10 từ/phiên
            </p>
            <h1 className="font-display text-balance text-2xl font-bold tracking-tight text-[#0F294A] dark:text-[#FAF8F5] sm:text-3xl">
              Ghi Nhớ Sâu &amp; Bài Tập HSK 1 (3.0)
            </h1>
            <p className="text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
              Học từng chặng nhỏ 10 từ kết hợp Móc nhớ bộ thủ, Bài tập phản xạ 4 dạng và Lịch ôn
              ngắt quãng SRS để nhớ mặt chữ bền vững.
            </p>
          </div>

          {/* Scope Filter + Beginner/Challenge Switch */}
          <div className="flex flex-col items-start gap-2.5 lg:items-end shrink-0">
            <div
              role="group"
              aria-label="Chọn phạm vi từ vựng"
              className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1"
            >
              <button
                type="button"
                onClick={() => setScope('survival100')}
                className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  scope === 'survival100'
                    ? 'bg-[#0F294A] text-white'
                    : 'text-[var(--text-muted)] hover:text-[#0F294A] dark:hover:text-[#FAF8F5]'
                }`}
              >
                100 từ sinh tồn cho người mới
              </button>
              <button
                type="button"
                onClick={() => setScope('all300')}
                className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  scope === 'all300'
                    ? 'bg-[#0F294A] text-white'
                    : 'text-[var(--text-muted)] hover:text-[#0F294A] dark:hover:text-[#FAF8F5]'
                }`}
              >
                Trọn bộ HSK 1 (3.0) ({totalCurriculumCount} từ)
              </button>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={beginnerAssist}
              onClick={handleToggleBeginnerAssist}
              className={`inline-flex min-h-[38px] items-center gap-2 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                beginnerAssist
                  ? 'border-[#0D9488]/60 bg-[#F0FDFA] text-[#0D9488] dark:bg-[#0D9488]/15 dark:text-[#5EEAD4]'
                  : 'border-[#D4AF37] bg-[#0F294A] text-white'
              }`}
            >
              {beginnerAssist ? (
                <>
                  <Eye className="h-3.5 w-3.5" />
                  <span>Hỗ trợ người mới (Pinyin lớn + Hán Việt): BẬT</span>
                </>
              ) : (
                <>
                  <EyeOff className="h-3.5 w-3.5 text-[#D4AF37]" />
                  <span>Thử thách nhớ chữ (Ẩn Pinyin &amp; Nghĩa): BẬT</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Single Minimalist Progress Bar: Đã thuộc sâu X / 300 từ (stage >= 3) */}
        <div className="space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[#FAF8F5] p-4 dark:bg-[#171A21]">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
            <span className="font-bold text-[#0F294A] dark:text-[#FAF8F5]">
              Đã thuộc sâu:{' '}
              <span className="font-mono-tabular text-[#0D9488] dark:text-[#5EEAD4]">
                {dashboardStats.masteredDeepTotal} / {totalCurriculumCount} từ
              </span>
            </span>
            <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
              Đạt Stage ≥ 3 · {overallDeepPct}% tổng lộ trình
              {scope === 'survival100'
                ? ` (${dashboardStats.masteredDeepInScope}/100 từ sinh tồn)`
                : ''}
            </span>
          </div>

          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
            <div
              className="h-full rounded-full bg-[#0D9488] transition-all duration-300"
              style={{ width: `${overallDeepPct}%` }}
            />
          </div>
        </div>

        {/* 3 Stat Tiles + 2 Primary CTAs */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-center">
          <div className="grid grid-cols-3 gap-2.5 lg:col-span-6">
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
              <p className="text-[11px] font-medium text-[var(--text-muted)]">
                Cần ôn hôm nay
              </p>
              <p
                className={`mt-1 font-mono-tabular text-2xl font-bold ${
                  dashboardStats.dueTodayCount > 0
                    ? 'text-[#B45309] dark:text-[#D4AF37]'
                    : 'text-[#0F294A] dark:text-[#FAF8F5]'
                }`}
              >
                {dashboardStats.dueTodayCount}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
              <p className="text-[11px] font-medium text-[var(--text-muted)]">
                Từ hay quên
              </p>
              <p
                className={`mt-1 font-mono-tabular text-2xl font-bold ${
                  dashboardStats.forgetListCount > 0
                    ? 'text-[#D97706]'
                    : 'text-[#0D9488] dark:text-[#5EEAD4]'
                }`}
              >
                {dashboardStats.forgetListCount}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
              <p className="text-[11px] font-medium text-[var(--text-muted)]">
                Từ mới chưa học
              </p>
              <p className="mt-1 font-mono-tabular text-2xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                {dashboardStats.unlearnedCount}
              </p>
            </div>
          </div>

          {/* 2 Clear Primary Action Buttons */}
          <div className="flex flex-col gap-2.5 sm:flex-row lg:col-span-6 lg:justify-end">
            <button
              type="button"
              disabled={dashboardStats.dueTodayCount === 0}
              onClick={handleStartDueReview}
              className={`inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold transition-colors whitespace-nowrap sm:flex-none sm:text-sm ${
                dashboardStats.dueTodayCount > 0
                  ? 'bg-[#D4AF37] text-[#0F294A] hover:bg-[#E5C158] cursor-pointer'
                  : 'border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)] opacity-70 cursor-not-allowed'
              }`}
            >
              <RotateCcw className="h-4 w-4 shrink-0" />
              <span>Ôn {dashboardStats.dueTodayCount} từ đến hạn (SRS)</span>
            </button>

            <button
              type="button"
              onClick={handleStartNew10Batch}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#0F294A] px-5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#0A1D36] whitespace-nowrap sm:flex-none sm:text-sm cursor-pointer"
            >
              <Sparkles className="h-4 w-4 text-[#D4AF37] shrink-0" />
              <span>Học chặng 10 từ mới</span>
            </button>
          </div>
        </div>

        {/* Free Preview vs VIP Access Strip */}
        {!checkingAccess && !hasFullVip && (
          <div className="flex flex-col gap-3 rounded-xl border border-[#D4AF37]/50 bg-[#FAF8F5] px-4 py-3 text-xs dark:bg-[#171A21] sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[var(--text-ink)]">
              <strong className="text-[#0F294A] dark:text-[#D4AF37]">
                Chế độ Học thử Miễn phí:
              </strong>{' '}
              Mở sẵn trọn bộ SRS &amp; 4 dạng bài tập trên{' '}
              <strong>{dashboardStats.unlockedTotal} từ sinh tồn đầu tiên</strong>. Kích hoạt VIP
              để mở khóa toàn bộ <strong>{totalCurriculumCount} từ HSK 1 (3.0)</strong> và đủ 8 chủ
              đề chuyên sâu.
            </p>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {!user && (
                <button
                  type="button"
                  onClick={() => setSignInOpen(true)}
                  className="min-h-[36px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1 font-semibold text-[#0F294A] dark:text-[#FAF8F5] cursor-pointer"
                >
                  Đăng nhập
                </button>
              )}
              <button
                type="button"
                onClick={() => setCheckoutOpen(true)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 py-1 font-bold text-[#0F294A] hover:bg-[#E5C158] cursor-pointer"
              >
                <Crown className="h-3.5 w-3.5" />
                <span>Mở khóa trọn bộ VIP</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* =================================================================== */}
      {/* TAB SWITCHER: "PHIÊN 10 TỪ" | "KHO BÀI TẬP & LUYỆN CHUYÊN SÂU"      */}
      {/* =================================================================== */}
      <div
        role="tablist"
        aria-label="Khu vực Ghi nhớ sâu HSK 1"
        className="flex flex-wrap items-center gap-2 border-b border-[var(--border-hairline)] pb-3"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'session'}
          onClick={() => setActiveTab('session')}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer sm:text-sm ${
            activeTab === 'session'
              ? 'bg-[#0F294A] text-white'
              : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-ink)] hover:border-[#D4AF37]'
          }`}
        >
          <Layers className="h-4 w-4 text-[#D4AF37]" />
          <span>Phiên 10 từ (4 bước ghi nhớ)</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'bank'}
          onClick={() => setActiveTab('bank')}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer sm:text-sm ${
            activeTab === 'bank'
              ? 'bg-[#0F294A] text-white'
              : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-ink)] hover:border-[#D4AF37]'
          }`}
        >
          <BookOpenCheck className="h-4 w-4 text-[#D4AF37]" />
          <span>Kho Bài Tập &amp; Luyện Chuyên Sâu HSK 1</span>
        </button>
      </div>

      {/* =================================================================== */}
      {/* TAB CONTENT                                                         */}
      {/* =================================================================== */}
      {activeTab === 'session' ? (
        activeSession ? (
          <SrsSessionRunner
            key={activeSession.id}
            sessionTitle={activeSession.title}
            initialWords={activeSession.words}
            initialStep={activeSession.step}
            fullPool={fullPool}
            srsMap={srsMap}
            beginnerAssist={beginnerAssist}
            autoPlayOnNext={autoPlayOnNext}
            onToggleAutoPlay={() => setAutoPlayOnNext((v) => !v)}
            hanziOnlyExamMode={hanziOnlyExamMode}
            onToggleHanziOnly={() => setHanziOnlyExamMode((v) => !v)}
            onRateWord={handleRateWord}
            onRecordExerciseAttempt={handleRecordExerciseAttempt}
            onStartCustomSession={launchSession}
            onStartNextNewBatch={handleStartNew10Batch}
            onBackToOverview={() => setActiveSession(null)}
          />
        ) : (
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-5">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
                Sẵn sàng bắt đầu phiên học 5–7 phút
              </p>
              <h2 className="font-display text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                Chọn chế độ nạp từ gọn 10 từ/phiên (không quá tải)
              </h2>
              <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                Mỗi phiên đi qua 4 bước liền mạch: <strong>1. Nạp nhanh bằng Thẻ + Móc bộ thủ</strong>{' '}
                → <strong>2. Bài tập phản xạ 4 dạng</strong> →{' '}
                <strong>3. Luyện nói chốt nhớ</strong> →{' '}
                <strong>4. Tổng kết &amp; Ôn lại từ vừa nhầm</strong>.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {dashboardStats.dueTodayCount > 0 && (
                <button
                  type="button"
                  onClick={handleStartDueReview}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-2.5 text-sm font-bold text-[#0F294A] hover:bg-[#E5C158] cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Ôn {dashboardStats.dueTodayCount} từ đến hạn ngay</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleStartNew10Batch}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#0F294A] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#0A1D36] cursor-pointer"
              >
                <Sparkles className="h-4 w-4 text-[#D4AF37]" />
                <span>Học chặng 10 từ mới</span>
                <ArrowRight className="h-4 w-4 text-[#D4AF37]" />
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('bank')}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-5 py-2.5 text-sm font-semibold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer"
              >
                <span>Mở Kho 8 Chủ đề &amp; Kiểm tra phản xạ</span>
              </button>
            </div>

            {hasFullVip ? (
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0D9488] dark:text-[#5EEAD4]">
                <CheckCircle2 className="h-4 w-4" />
                <span>Tài khoản của bạn đã mở khóa đủ {totalCurriculumCount} từ HSK 1 (3.0).</span>
              </p>
            ) : (
              <p className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                <Lock className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>
                  Đang mở thử 15 từ sinh tồn miễn phí. Thành viên VIP mở đủ {totalCurriculumCount}{' '}
                  từ và 8 chủ đề.
                </span>
              </p>
            )}
          </div>
        )
      ) : (
        <DeepPracticeBank
          fullPool={fullPool}
          srsMap={srsMap}
          forgetWords={dashboardStats.forgetWords}
          hskBankQuestions={mergedHsk1Questions}
          hasFullVip={hasFullVip}
          beginnerAssist={beginnerAssist}
          autoPlayOnNext={autoPlayOnNext}
          onToggleAutoPlay={() => setAutoPlayOnNext((v) => !v)}
          hanziOnlyExamMode={hanziOnlyExamMode}
          onToggleHanziOnly={() => setHanziOnlyExamMode((v) => !v)}
          onRecordExerciseAttempt={handleRecordExerciseAttempt}
          onLaunchSession={launchSession}
          onOpenVipUpgrade={() => setCheckoutOpen(true)}
        />
      )}

      {/* Modals for VIP Upgrade / Sign In */}
      <VietQrCheckoutModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        product={DEFAULT_HSK1_PRODUCT}
        onPaidSuccess={() => {
          setCheckoutOpen(false);
          void checkVipAccess();
        }}
      />

      <QuickSignInModal
        open={signInOpen}
        onClose={() => setSignInOpen(false)}
        title="Đăng nhập đồng bộ lịch sử SRS"
        subtitle="Lưu tiến độ 300 từ HSK 1 trên mọi thiết bị"
        description="Đăng nhập để tự động đồng bộ cấp độ ghi nhớ từng từ, Sổ Từ Hay Quên và quyền truy cập VIP giữa iPad, điện thoại và máy tính."
      />
    </div>
  );
}
