'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Headphones,
  RotateCcw,
  Shuffle,
  Sparkles,
  Square,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { ListeningTranscriptFeedback } from '@/components/ListeningTranscriptFeedback';
import { PlaybackSpeedControl } from '@/components/PlaybackSpeedControl';
import { SpeakerWaveIcon } from '@/components/SpeakerWaveIcon';
import { useBeijingTTS } from '@/hooks/useBeijingTTS';
import { DEFAULT_HSK_QUESTIONS, shuffleFisherYates } from '@/lib/learningData';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import {
  normalizeHskLevel,
  normalizeHskQuestionRecord,
  type HskQuestionRecord,
  type HskQuestionType,
} from '@/lib/types';
import { warmUpMandarinVoices } from '@/lib/vocabAudio';

type HubMode = 'practice' | 'exam';
type LevelFilter = 'all' | 1 | 2 | 3 | 4 | 5 | 6;
type TypeFilter = 'all' | HskQuestionType;
type ReviewFilter = 'all' | 'wrong';

interface PreparedQuestion {
  question: HskQuestionRecord;
  shuffledOptions: string[];
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

function questionTypeLabel(type: HskQuestionType): string {
  if (type === 'listening') return 'Nghe hiểu';
  if (type === 'grammar') return 'Ngữ pháp & Sắp xếp câu';
  return 'Từ vựng';
}

function formatTimer(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function prepareDeck(items: readonly HskQuestionRecord[]): PreparedQuestion[] {
  const shuffledQuestions = shuffleFisherYates(items);
  return shuffledQuestions.map((question) => {
    const opts = shuffleFisherYates(question.options.filter(Boolean));
    return {
      question,
      shuffledOptions: opts,
    };
  });
}

export function HskPracticeExamHub() {
  const { user } = useAuth();
  const {
    playbackSpeed,
    isLoading: ttsLoading,
    isPlaying: ttsPlaying,
    isActive: ttsActive,
    activeTag: ttsTag,
    speak,
    stop: stopSpeech,
  } = useBeijingTTS();
  const [mode, setMode] = useState<HubMode>('practice');
  const [supabaseQuestions, setSupabaseQuestions] = useState<HskQuestionRecord[]>([]);

  // Practice mode state
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('all');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [practiceDeck, setPracticeDeck] = useState<PreparedQuestion[]>(() =>
    prepareDeck(DEFAULT_HSK_QUESTIONS)
  );
  const [practiceIndex, setPracticeIndex] = useState<number>(0);
  const [practiceAnswers, setPracticeAnswers] = useState<Record<string, string>>({});
  const [practiceFinished, setPracticeFinished] = useState<boolean>(false);

  // Exam mode state
  const [examLevel, setExamLevel] = useState<LevelFilter>('all');
  const [examPhase, setExamPhase] = useState<'setup' | 'running' | 'submitted'>('setup');
  const [examDeck, setExamDeck] = useState<PreparedQuestion[]>([]);
  const [examIndex, setExamIndex] = useState<number>(0);
  const [examAnswers, setExamAnswers] = useState<Record<string, string>>({});
  const [examTotalSeconds, setExamTotalSeconds] = useState<number>(0);
  const [examRemainingSeconds, setExamRemainingSeconds] = useState<number>(0);
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>('all');
  const [examHistorySaved, setExamHistorySaved] = useState<boolean>(false);

  const examTimerRef = useRef<number | null>(null);
  const hasSavedExamRef = useRef<boolean>(false);

  useEffect(() => {
    warmUpMandarinVoices();
    return () => {
      stopSpeech();
      if (examTimerRef.current !== null) {
        window.clearInterval(examTimerRef.current);
      }
    };
  }, [stopSpeech]);

  // Load all HSK questions from Supabase and merge cleanly with built-in bank (deduplicated by question_text)
  useEffect(() => {
    let active = true;
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    const loadCustomQuestions = async () => {
      try {
        let rows: Record<string, unknown>[] = [];
        const firstRes = await supabase
          .from('hsk_questions')
          .select('*')
          .order('created_at', { ascending: true });

        if (!active) return;

        if (!firstRes.error && Array.isArray(firstRes.data)) {
          rows = firstRes.data as Record<string, unknown>[];
          if (rows.length === 1000) {
            let offset = 1000;
            while (active) {
              const pageRes = await supabase
                .from('hsk_questions')
                .select('*')
                .order('created_at', { ascending: true })
                .range(offset, offset + 999);
              if (!active || pageRes.error || !Array.isArray(pageRes.data) || pageRes.data.length === 0) {
                break;
              }
              rows = [...rows, ...(pageRes.data as Record<string, unknown>[])];
              if (pageRes.data.length < 1000) break;
              offset += 1000;
            }
          }
        } else {
          const fallbackRes = await supabase.from('hsk_questions').select('*');
          if (!active || fallbackRes.error || !Array.isArray(fallbackRes.data)) return;
          rows = fallbackRes.data as Record<string, unknown>[];
        }

        if (!active) return;
        const custom = rows
          .map((row) => normalizeHskQuestionRecord(row))
          .filter((item): item is HskQuestionRecord => Boolean(item));
        setSupabaseQuestions(custom);
      } catch {
        // Keep built-in question bank gracefully
      }
    };

    void loadCustomQuestions();
    return () => {
      active = false;
    };
  }, []);

  const allQuestions = useMemo(() => {
    const merged: HskQuestionRecord[] = [];
    const seenQuestions = new Set<string>();
    for (const q of supabaseQuestions) {
      const key = q.question_text.trim();
      if (!key || seenQuestions.has(key)) continue;
      seenQuestions.add(key);
      merged.push(q);
    }
    for (const def of DEFAULT_HSK_QUESTIONS) {
      const key = def.question_text.trim();
      if (!key || seenQuestions.has(key)) continue;
      seenQuestions.add(key);
      merged.push(def);
    }
    return merged;
  }, [supabaseQuestions]);

  const filterQuestions = useCallback(
    (lvl: LevelFilter, type: TypeFilter): HskQuestionRecord[] => {
      return allQuestions.filter((q) => {
        const qLevel = normalizeHskLevel(q.hsk_level) ?? q.hsk_level;
        if (typeof lvl === 'number' && qLevel !== lvl) return false;
        if (type !== 'all' && q.question_type !== type) return false;
        return true;
      });
    },
    [allQuestions]
  );

  // Rebuild practice deck whenever filters or Supabase records change
  const rebuildPracticeDeck = useCallback(
    (lvl: LevelFilter, type: TypeFilter) => {
      const pool = filterQuestions(lvl, type);
      setPracticeDeck(prepareDeck(pool));
      setPracticeIndex(0);
      setPracticeAnswers({});
      setPracticeFinished(false);
    },
    [filterQuestions]
  );

  useEffect(() => {
    rebuildPracticeDeck(levelFilter, typeFilter);
  }, [levelFilter, typeFilter, rebuildPracticeDeck]);

  const handlePlayAudio = useCallback(
    (id: string, text: string | null | undefined) => {
      const clean = (text ?? '').trim();
      if (!clean) return;
      speak(clean, {
        tag: id,
        rate: playbackSpeed,
      });
    },
    [playbackSpeed, speak]
  );

  // Practice statistics
  const currentPracticeItem = practiceDeck[practiceIndex] ?? null;
  const currentPracticeChoice = currentPracticeItem
    ? practiceAnswers[currentPracticeItem.question.id] ?? null
    : null;

  const practiceStats = useMemo(() => {
    let answered = 0;
    let correct = 0;
    for (const item of practiceDeck) {
      const picked = practiceAnswers[item.question.id];
      if (picked) {
        answered += 1;
        if (picked === item.question.correct_answer) {
          correct += 1;
        }
      }
    }
    return { answered, correct, total: practiceDeck.length };
  }, [practiceDeck, practiceAnswers]);

  const handleSelectPracticeOption = (option: string) => {
    if (!currentPracticeItem) return;
    const qId = currentPracticeItem.question.id;
    if (practiceAnswers[qId]) return; // Lock answer immediately on selection
    setPracticeAnswers((prev) => ({ ...prev, [qId]: option }));
  };

  // Exam timer effect
  useEffect(() => {
    if (examPhase !== 'running') {
      if (examTimerRef.current !== null) {
        window.clearInterval(examTimerRef.current);
        examTimerRef.current = null;
      }
      return;
    }

    examTimerRef.current = window.setInterval(() => {
      setExamRemainingSeconds((prev) => {
        if (prev <= 1) {
          if (examTimerRef.current !== null) {
            window.clearInterval(examTimerRef.current);
            examTimerRef.current = null;
          }
          setExamPhase('submitted');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (examTimerRef.current !== null) {
        window.clearInterval(examTimerRef.current);
        examTimerRef.current = null;
      }
    };
  }, [examPhase]);

  const examPool = useMemo(() => filterQuestions(examLevel, 'all'), [filterQuestions, examLevel]);

  const handleStartExam = () => {
    const pool = filterQuestions(examLevel, 'all');
    if (pool.length === 0) return;
    const prepared = prepareDeck(pool);
    const totalSecs = Math.max(5 * 60, prepared.length * 60); // 1 minute per question (minimum 5m)
    hasSavedExamRef.current = false;
    setExamHistorySaved(false);
    setExamDeck(prepared);
    setExamIndex(0);
    setExamAnswers({});
    setExamTotalSeconds(totalSecs);
    setExamRemainingSeconds(totalSecs);
    setReviewFilter('all');
    setExamPhase('running');
  };

  const handleSubmitExam = () => {
    stopSpeech();
    setExamPhase('submitted');
  };

  const examSummary = useMemo(() => {
    let correct = 0;
    let answered = 0;
    for (const item of examDeck) {
      const picked = examAnswers[item.question.id];
      if (picked) {
        answered += 1;
        if (picked === item.question.correct_answer) {
          correct += 1;
        }
      }
    }
    const total = examDeck.length;
    const hskScore = total > 0 ? Math.round((correct / total) * 300) : 0;
    const percent = total > 0 ? Math.round((correct / total) * 100) : 0;
    const passed = hskScore >= 180;
    const timeSpent = Math.max(0, examTotalSeconds - examRemainingSeconds);
    return {
      correct,
      answered,
      total,
      hskScore,
      percent,
      passed,
      timeSpent,
    };
  }, [examDeck, examAnswers, examTotalSeconds, examRemainingSeconds]);

  // Persist completed Mock Exam result to Supabase user_study_history
  useEffect(() => {
    if (examPhase !== 'submitted' || !user || hasSavedExamRef.current || examDeck.length === 0) {
      return;
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    hasSavedExamRef.current = true;
    const levelLabel = examLevel === 'all' ? 'Tổng hợp HSK 1–6' : `HSK ${examLevel}`;

    void (async () => {
      try {
        const { error } = await supabase.from('user_study_history').insert({
          user_id: user.id,
          activity_type: 'hsk_mock',
          level_or_topic: levelLabel,
          score: examSummary.hskScore,
          total_score: 300,
          details: {
            correctCount: examSummary.correct,
            totalQuestions: examSummary.total,
            passed: examSummary.passed,
            percent: examSummary.percent,
          },
        });
        if (!error) {
          setExamHistorySaved(true);
        }
      } catch {
        // Ignore transient persistence errors
      }
    })();
  }, [examPhase, user, examDeck.length, examLevel, examSummary]);

  const currentExamItem = examDeck[examIndex] ?? null;

  const examReviewItems = useMemo(() => {
    if (reviewFilter === 'wrong') {
      return examDeck.filter(
        (item) => examAnswers[item.question.id] !== item.question.correct_answer
      );
    }
    return examDeck;
  }, [examDeck, examAnswers, reviewFilter]);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-6 pb-32 sm:px-6 sm:pt-8 sm:pb-36 lg:px-8 lg:pb-24">
      {/* Top Navigation & Heading */}
      <div className="mb-6 flex flex-col gap-4 border-b border-[var(--border-hairline)] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link
            href="/"
            className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-[#0F294A] hover:text-[#B45309] dark:text-[#D4AF37]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Quay lại trang chủ</span>
          </Link>
          <h1 className="font-display mt-2 text-2xl font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-3xl">
            Luyện tập &amp; Thi thử HSK
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Ngân hàng {allQuestions.length} câu hỏi HSK (Nghe hiểu · Từ vựng · Ngữ pháp), tự động
            xáo trộn thứ tự câu và 4 đáp án A/B/C/D trong mỗi lần làm bài.
          </p>
        </div>

        <PlaybackSpeedControl compact />
      </div>

      {/* Thanh chuyển nhanh các công cụ Luyện tập */}
      <nav
        aria-label="Công cụ trong khu vực Luyện tập"
        className="mb-6 flex flex-wrap items-center gap-2 border-b border-[var(--border-hairline)] pb-4"
      >
        <span className="inline-flex min-h-[38px] items-center rounded-lg bg-[#0F294A] px-3.5 py-1.5 text-xs font-semibold text-white">
          Đề thi &amp; Câu hỏi HSK
        </span>
        <Link
          href="/ghi-nho-hsk1"
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 py-1.5 text-xs font-bold text-[#0F294A] transition-colors hover:bg-[#E5C158]"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Ghi nhớ sâu HSK 1 (SRS &amp; 10 từ/phiên)</span>
        </Link>
        <Link
          href="/flashcard"
          className="inline-flex min-h-[38px] items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-semibold text-[#0F294A] transition-colors hover:border-[#D4AF37] dark:text-[#FAF8F5]"
        >
          Flashcard 3D
        </Link>
        <Link
          href="/luyen-phat-am"
          className="inline-flex min-h-[38px] items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-semibold text-[#0F294A] transition-colors hover:border-[#D4AF37] dark:text-[#FAF8F5]"
        >
          Nghe / Đọc &amp; Giao tiếp AI
        </Link>
        <Link
          href="/ar-luyen-viet"
          className="inline-flex min-h-[38px] items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-semibold text-[#0F294A] transition-colors hover:border-[#D4AF37] dark:text-[#FAF8F5]"
        >
          Viết chữ Hán AR
        </Link>
        <Link
          href="/tai-lieu/luyen-tap-hsk1"
          className="inline-flex min-h-[38px] items-center rounded-lg border border-[#D4AF37]/60 bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-semibold text-[#B45309] transition-colors hover:bg-[var(--bg-subtle)] dark:text-[#D4AF37]"
        >
          Phòng HSK 1 (3.0) &amp; Ngữ cảnh VIP →
        </Link>
      </nav>

      {/* Mode Switcher */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Chọn chế độ luyện tập hoặc thi thử HSK"
          className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'practice'}
            onClick={() => {
              stopSpeech();
              setMode('practice');
            }}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'practice'
                ? 'bg-[#0F294A] text-white'
                : 'text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-ink)]'
            }`}
          >
            <Sparkles className="h-4 w-4 text-[#D4AF37]" />
            <span>Luyện tập tự do</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'exam'}
            onClick={() => {
              stopSpeech();
              setMode('exam');
            }}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'exam'
                ? 'bg-[#0F294A] text-white'
                : 'text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-ink)]'
            }`}
          >
            <ClipboardCheck className="h-4 w-4 text-[#D4AF37]" />
            <span>Thi thử HSK (Tính giờ)</span>
          </button>
        </div>

        <div className="text-xs text-[var(--text-muted)]">
          <Link
            href="/nhap-mon"
            className="font-semibold text-[#0F294A] underline-offset-4 hover:underline dark:text-[#D4AF37]"
          >
            Chưa thuộc Pinyin? Học Từ số 0 →
          </Link>
        </div>
      </div>

      {/* MODE 1: LUYỆN TẬP TỰ DO */}
      {mode === 'practice' ? (
        <section className="space-y-6">
          {/* Filters Bar */}
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                role="group"
                aria-label="Lọc cấp độ HSK luyện tập"
                className="flex flex-wrap items-center gap-1.5"
              >
                {(
                  [
                    { key: 'all', label: 'Tất cả HSK' },
                    { key: 1, label: 'HSK 1' },
                    { key: 2, label: 'HSK 2' },
                    { key: 3, label: 'HSK 3' },
                    { key: 4, label: 'HSK 4' },
                    { key: 5, label: 'HSK 5' },
                    { key: 6, label: 'HSK 6' },
                  ] as const
                ).map((item) => {
                  const active = levelFilter === item.key;
                  return (
                    <button
                      key={String(item.key)}
                      type="button"
                      onClick={() => setLevelFilter(item.key)}
                      className={`min-h-[40px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'border border-[#D4AF37] bg-[#0F294A] text-white'
                          : 'border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:border-[#D4AF37] hover:text-[var(--text-ink)]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => rebuildPracticeDeck(levelFilter, typeFilter)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D4AF37]/60 bg-[var(--bg-canvas)] px-3.5 py-1.5 text-xs font-semibold text-[#0F294A] transition-colors hover:bg-[var(--bg-subtle)] dark:text-[#D4AF37] cursor-pointer"
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span>Xáo trộn bộ mới</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-3">
              <div
                role="group"
                aria-label="Lọc dạng câu hỏi"
                className="flex flex-wrap items-center gap-1.5"
              >
                {(
                  [
                    { key: 'all', label: 'Tất cả dạng' },
                    { key: 'listening', label: 'Nghe hiểu' },
                    { key: 'vocab', label: 'Từ vựng' },
                    { key: 'grammar', label: 'Ngữ pháp & Sắp xếp' },
                  ] as const
                ).map((item) => {
                  const active = typeFilter === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setTypeFilter(item.key)}
                      className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'border border-[#D4AF37] bg-[#0F294A]/10 text-[#0F294A] dark:bg-[#D4AF37]/20 dark:text-[#D4AF37]'
                          : 'text-[var(--text-muted)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-ink)]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              <div className="font-mono-tabular text-xs font-medium text-[var(--text-muted)]">
                Đúng <strong className="text-[#0F766E] dark:text-[#5EEAD4]">{practiceStats.correct}</strong> /{' '}
                {practiceStats.answered} câu đã trả lời · Tổng {practiceStats.total} câu
              </div>
            </div>
          </div>

          {/* Practice Body */}
          {practiceDeck.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center">
              <p className="font-display text-lg font-semibold text-[var(--text-ink)]">
                Chưa có câu hỏi cho bộ lọc này
              </p>
              <p className="mt-1 text-sm text-[var(--text-muted)]">
                Thử chọn tất cả cấp độ hoặc dạng câu hỏi khác.
              </p>
              <button
                type="button"
                onClick={() => {
                  setLevelFilter('all');
                  setTypeFilter('all');
                }}
                className="mt-4 min-h-[44px] rounded-lg border border-[#D4AF37]/60 bg-[#0F294A] px-5 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Hiển thị tất cả câu hỏi
              </button>
            </div>
          ) : practiceFinished ? (
            <div className="rounded-2xl border-2 border-[#D4AF37]/70 bg-[var(--bg-surface)] p-6 sm:p-8 text-center space-y-5">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#D4AF37] bg-[#0F294A] text-[#D4AF37]">
                <Award className="h-7 w-7" />
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold text-[var(--text-ink)]">
                  Hoàn thành lượt luyện tập!
                </h2>
                <p className="mt-2 text-sm text-[var(--text-muted)]">
                  Bạn trả lời đúng{' '}
                  <strong className="font-mono-tabular text-[#0F766E] dark:text-[#5EEAD4]">
                    {practiceStats.correct}/{practiceStats.total}
                  </strong>{' '}
                  câu hỏi (
                  <span className="font-mono-tabular">
                    {practiceStats.total > 0
                      ? Math.round((practiceStats.correct / practiceStats.total) * 100)
                      : 0}
                    %
                  </span>
                  ).
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => rebuildPracticeDeck(levelFilter, typeFilter)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0A1D36] cursor-pointer"
                >
                  <Shuffle className="h-4 w-4 text-[#D4AF37]" />
                  <span>Xáo đề luyện tập lại</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPracticeFinished(false);
                    setPracticeIndex(0);
                  }}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4AF37]/60 bg-[var(--bg-canvas)] px-5 py-2.5 text-sm font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  <span>Xem lại từng câu vừa làm</span>
                </button>
              </div>
            </div>
          ) : currentPracticeItem ? (
            <div className="rounded-2xl border border-[#D4AF37]/55 bg-[var(--bg-surface)] p-5 sm:p-7 space-y-5 shadow-2xs">
              {/* Progress bar */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[#0F294A] dark:text-[#D4AF37]">
                      HSK {currentPracticeItem.question.hsk_level}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{questionTypeLabel(currentPracticeItem.question.question_type)}</span>
                  </div>
                  <span className="font-mono-tabular font-semibold text-[var(--text-ink)]">
                    Câu {practiceIndex + 1} / {practiceDeck.length}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                  <div
                    className="h-full rounded-full bg-[#0F294A] transition-all duration-300 dark:bg-[#D4AF37]"
                    style={{
                      width: `${Math.round(((practiceIndex + 1) / practiceDeck.length) * 100)}%`,
                    }}
                  />
                </div>
              </div>

              {/* Listening Audio Button */}
              {(currentPracticeItem.question.question_type === 'listening' ||
                currentPracticeItem.question.audio_text) && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D4AF37]/45 bg-[var(--bg-canvas)] p-3.5">
                  <div className="flex items-center gap-2.5 text-xs text-[var(--text-muted)]">
                    <Headphones className="h-4 w-4 text-[#0F294A] dark:text-[#D4AF37]" />
                    <span>
                      {currentPracticeItem.question.question_type === 'listening'
                        ? 'Bấm nghe phát âm chuẩn Bắc Kinh trước khi chọn đáp án:'
                        : 'Nghe phát âm mẫu của câu/từ trong đề:'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handlePlayAudio(
                          `practice-${currentPracticeItem.question.id}`,
                          currentPracticeItem.question.audio_text ||
                            currentPracticeItem.question.question_text
                        )
                      }
                      className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        ttsActive && ttsTag === `practice-${currentPracticeItem.question.id}`
                          ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                          : 'border-[#D4AF37]/70 bg-[var(--bg-surface)] text-[#0F294A] hover:bg-[#0F294A] hover:text-white dark:text-[#D4AF37]'
                      }`}
                    >
                      <SpeakerWaveIcon
                        active={ttsPlaying && ttsTag === `practice-${currentPracticeItem.question.id}`}
                        loading={ttsLoading && ttsTag === `practice-${currentPracticeItem.question.id}`}
                        className="h-4 w-4 text-[#D4AF37]"
                      />
                      <span>
                        {ttsLoading && ttsTag === `practice-${currentPracticeItem.question.id}`
                          ? 'Đang tải giọng Bắc Kinh...'
                          : ttsPlaying && ttsTag === `practice-${currentPracticeItem.question.id}`
                          ? `Đang đọc (${playbackSpeed}x)...`
                          : `Nghe câu hỏi (${playbackSpeed}x)`}
                      </span>
                    </button>

                    {ttsActive && ttsTag === `practice-${currentPracticeItem.question.id}` && (
                      <button
                        type="button"
                        onClick={stopSpeech}
                        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#D4AF37] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[#0F294A] dark:text-[#D4AF37] cursor-pointer"
                      >
                        <Square className="h-3.5 w-3.5 fill-current" />
                        <span>Dừng</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Question Prompt */}
              <h2 className="font-display text-lg font-bold leading-relaxed text-[var(--text-ink)] sm:text-xl">
                {currentPracticeItem.question.question_text}
              </h2>

              {/* 4 Shuffled Options A/B/C/D */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {currentPracticeItem.shuffledOptions.map((option, optIdx) => {
                  const letter = OPTION_LETTERS[optIdx];
                  const isLocked = Boolean(currentPracticeChoice);
                  const isSelected = currentPracticeChoice === option;
                  const isTrueAnswer = option === currentPracticeItem.question.correct_answer;

                  let cardStyle =
                    'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37] hover:bg-[var(--bg-subtle)]/60';
                  if (isLocked) {
                    if (isTrueAnswer) {
                      cardStyle =
                        'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] dark:border-[#2DD4BF] dark:bg-[#0F766E]/25 dark:text-[#5EEAD4]';
                    } else if (isSelected) {
                      cardStyle =
                        'border-[#B45309] bg-[#FFFBEB] text-[#92400E] dark:border-[#F59E0B] dark:bg-[#B45309]/25 dark:text-[#FCD34D]';
                    } else {
                      cardStyle =
                        'border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 text-[var(--text-muted)] opacity-75';
                    }
                  }

                  return (
                    <button
                      key={`${currentPracticeItem.question.id}-${optIdx}`}
                      type="button"
                      disabled={isLocked}
                      onClick={() => handleSelectPracticeOption(option)}
                      className={`flex min-h-[54px] w-full items-start gap-3 rounded-xl border p-3.5 text-left text-sm font-medium transition-colors ${
                        isLocked ? 'cursor-default' : 'cursor-pointer'
                      } ${cardStyle}`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-xs font-bold ${
                          isLocked && isTrueAnswer
                            ? 'border-[#0F766E] bg-[#0F766E] text-white'
                            : isLocked && isSelected
                            ? 'border-[#B45309] bg-[#B45309] text-white'
                            : 'border-[#D4AF37]/60 bg-[#0F294A] text-white'
                        }`}
                      >
                        {letter}
                      </span>
                      <span className="flex-1 pt-0.5 leading-snug">{option}</span>
                      {isLocked && isTrueAnswer && (
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#0F766E] dark:text-[#5EEAD4]" />
                      )}
                      {isLocked && isSelected && !isTrueAnswer && (
                        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309] dark:text-[#FCD34D]" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Instant Explanation Box */}
              {currentPracticeChoice && (
                <div
                  role="status"
                  className={`rounded-xl border p-4 text-sm ${
                    currentPracticeChoice === currentPracticeItem.question.correct_answer
                      ? 'border-[#0D9488]/45 bg-[#F0FDFA] text-[#0D9488] dark:border-[#2DD4BF]/40 dark:bg-[#0D9488]/20 dark:text-[#5EEAD4]'
                      : 'border-[#D97706]/45 bg-[#FFFBEB] text-[#B45309] dark:border-[#F59E0B]/40 dark:bg-[#D97706]/20 dark:text-[#FCD34D]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold">
                      {currentPracticeChoice === currentPracticeItem.question.correct_answer
                        ? 'Chính xác!'
                        : `Chưa đúng — Đáp án đúng: ${currentPracticeItem.question.correct_answer}`}
                    </p>
                    {currentPracticeItem.question.audio_text &&
                      currentPracticeItem.question.question_type !== 'listening' && (
                        <button
                          type="button"
                          onClick={() =>
                            handlePlayAudio(
                              `explain-${currentPracticeItem.question.id}`,
                              currentPracticeItem.question.audio_text
                            )
                          }
                          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-current/30 bg-white/70 px-3 py-1 text-xs font-semibold dark:bg-black/20 cursor-pointer"
                        >
                          <SpeakerWaveIcon
                            active={ttsPlaying && ttsTag === `explain-${currentPracticeItem.question.id}`}
                            loading={ttsLoading && ttsTag === `explain-${currentPracticeItem.question.id}`}
                            className="h-3.5 w-3.5"
                          />
                          <span>Nghe lại mẫu câu</span>
                        </button>
                      )}
                  </div>
                  {currentPracticeItem.question.explanation && (
                    <p className="mt-2 leading-relaxed text-[var(--text-ink)]">
                      {currentPracticeItem.question.explanation}
                    </p>
                  )}

                  {currentPracticeItem.question.question_type === 'listening' &&
                    currentPracticeItem.question.audio_text && (
                      <ListeningTranscriptFeedback
                        questionId={currentPracticeItem.question.id}
                        audioText={currentPracticeItem.question.audio_text}
                        audioPinyin={currentPracticeItem.question.audio_pinyin}
                        audioMeaning={currentPracticeItem.question.audio_meaning}
                        explanation={currentPracticeItem.question.explanation}
                        speak={speak}
                        ttsLoading={ttsLoading}
                        ttsPlaying={ttsPlaying}
                        ttsTag={ttsTag}
                      />
                    )}
                </div>
              )}

              {/* Prev / Next Navigation */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-4 pb-2 sm:pr-0">
                <button
                  type="button"
                  disabled={practiceIndex === 0}
                  onClick={() => setPracticeIndex((prev) => Math.max(0, prev - 1))}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-semibold text-[var(--text-ink)] disabled:opacity-40 cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Câu trước</span>
                </button>

                {practiceIndex + 1 < practiceDeck.length ? (
                  <button
                    type="button"
                    onClick={() => setPracticeIndex((prev) => prev + 1)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0A1D36] cursor-pointer"
                  >
                    <span>Câu tiếp theo</span>
                    <ArrowRight className="h-4 w-4 text-[#D4AF37]" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setPracticeFinished(true)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0A1D36] cursor-pointer"
                  >
                    <Check className="h-4 w-4 text-[#D4AF37]" />
                    <span>Hoàn thành lượt luyện</span>
                  </button>
                )}
              </div>
            </div>
          ) : null}
        </section>
      ) : (
        /* MODE 2: THI THỬ HSK (CÓ ĐỒNG HỒ ĐẾM NGƯỢC & BẢNG CHẤM ĐIỂM) */
        <section className="space-y-6">
          {examPhase === 'setup' ? (
            <div className="rounded-2xl border border-[#D4AF37]/55 bg-[var(--bg-surface)] p-6 sm:p-8 space-y-6">
              <div>
                <h2 className="font-display text-xl font-bold text-[var(--text-ink)] sm:text-2xl">
                  Thiết lập đề thi thử HSK
                </h2>
                <p className="mt-1.5 text-sm text-[var(--text-muted)]">
                  Hệ thống sẽ xáo trộn ngẫu nhiên toàn bộ câu hỏi thuộc cấp độ đã chọn cùng 4 đáp
                  án A/B/C/D, tính giờ theo quy chuẩn và chấm điểm trên thang 300 điểm (Đạt từ 180/300).
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-[var(--text-ink)]">Chọn cấp độ bài thi</p>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { key: 'all', label: 'Tổng hợp HSK 1–6' },
                      { key: 1, label: 'HSK 1' },
                      { key: 2, label: 'HSK 2' },
                      { key: 3, label: 'HSK 3' },
                      { key: 4, label: 'HSK 4' },
                      { key: 5, label: 'HSK 5' },
                      { key: 6, label: 'HSK 6' },
                    ] as const
                  ).map((item) => {
                    const active = examLevel === item.key;
                    return (
                      <button
                        key={String(item.key)}
                        type="button"
                        onClick={() => setExamLevel(item.key)}
                        className={`min-h-[44px] rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'border border-[#D4AF37] bg-[#0F294A] text-white'
                            : 'border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:border-[#D4AF37] hover:text-[var(--text-ink)]'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#D4AF37]/40 bg-[var(--bg-canvas)] p-4 sm:grid-cols-3">
                <div>
                  <p className="text-xs text-[var(--text-muted)]">Số câu hỏi trong đề</p>
                  <p className="font-mono-tabular mt-1 text-lg font-bold text-[var(--text-ink)]">
                    {examPool.length} câu
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[var(--text-muted)]">Thời gian làm bài</p>
                  <p className="font-mono-tabular mt-1 text-lg font-bold text-[var(--text-ink)]">
                    {Math.max(5, examPool.length)} phút
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[var(--text-muted)]">Ngưỡng đạt chuẩn HSK</p>
                  <p className="font-mono-tabular mt-1 text-lg font-bold text-[#0F766E] dark:text-[#5EEAD4]">
                    ≥ 180 / 300 điểm (60%)
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={examPool.length === 0}
                onClick={handleStartExam}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0A1D36] disabled:opacity-45 cursor-pointer"
              >
                <ClipboardCheck className="h-4 w-4 text-[#D4AF37]" />
                <span>Bắt đầu làm bài thi ngay</span>
              </button>
            </div>
          ) : examPhase === 'running' && currentExamItem ? (
            <div className="space-y-5">
              {/* Sticky Exam Status & Countdown Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D4AF37]/70 bg-[#0F294A] px-4 py-3 text-white shadow-sm sm:px-6">
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-[#D4AF37]" />
                    <span className="font-mono-tabular text-base font-bold sm:text-lg">
                      {formatTimer(examRemainingSeconds)}
                    </span>
                  </div>
                  <span aria-hidden="true" className="text-white/40">|</span>
                  <span className="font-mono-tabular text-xs text-[#FAF8F5]/90 sm:text-sm">
                    Đã làm {Object.keys(examAnswers).length}/{examDeck.length} câu
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleSubmitExam}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D4AF37] bg-[#D4AF37] px-4 py-2 text-xs font-bold text-[#0F294A] transition-colors hover:bg-[#E5C158] cursor-pointer"
                >
                  <Check className="h-4 w-4" />
                  <span>Nộp bài thi</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Main Question Area */}
                <div className="lg:col-span-8 rounded-2xl border border-[#D4AF37]/50 bg-[var(--bg-surface)] p-5 sm:p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[#0F294A] dark:text-[#D4AF37]">
                        HSK {currentExamItem.question.hsk_level}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{questionTypeLabel(currentExamItem.question.question_type)}</span>
                    </div>
                    <span className="font-mono-tabular font-semibold text-[var(--text-ink)]">
                      Câu {examIndex + 1} / {examDeck.length}
                    </span>
                  </div>

                  {(currentExamItem.question.question_type === 'listening' ||
                    currentExamItem.question.audio_text) && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D4AF37]/45 bg-[var(--bg-canvas)] p-3.5">
                      <span className="inline-flex items-center gap-2 text-xs text-[var(--text-muted)]">
                        <Headphones className="h-4 w-4 text-[#0F294A] dark:text-[#D4AF37]" />
                        <span>Nghe audio bài thi (tốc độ {playbackSpeed}x)</span>
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            handlePlayAudio(
                              `exam-${currentExamItem.question.id}`,
                              currentExamItem.question.audio_text ||
                                currentExamItem.question.question_text
                            )
                          }
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D4AF37]/70 bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                        >
                          <SpeakerWaveIcon
                            active={ttsPlaying && ttsTag === `exam-${currentExamItem.question.id}`}
                            loading={ttsLoading && ttsTag === `exam-${currentExamItem.question.id}`}
                            className="h-4 w-4 text-[#D4AF37]"
                          />
                          <span>
                            {ttsLoading && ttsTag === `exam-${currentExamItem.question.id}`
                              ? 'Đang tải...'
                              : ttsPlaying && ttsTag === `exam-${currentExamItem.question.id}`
                              ? 'Đang phát...'
                              : 'Nghe câu hỏi'}
                          </span>
                        </button>

                        {ttsActive && ttsTag === `exam-${currentExamItem.question.id}` && (
                          <button
                            type="button"
                            onClick={stopSpeech}
                            className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[#D4AF37] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[#0F294A] dark:text-[#D4AF37] cursor-pointer"
                          >
                            <Square className="h-3.5 w-3.5 fill-current" />
                            <span>Dừng</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  <h2 className="font-display text-lg font-bold leading-relaxed text-[var(--text-ink)] sm:text-xl">
                    {currentExamItem.question.question_text}
                  </h2>

                  <div className="space-y-2.5">
                    {currentExamItem.shuffledOptions.map((option, optIdx) => {
                      const letter = OPTION_LETTERS[optIdx];
                      const selected = examAnswers[currentExamItem.question.id] === option;
                      return (
                        <button
                          key={`${currentExamItem.question.id}-${optIdx}`}
                          type="button"
                          onClick={() =>
                            setExamAnswers((prev) => ({
                              ...prev,
                              [currentExamItem.question.id]: option,
                            }))
                          }
                          className={`flex min-h-[50px] w-full items-start gap-3 rounded-xl border p-3.5 text-left text-sm font-medium transition-colors cursor-pointer ${
                            selected
                              ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]'
                          }`}
                        >
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                              selected
                                ? 'bg-[#D4AF37] text-[#0F294A]'
                                : 'bg-[#0F294A]/10 text-[#0F294A] dark:bg-[#D4AF37]/20 dark:text-[#D4AF37]'
                            }`}
                          >
                            {letter}
                          </span>
                          <span className="flex-1 pt-0.5 leading-snug">{option}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-4">
                    <button
                      type="button"
                      disabled={examIndex === 0}
                      onClick={() => setExamIndex((prev) => Math.max(0, prev - 1))}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-semibold text-[var(--text-ink)] disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      <span>Câu trước</span>
                    </button>

                    {examIndex + 1 < examDeck.length ? (
                      <button
                        type="button"
                        onClick={() => setExamIndex((prev) => prev + 1)}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                      >
                        <span>Câu tiếp theo</span>
                        <ArrowRight className="h-4 w-4 text-[#D4AF37]" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleSubmitExam}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2 text-xs font-semibold text-white cursor-pointer"
                      >
                        <Check className="h-4 w-4 text-[#D4AF37]" />
                        <span>Hoàn thành &amp; Nộp bài</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Right Column: Question Navigator Palette */}
                <aside className="lg:col-span-4 rounded-2xl border border-[#D4AF37]/45 bg-[var(--bg-surface)] p-4 sm:p-5 h-fit space-y-4">
                  <div>
                    <h3 className="font-display text-sm font-bold text-[var(--text-ink)]">
                      Bảng điều hướng câu hỏi
                    </h3>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      Bấm vào số câu để chuyển nhanh
                    </p>
                  </div>

                  <div className="grid grid-cols-6 gap-2">
                    {examDeck.map((item, idx) => {
                      const isCurrent = idx === examIndex;
                      const isAnswered = Boolean(examAnswers[item.question.id]);
                      return (
                        <button
                          key={item.question.id}
                          type="button"
                          onClick={() => setExamIndex(idx)}
                          className={`font-mono-tabular flex h-10 w-full items-center justify-center rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                            isCurrent
                              ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                              : isAnswered
                              ? 'border-[#D4AF37]/80 bg-[#D4AF37]/20 text-[#0F294A] dark:text-[#D4AF37]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                          }`}
                        >
                          {idx + 1}
                        </button>
                      );
                    })}
                  </div>
                </aside>
              </div>
            </div>
          ) : (
            /* EXAM SUBMITTED SUMMARY & DETAILED REVIEW */
            <div className="space-y-6">
              <div className="rounded-2xl border-2 border-[#D4AF37]/75 bg-[var(--bg-surface)] p-6 sm:p-8">
                <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
                  <div className="space-y-2">
                    <p
                      className={`inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide ${
                        examSummary.passed
                          ? 'text-[#0F766E] dark:text-[#5EEAD4]'
                          : 'text-[#B45309] dark:text-[#FCD34D]'
                      }`}
                    >
                      {examSummary.passed ? (
                        <>
                          <CheckCircle2 className="h-4 w-4" />
                          <span>Đạt chuẩn bài thi thử HSK (≥ 180/300)</span>
                        </>
                      ) : (
                        <>
                          <AlertCircle className="h-4 w-4" />
                          <span>Chưa đạt ngưỡng 180/300 — Cần ôn tập thêm</span>
                        </>
                      )}
                    </p>
                    <h2 className="font-display text-2xl font-bold text-[var(--text-ink)] sm:text-3xl">
                      Kết quả: <span className="font-mono-tabular">{examSummary.hskScore}</span> / 300 điểm
                    </h2>
                    <p className="text-sm text-[var(--text-muted)]">
                      Đúng{' '}
                      <strong className="font-mono-tabular text-[var(--text-ink)]">
                        {examSummary.correct}/{examSummary.total}
                      </strong>{' '}
                      câu ({examSummary.percent}%) · Thời gian làm bài:{' '}
                      <span className="font-mono-tabular">{formatTimer(examSummary.timeSpent)}</span>
                    </p>
                    {user ? (
                      examHistorySaved && (
                        <p className="text-xs font-medium text-[#0F766E] dark:text-[#5EEAD4]">
                          Đã lưu kết quả vào{' '}
                          <Link href="/tai-khoan" className="underline underline-offset-2">
                            bảng thành tích cá nhân
                          </Link>
                          .
                        </p>
                      )
                    ) : (
                      <p className="text-xs text-[#B45309] dark:text-[#D4AF37]">
                        <Link href="/dang-nhap" className="underline underline-offset-2">
                          Đăng nhập
                        </Link>{' '}
                        để lưu điểm thi thử vào lịch sử tài khoản.
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={handleStartExam}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0A1D36] cursor-pointer"
                    >
                      <Shuffle className="h-4 w-4 text-[#D4AF37]" />
                      <span>Thi lại đề mới (xáo ngẫu nhiên)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setExamPhase('setup')}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2.5 text-xs font-semibold text-[var(--text-ink)] cursor-pointer"
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>Chọn cấp độ khác</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Filter Review */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-display text-lg font-bold text-[var(--text-ink)]">
                  Chi tiết đáp án &amp; giải thích từng câu
                </h3>
                <div className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1">
                  <button
                    type="button"
                    onClick={() => setReviewFilter('all')}
                    className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer ${
                      reviewFilter === 'all'
                        ? 'bg-[#0F294A] text-white'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    Tất cả ({examDeck.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setReviewFilter('wrong')}
                    className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer ${
                      reviewFilter === 'wrong'
                        ? 'bg-[#B45309] text-white'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    Câu sai / chưa làm ({examDeck.length - examSummary.correct})
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {examReviewItems.map((item, idx) => {
                  const picked = examAnswers[item.question.id];
                  const isCorrect = picked === item.question.correct_answer;

                  return (
                    <article
                      key={item.question.id}
                      className={`rounded-2xl border p-5 space-y-3 bg-[var(--bg-surface)] ${
                        isCorrect
                          ? 'border-[#0F766E]/45'
                          : 'border-[#B45309]/55'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-2 text-[var(--text-muted)]">
                          <span className="font-mono-tabular font-bold text-[var(--text-ink)]">
                            Câu #{idx + 1}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>HSK {item.question.hsk_level}</span>
                          <span aria-hidden="true">·</span>
                          <span>{questionTypeLabel(item.question.question_type)}</span>
                        </div>

                        <span
                          className={`inline-flex items-center gap-1 font-bold ${
                            isCorrect
                              ? 'text-[#0F766E] dark:text-[#5EEAD4]'
                              : 'text-[#B45309] dark:text-[#FCD34D]'
                          }`}
                        >
                          {isCorrect ? (
                            <>
                              <CheckCircle2 className="h-4 w-4" />
                              <span>Đúng</span>
                            </>
                          ) : (
                            <>
                              <AlertCircle className="h-4 w-4" />
                              <span>{picked ? 'Chưa đúng' : 'Chưa trả lời'}</span>
                            </>
                          )}
                        </span>
                      </div>

                      <p className="font-display text-base font-semibold text-[var(--text-ink)]">
                        {item.question.question_text}
                      </p>

                      <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2">
                          <span className="text-[var(--text-muted)]">Bạn chọn: </span>
                          <strong className="text-[var(--text-ink)]">
                            {picked || 'Chưa chọn đáp án'}
                          </strong>
                        </div>
                        <div className="rounded-lg border border-[#0F766E]/35 bg-[#F0FDFA] px-3 py-2 text-[#0F766E] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]">
                          <span>Đáp án đúng: </span>
                          <strong>{item.question.correct_answer}</strong>
                        </div>
                      </div>

                      {item.question.explanation && (
                        <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                          <strong className="text-[var(--text-ink)]">Giải thích:</strong>{' '}
                          {item.question.explanation}
                        </p>
                      )}

                      {item.question.audio_text &&
                        (item.question.question_type === 'listening' ? (
                          <ListeningTranscriptFeedback
                            questionId={`exam-rev-${item.question.id}`}
                            audioText={item.question.audio_text}
                            audioPinyin={item.question.audio_pinyin}
                            audioMeaning={item.question.audio_meaning}
                            explanation={item.question.explanation}
                            speak={speak}
                            ttsLoading={ttsLoading}
                            ttsPlaying={ttsPlaying}
                            ttsTag={ttsTag}
                          />
                        ) : (
                          <div>
                            <button
                              type="button"
                              onClick={() =>
                                handlePlayAudio(
                                  `review-${item.question.id}`,
                                  item.question.audio_text
                                )
                              }
                              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D4AF37]/60 bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[#0F294A] dark:text-[#D4AF37] cursor-pointer"
                            >
                              <SpeakerWaveIcon
                                active={ttsPlaying && ttsTag === `review-${item.question.id}`}
                                loading={ttsLoading && ttsTag === `review-${item.question.id}`}
                                className="h-3.5 w-3.5"
                              />
                              <span>Nghe lại audio ({playbackSpeed}x)</span>
                            </button>
                          </div>
                        ))}
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
