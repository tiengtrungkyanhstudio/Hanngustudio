'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Award,
  BookOpenCheck,
  CheckCircle2,
  ClipboardCheck,
  Mic,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { DEFAULT_FLASHCARDS } from '@/lib/learningData';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import {
  normalizeUserFlashcardProgress,
  normalizeUserStudyHistoryRecord,
  type UserStudyHistoryRecord,
} from '@/lib/types';

const HANZI_REGEX = /[\u4e00-\u9fff\u3400-\u4dbf]/;

function formatDateTimeVi(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(dt);
  } catch {
    return dt.toLocaleString('vi-VN');
  }
}

function isHistoryPassed(item: UserStudyHistoryRecord): boolean {
  if (typeof item.details?.passed === 'boolean') {
    return item.details.passed;
  }
  if (item.total_score > 0) {
    return item.score / item.total_score >= 0.6;
  }
  return item.score >= 60;
}

export function UserLearningDashboard() {
  const { user } = useAuth();

  const [loading, setLoading] = useState<boolean>(true);
  const [totalFlashcards, setTotalFlashcards] = useState<number>(DEFAULT_FLASHCARDS.length);
  const [masteredCount, setMasteredCount] = useState<number>(0);
  const [reviewCount, setReviewCount] = useState<number>(0);
  const [historyRows, setHistoryRows] = useState<UserStudyHistoryRecord[]>([]);

  const loadDashboardData = useCallback(async () => {
    if (!user) return;
    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [flashcardsRes, progressRes, historyRes] = await Promise.all([
        supabase.from('flashcards').select('hanzi'),
        supabase.from('user_flashcard_progress').select('*').eq('user_id', user.id),
        supabase
          .from('user_study_history')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(200),
      ]);

      // 1. Total unique Hanzi flashcards across Supabase + built-in deck
      const hanziSet = new Set<string>(DEFAULT_FLASHCARDS.map((c) => c.hanzi.trim()));
      if (!flashcardsRes.error && Array.isArray(flashcardsRes.data)) {
        for (const row of flashcardsRes.data) {
          const h = typeof row.hanzi === 'string' ? row.hanzi.trim() : '';
          if (h) hanziSet.add(h);
        }
      }
      setTotalFlashcards(hanziSet.size);

      // 2. User's flashcard mastery progress
      let mastered = 0;
      let review = 0;
      if (!progressRes.error && Array.isArray(progressRes.data)) {
        const seenProgress = new Set<string>();
        for (const row of progressRes.data) {
          const parsed = normalizeUserFlashcardProgress(row as Record<string, unknown>);
          if (!parsed || seenProgress.has(parsed.hanzi)) continue;
          seenProgress.add(parsed.hanzi);
          if (parsed.status === 'mastered') mastered += 1;
          else if (parsed.status === 'review') review += 1;
        }
      }
      setMasteredCount(mastered);
      setReviewCount(review);

      // 3. Study history (HSK Mock + AI Pronunciation)
      if (!historyRes.error && Array.isArray(historyRes.data)) {
        const parsedHistory = historyRes.data
          .map((row) => normalizeUserStudyHistoryRecord(row as Record<string, unknown>))
          .filter((item): item is UserStudyHistoryRecord => Boolean(item));
        setHistoryRows(parsedHistory);
      } else {
        setHistoryRows([]);
      }
    } catch {
      // Keep graceful defaults if tables are not yet provisioned
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadDashboardData();
  }, [loadDashboardData]);

  const metrics = useMemo(() => {
    const hskItems = historyRows.filter((r) => r.activity_type === 'hsk_mock');
    const pronItems = historyRows.filter((r) => r.activity_type === 'pronunciation');

    let hskAvgScore: number | null = null;
    let hskAvgPercent: number | null = null;
    if (hskItems.length > 0) {
      const ratioSum = hskItems.reduce(
        (acc, item) => acc + (item.total_score > 0 ? item.score / item.total_score : 0),
        0
      );
      const avgRatio = ratioSum / hskItems.length;
      hskAvgPercent = Math.round(avgRatio * 100);
      hskAvgScore = Math.round(avgRatio * 300);
    }

    let pronAvgPercent: number | null = null;
    if (pronItems.length > 0) {
      const ratioSum = pronItems.reduce(
        (acc, item) => acc + (item.total_score > 0 ? item.score / item.total_score : item.score / 100),
        0
      );
      pronAvgPercent = Math.round((ratioSum / pronItems.length) * 100);
    }

    const vocabPercent =
      totalFlashcards > 0 ? Math.min(100, Math.round((masteredCount / totalFlashcards) * 100)) : 0;

    return {
      vocabPercent,
      hskCount: hskItems.length,
      hskAvgScore,
      hskAvgPercent,
      pronCount: pronItems.length,
      pronAvgPercent,
      recentFifteen: historyRows.slice(0, 15),
    };
  }, [historyRows, masteredCount, totalFlashcards]);

  if (!user) return null;

  return (
    <section
      aria-labelledby="learning-dashboard-heading"
      className="rounded-2xl border border-[#D4AF37]/65 bg-[#FAF8F5] p-5 shadow-2xs dark:bg-[#171A21] sm:p-7"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#D4AF37]/30 pb-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
            <Award className="h-3.5 w-3.5" />
            <span>Đồng bộ đa thiết bị theo tài khoản</span>
          </p>
          <h2
            id="learning-dashboard-heading"
            className="font-display mt-1 text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-2xl"
          >
            Tiến Độ Học Tập &amp; Lịch Sử Luyện Thi
          </h2>
        </div>

        <button
          type="button"
          onClick={() => void loadDashboardData()}
          disabled={loading}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D4AF37]/60 bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-semibold text-[#0F294A] transition-colors hover:border-[#D4AF37] hover:bg-[var(--bg-subtle)] disabled:opacity-55 dark:text-[#FAF8F5] whitespace-nowrap cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-[#D4AF37] ${loading ? 'animate-spin' : ''}`} />
          <span>Làm mới</span>
        </button>
      </div>

      {/* 3 Overview Stat Cards */}
      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {/* Card 1: Mastered Flashcards */}
        <div className="flex flex-col justify-between rounded-xl border border-[#D4AF37]/45 bg-[var(--bg-surface)] p-4">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[var(--text-muted)]">
              <span>Số từ vựng đã thuộc</span>
              <BookOpenCheck className="h-4 w-4 shrink-0 text-[#D4AF37]" />
            </div>
            <p className="font-display font-mono-tabular mt-2 text-2xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
              {loading ? '...' : `${masteredCount} / ${totalFlashcards}`}
            </p>
          </div>

          <div className="mt-3 space-y-1.5">
            <div
              role="progressbar"
              aria-valuenow={metrics.vocabPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Tiến độ từ vựng đã thuộc"
              className="h-2 w-full overflow-hidden rounded-full bg-[#0F294A]/12 dark:bg-white/10"
            >
              <div
                className="h-full rounded-full bg-[#0F294A] transition-all duration-300 dark:bg-[#D4AF37]"
                style={{ width: `${metrics.vocabPercent}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
              <span className="font-mono-tabular font-semibold text-[#0F294A] dark:text-[#D4AF37]">
                {metrics.vocabPercent}% hoàn thành
              </span>
              <span className="font-mono-tabular">{reviewCount} cần ôn</span>
            </div>
          </div>
        </div>

        {/* Card 2: Average HSK Mock Exam Score */}
        <div className="flex flex-col justify-between rounded-xl border border-[#D4AF37]/45 bg-[var(--bg-surface)] p-4">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[var(--text-muted)]">
              <span>Điểm trung bình Thi thử HSK</span>
              <ClipboardCheck className="h-4 w-4 shrink-0 text-[#D4AF37]" />
            </div>
            <p className="font-display font-mono-tabular mt-2 text-2xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
              {loading
                ? '...'
                : metrics.hskAvgScore !== null
                ? `${metrics.hskAvgScore} / 300`
                : '—'}
            </p>
          </div>

          <p className="mt-3 text-[11px] text-[var(--text-muted)]">
            {metrics.hskCount > 0 ? (
              <span className="font-mono-tabular">
                Trung bình {metrics.hskAvgPercent}% · {metrics.hskCount} lượt thi thử
              </span>
            ) : (
              <Link
                href="/luyen-tap"
                className="font-medium text-[#B45309] underline-offset-2 hover:underline dark:text-[#D4AF37]"
              >
                Làm bài thi thử HSK đầu tiên →
              </Link>
            )}
          </p>
        </div>

        {/* Card 3: Average AI Pronunciation Score */}
        <div className="flex flex-col justify-between rounded-xl border border-[#D4AF37]/45 bg-[var(--bg-surface)] p-4">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[var(--text-muted)]">
              <span>Điểm trung bình Phát âm AI</span>
              <Mic className="h-4 w-4 shrink-0 text-[#D4AF37]" />
            </div>
            <p className="font-display font-mono-tabular mt-2 text-2xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
              {loading
                ? '...'
                : metrics.pronAvgPercent !== null
                ? `${metrics.pronAvgPercent}%`
                : '—'}
            </p>
          </div>

          <p className="mt-3 text-[11px] text-[var(--text-muted)]">
            {metrics.pronCount > 0 ? (
              <span className="font-mono-tabular">
                Thang 100 điểm · {metrics.pronCount} lượt luyện đọc
              </span>
            ) : (
              <Link
                href="/luyen-phat-am"
                className="font-medium text-[#B45309] underline-offset-2 hover:underline dark:text-[#D4AF37]"
              >
                Luyện chấm phát âm ngay →
              </Link>
            )}
          </p>
        </div>
      </div>

      {/* Recent Study History (15 most recent) */}
      <div className="mt-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-[#0F294A] dark:text-[#FAF8F5]">
            Lịch sử luyện tập gần đây
          </h3>
          <span className="text-xs text-[var(--text-muted)]">
            15 lượt thi thử HSK &amp; luyện phát âm mới nhất
          </span>
        </div>

        {loading ? (
          <div className="rounded-xl border border-[#D4AF37]/30 bg-[var(--bg-surface)] p-6 text-center text-xs text-[var(--text-muted)]">
            Đang tải lịch sử luyện tập của bạn...
          </div>
        ) : metrics.recentFifteen.length === 0 ? (
          <div className="rounded-xl border border-[#D4AF37]/30 bg-[var(--bg-surface)] p-6 text-center space-y-3">
            <p className="text-sm font-semibold text-[var(--text-ink)]">
              Chưa có lịch sử thi thử HSK hoặc chấm phát âm nào
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Kết quả sẽ tự động lưu tại đây sau mỗi lượt bạn nộp bài thi thử HSK hoặc hoàn thành
              chấm phát âm câu.
            </p>
            <div className="flex flex-wrap justify-center gap-2.5 pt-1">
              <Link
                href="/flashcard"
                className="inline-flex min-h-[40px] items-center rounded-xl border border-[#D4AF37]/60 bg-[var(--bg-canvas)] px-3.5 py-1.5 text-xs font-semibold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5]"
              >
                Học Flashcard
              </Link>
              <Link
                href="/luyen-tap"
                className="inline-flex min-h-[40px] items-center rounded-xl border border-[#D4AF37] bg-[#0F294A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0A1D36]"
              >
                Thi thử HSK
              </Link>
              <Link
                href="/luyen-phat-am"
                className="inline-flex min-h-[40px] items-center rounded-xl border border-[#D4AF37]/60 bg-[var(--bg-canvas)] px-3.5 py-1.5 text-xs font-semibold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5]"
              >
                AI Luyện phát âm
              </Link>
            </div>
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-[#D4AF37]/40 bg-[var(--bg-surface)] divide-y divide-[#D4AF37]/20">
            {metrics.recentFifteen.map((item) => {
              const isMock = item.activity_type === 'hsk_mock';
              const passed = isHistoryPassed(item);
              const containsHanzi = HANZI_REGEX.test(item.level_or_topic);
              const scoreText = isMock
                ? `${item.score}/${item.total_score}`
                : `${Math.round(item.score)}%`;

              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  {/* Left: Icon + Category + Level/Sentence */}
                  <div className="flex min-w-0 items-start gap-3">
                    <div
                      aria-hidden="true"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4AF37]/50 bg-[#0F294A] text-[#D4AF37]"
                    >
                      {isMock ? (
                        <ClipboardCheck className="h-4 w-4" />
                      ) : (
                        <Mic className="h-4 w-4" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)]">
                        <span className="font-semibold text-[#0F294A] dark:text-[#D4AF37]">
                          {isMock ? 'Thi thử HSK' : 'Phát âm AI'}
                        </span>
                        {isMock &&
                          typeof item.details?.correctCount === 'number' &&
                          typeof item.details?.totalQuestions === 'number' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-tabular">
                                {item.details.correctCount}/{item.details.totalQuestions} câu đúng
                              </span>
                            </>
                          )}
                        {!isMock &&
                          typeof item.details?.correctCount === 'number' &&
                          typeof item.details?.totalCharacters === 'number' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-tabular">
                                {item.details.correctCount}/{item.details.totalCharacters} chữ chuẩn
                              </span>
                            </>
                          )}
                      </div>

                      <p
                        className={`mt-0.5 truncate text-sm font-semibold text-[var(--text-ink)] ${
                          containsHanzi ? 'font-hanzi' : ''
                        }`}
                        title={item.level_or_topic}
                      >
                        {item.level_or_topic}
                      </p>
                    </div>
                  </div>

                  {/* Right: Score + Passed Badge + Timestamp */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pl-12 sm:justify-end sm:pl-0 shrink-0">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono-tabular text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                        {scoreText}
                      </span>

                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
                          passed
                            ? 'border-[#0F766E]/40 bg-[#F0FDFA] text-[#0F766E] dark:border-[#2DD4BF]/40 dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]'
                            : 'border-[#B45309]/40 bg-[#FFFBEB] text-[#B45309] dark:border-[#F59E0B]/40 dark:bg-[#B45309]/20 dark:text-[#FCD34D]'
                        }`}
                      >
                        {passed ? (
                          <>
                            <CheckCircle2 className="h-3 w-3 shrink-0" />
                            <span>Đạt</span>
                          </>
                        ) : (
                          <>
                            <RotateCcw className="h-3 w-3 shrink-0" />
                            <span>Cần cố gắng</span>
                          </>
                        )}
                      </span>
                    </div>

                    <time
                      dateTime={item.created_at}
                      className="font-mono-tabular text-xs text-[var(--text-muted)]"
                    >
                      {formatDateTimeVi(item.created_at)}
                    </time>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
