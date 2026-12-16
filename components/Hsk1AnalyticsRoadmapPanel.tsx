'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Award,
  BookOpen,
  Compass,
  Copy,
  Check,
  Loader2,
  NotebookPen,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import {
  computeSkillDiagnostics,
  type UserLearningAnalyticsRecord,
} from '@/lib/hsk1Analytics';
import {
  VIP_2STEP_PERSONALIZATION_SQL,
  VIP_THEMES_AND_ANALYTICS_SQL,
} from '@/lib/learningSql';
import {
  FOUNDATION_LEVEL_MAP,
  VIP_CONTEXT_MAP,
} from '@/lib/vipContexts';

interface Hsk1AnalyticsRoadmapPanelProps {
  analytics: UserLearningAnalyticsRecord;
  loading: boolean;
  missingTable: boolean;
  missing2StepColumns?: boolean;
  isAdmin: boolean;
  isWrongReviewActive: boolean;
  onStartWrongReview: () => void;
  onExitWrongReview: () => void;
  onRetrySync: () => void;
  onOpenWizard: () => void;
}

const PROGRESS_WIDTH_STEPS = [
  'w-[0%]',
  'w-[5%]',
  'w-[10%]',
  'w-[15%]',
  'w-[20%]',
  'w-[25%]',
  'w-[30%]',
  'w-[35%]',
  'w-[40%]',
  'w-[45%]',
  'w-[50%]',
  'w-[55%]',
  'w-[60%]',
  'w-[65%]',
  'w-[70%]',
  'w-[75%]',
  'w-[80%]',
  'w-[85%]',
  'w-[90%]',
  'w-[95%]',
  'w-[100%]',
] as const;

function getProgressWidthClass(accuracy: number | null): string {
  if (accuracy === null || accuracy <= 0) return 'w-[0%]';
  const clamped = Math.min(100, Math.max(5, Math.round(accuracy / 5) * 5));
  return PROGRESS_WIDTH_STEPS[clamped / 5] ?? 'w-[100%]';
}

function formatFeedbackDate(iso: string | null): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
    });
  } catch {
    return '';
  }
}

export function Hsk1AnalyticsRoadmapPanel({
  analytics,
  loading,
  missingTable,
  missing2StepColumns = false,
  isAdmin,
  isWrongReviewActive,
  onStartWrongReview,
  onExitWrongReview,
  onRetrySync,
  onOpenWizard,
}: Hsk1AnalyticsRoadmapPanelProps) {
  const [copiedSql, setCopiedSql] = useState(false);
  const [copied2StepSql, setCopied2StepSql] = useState(false);

  const diagnostics = useMemo(
    () => computeSkillDiagnostics(analytics.skill_stats),
    [analytics.skill_stats]
  );

  const foundationMeta = FOUNDATION_LEVEL_MAP[analytics.foundation_level];
  const wrongCount = analytics.wrong_question_ids.length;

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(VIP_THEMES_AND_ANALYTICS_SQL);
      setCopiedSql(true);
      window.setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      // Ignore clipboard restriction
    }
  };

  const handleCopy2StepSql = async () => {
    try {
      await navigator.clipboard.writeText(VIP_2STEP_PERSONALIZATION_SQL);
      setCopied2StepSql(true);
      window.setTimeout(() => setCopied2StepSql(false), 2500);
    } catch {
      // Ignore clipboard restriction
    }
  };

  return (
    <section
      aria-label="Lộ trình cá nhân hóa và Sổ tay lỗi sai HSK 1"
      className="space-y-4 rounded-2xl border border-[#D4AF37]/70 bg-[var(--bg-surface)] p-5 shadow-xs sm:p-6"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
            <Compass className="h-3.5 w-3.5" />
            <span>Đặc quyền Học viên · Lộ trình Cá nhân hóa 2 Bước</span>
          </div>
          <h2 className="font-display text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-xl">
            Chẩn đoán 4 Kỹ năng &amp; Sổ Tay Lỗi Sai Thông Minh
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {loading && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#D4AF37]" />
              <span>Đang đồng bộ...</span>
            </span>
          )}
          <button
            type="button"
            onClick={onOpenWizard}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#0A1D36] whitespace-nowrap cursor-pointer"
          >
            <Compass className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span>Thiết lập Lộ trình 2 Bước</span>
          </button>
        </div>
      </div>

      {/* 2-Stage Personalization Overview Banner */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#D4AF37]/55 bg-[#FAF8F5] p-4 dark:bg-[#171A21] lg:grid-cols-2">
        <div className="flex flex-col justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
              Bước 1 · Nền tảng cơ bản đã chọn
            </p>
            <p className="text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
              {foundationMeta.title}
            </p>
            <p className="text-xs leading-relaxed text-[var(--text-muted)]">
              {foundationMeta.recommendedFocus}
            </p>
          </div>
          <Link
            href={foundationMeta.ebookHref}
            className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-bold text-[#0F766E] hover:underline dark:text-[#5EEAD4]"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>{foundationMeta.ebookButtonLabel}</span>
          </Link>
        </div>

        <div className="flex flex-col justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
              Bước 2 · Ngữ cảnh thực chiến đang theo học
            </p>
            {analytics.selected_contexts.length === 0 && !analytics.custom_context_goal ? (
              <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                Bạn chưa chọn ngành nghề / mục tiêu thực chiến. Hãy bấm &ldquo;Thiết lập Lộ trình 2 Bước&rdquo; để mở bài luyện theo đúng công việc của bạn.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {analytics.selected_contexts.map((ctxKey) => (
                  <span
                    key={ctxKey}
                    className="inline-flex items-center rounded-md border border-[#D4AF37]/50 bg-[#FAF8F5] px-2 py-0.5 text-[11px] font-bold text-[#0F294A] dark:bg-[#20242D] dark:text-[#D4AF37]"
                  >
                    {VIP_CONTEXT_MAP[ctxKey]?.shortTitle ?? ctxKey}
                  </span>
                ))}
                {analytics.custom_context_goal && (
                  <span className="inline-flex items-center rounded-md border border-[#0F766E]/45 bg-[#F0FDFA] px-2 py-0.5 text-[11px] font-bold text-[#0F766E] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]">
                    {analytics.custom_context_goal}
                  </span>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onOpenWizard}
            className="inline-flex w-fit items-center gap-1 text-xs font-bold text-[#0F294A] hover:underline dark:text-[#D4AF37] cursor-pointer"
          >
            <span>Đổi nền tảng hoặc thêm ngành nghề mới →</span>
          </button>
        </div>
      </div>

      {missingTable && isAdmin && (
        <div className="space-y-2 rounded-xl border border-[#B45309]/55 bg-[#FFFBEB] p-3.5 text-xs text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]">
          <p className="font-bold">
            Admin: Cần chạy SQL tạo bảng <code>user_learning_analytics</code> trên Supabase để đồng bộ Sổ tay lỗi sai &amp; Gia sư AI giữa các thiết bị.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopySql}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-[#0F294A] px-3 py-1 text-xs font-bold text-white cursor-pointer"
            >
              {copiedSql ? (
                <Check className="h-3.5 w-3.5 text-[#D4AF37]" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-[#D4AF37]" />
              )}
              <span>{copiedSql ? 'Đã sao chép SQL' : 'Sao chép SQL khởi tạo'}</span>
            </button>
            <button
              type="button"
              onClick={onRetrySync}
              className="inline-flex min-h-[36px] items-center rounded-lg border border-[#D4AF37]/50 bg-white px-3 py-1 text-xs font-semibold text-[#0F294A] cursor-pointer"
            >
              Kiểm tra lại
            </button>
          </div>
        </div>
      )}

      {missing2StepColumns && !missingTable && isAdmin && (
        <div className="space-y-2 rounded-xl border border-[#B45309]/55 bg-[#FFFBEB] p-3.5 text-xs text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]">
          <p className="font-bold">
            Admin: Cần chạy SQL mở rộng Lộ trình 2 Bước (thêm cột cho <code>user_learning_analytics</code> &amp; tạo bảng <code>vip_context_scenarios</code>).
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopy2StepSql}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-[#0F294A] px-3 py-1 text-xs font-bold text-white cursor-pointer"
            >
              {copied2StepSql ? (
                <Check className="h-3.5 w-3.5 text-[#D4AF37]" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-[#D4AF37]" />
              )}
              <span>{copied2StepSql ? 'Đã sao chép SQL' : 'Sao chép SQL Lộ trình 2 Bước'}</span>
            </button>
            <button
              type="button"
              onClick={onRetrySync}
              className="inline-flex min-h-[36px] items-center rounded-lg border border-[#D4AF37]/50 bg-white px-3 py-1 text-xs font-semibold text-[#0F294A] cursor-pointer"
            >
              Kiểm tra lại
            </button>
          </div>
        </div>
      )}

      {/* Row 1: 4 Skill Bars + Strongest / Priority Highlights */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
              <TrendingUp className="h-4 w-4 text-[#D4AF37]" />
              <span>Tỉ lệ chính xác theo 4 chuyên đề</span>
            </h3>

            {diagnostics.practicedCount > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                {diagnostics.strongest && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-[#0F766E]/40 bg-[#F0FDFA] px-2 py-0.5 font-bold text-[#0F766E] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]">
                    <Award className="h-3 w-3" />
                    <span>Điểm mạnh: {diagnostics.strongest.meta.shortLabel}</span>
                  </span>
                )}
                {diagnostics.priority &&
                  diagnostics.priority.id !== diagnostics.strongest?.id && (
                    <span className="inline-flex items-center gap-1 rounded-md border border-[#B45309]/45 bg-[#FFFBEB] px-2 py-0.5 font-bold text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]">
                      <Target className="h-3 w-3" />
                      <span>Cần ưu tiên: {diagnostics.priority.meta.shortLabel}</span>
                    </span>
                  )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {diagnostics.items.map((item) => {
              const pct = item.accuracy ?? 0;
              const isPriority =
                diagnostics.priority?.id === item.id &&
                item.accuracy !== null &&
                item.accuracy < 80;
              const isStrong =
                diagnostics.strongest?.id === item.id &&
                item.accuracy !== null &&
                item.accuracy >= 70;

              return (
                <div
                  key={item.id}
                  className="space-y-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                      {item.meta.label}
                    </span>
                    <span
                      className={`font-mono-tabular font-bold ${
                        item.accuracy === null
                          ? 'text-[var(--text-muted)]'
                          : item.accuracy >= 75
                          ? 'text-[#0F766E] dark:text-[#5EEAD4]'
                          : 'text-[#B45309] dark:text-[#FCD34D]'
                      }`}
                    >
                      {item.accuracy === null ? 'Chưa làm' : `${pct}%`}
                    </span>
                  </div>

                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#E5E0D8] dark:bg-[#2C313D]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${getProgressWidthClass(item.accuracy)} ${
                        item.accuracy === null
                          ? 'bg-transparent'
                          : isStrong || pct >= 75
                          ? 'bg-[#0F766E]'
                          : isPriority
                          ? 'bg-[#B45309]'
                          : 'bg-[#D4AF37]'
                      }`}
                    />
                  </div>

                  <p className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                    {item.total > 0
                      ? `Đúng ${item.correct}/${item.total} câu đã luyện`
                      : 'Chưa có lượt nộp bài ở chuyên đề này'}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Wrong Answer Notebook + 1-Tap Recommendation */}
        <div className="flex flex-col justify-between gap-3.5 lg:col-span-5">
          {/* Smart Wrong-Answer Notebook Card */}
          <div className="rounded-xl border border-[#D4AF37]/75 bg-[#FAF8F5] p-4 dark:bg-[#171A21]">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="flex items-center gap-1.5 text-xs font-bold text-[#B45309] dark:text-[#D4AF37]">
                  <NotebookPen className="h-4 w-4" />
                  <span>Sổ Tay Lỗi Sai Thông Minh</span>
                </p>
                <p className="text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                  {wrongCount > 0
                    ? `Đang lưu ${wrongCount} câu từng làm sai`
                    : 'Tuyệt vời! Bạn chưa có câu sai tồn đọng'}
                </p>
                <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                  {wrongCount > 0
                    ? 'Làm đúng lại từng câu trong chế độ ôn này sẽ tự động gạch bỏ câu đó khỏi Sổ tay lỗi sai.'
                    : 'Mỗi khi làm sai câu nào ở 4 chuyên đề hoặc đề thi thử, hệ thống sẽ tự gom lại tại đây để bạn ôn đúng trọng tâm.'}
                </p>
              </div>
              <span className="font-mono-tabular inline-flex h-10 min-w-[40px] shrink-0 items-center justify-center rounded-xl border border-[#D4AF37] bg-[#0F294A] px-2 text-sm font-bold text-[#D4AF37]">
                {wrongCount}
              </span>
            </div>

            {wrongCount > 0 && (
              <div className="mt-3">
                {isWrongReviewActive ? (
                  <button
                    type="button"
                    onClick={onExitWrongReview}
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#D4AF37] px-4 py-2 text-xs font-bold text-[#0F294A] hover:bg-[#E5C158] cursor-pointer"
                  >
                    <span>Đang mở Ôn lại lỗi sai · Quay về 4 chuyên đề</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onStartWrongReview}
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 py-2 text-xs font-bold text-white hover:bg-[#0A1D36] cursor-pointer"
                  >
                    <NotebookPen className="h-4 w-4 text-[#D4AF37]" />
                    <span>Ôn lại {wrongCount} câu từng làm sai</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* 1-Tap Action Card ("Hôm nay nên học gì?") */}
          <div className="rounded-xl border border-[#0F766E]/45 bg-[#F0FDFA] p-4 dark:bg-[#0F766E]/15">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
              Hôm nay nên học gì? · Gợi ý 1 chạm
            </p>
            <p className="mt-1 text-xs font-medium leading-relaxed text-[#0F294A] dark:text-[#FAF8F5]">
              {diagnostics.actionSummary}
            </p>
            <Link
              href={diagnostics.actionHref}
              className="mt-3 inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-[#0F766E]/55 bg-white px-4 py-2 text-xs font-bold text-[#0F766E] transition-colors hover:bg-[#FAF8F5] dark:bg-[#0F294A] dark:text-[#5EEAD4]"
            >
              <BookOpen className="h-4 w-4 shrink-0" />
              <span>{diagnostics.actionButtonLabel}</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Saved AI Tutor Feedback from Latest Mock Exam */}
      {analytics.last_ai_feedback && (
        <div className="rounded-xl border border-[#D4AF37]/65 bg-[#FAF8F5] p-4 dark:bg-[#171A21]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-xs font-bold text-[#0F294A] dark:text-[#D4AF37]">
              <Sparkles className="h-4 w-4 text-[#D4AF37]" />
              <span>Nhận xét tổng kết gần nhất từ Gia sư AI (Đề thi thử)</span>
            </p>
            {analytics.last_ai_feedback_at && (
              <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                Cập nhật lúc {formatFeedbackDate(analytics.last_ai_feedback_at)}
              </span>
            )}
          </div>
          <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-[var(--text-ink)] sm:text-sm">
            {analytics.last_ai_feedback}
          </p>
        </div>
      )}
    </section>
  );
}
