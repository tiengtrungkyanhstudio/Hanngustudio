'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import {
  AlertTriangle,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  KeyRound,
  Layers,
  Lock,
  RotateCcw,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { GrammarIllustrationFrame } from '@/components/GrammarIllustrationFrame';
import { RadicalFlashcardDeck } from '@/components/RadicalFlashcardDeck';
import { SpeakerWaveIcon } from '@/components/SpeakerWaveIcon';
import { VipContextIcon } from '@/components/VipContextIcon';
import { useBeijingTTS } from '@/hooks/useBeijingTTS';
import type { GrammarIllustrationRecord } from '@/lib/grammarIllustrations';
import {
  HSK1_PREVIEW_PAGES,
  HSK1_PREVIEW_QUESTIONS,
} from '@/lib/hsk1PremiumData';
import { HSK1_RADICALS_36 } from '@/lib/hsk1RadicalsData';
import { formatVndCurrency, type DigitalProductRecord } from '@/lib/digitalProducts';
import { VIP_CONTEXT_CATALOG } from '@/lib/vipContexts';

interface Hsk1PreviewModalProps {
  open: boolean;
  onClose: () => void;
  product: DigitalProductRecord;
  isOwned: boolean;
  onRequestPurchase: () => void;
  onRequestRedeemCode?: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export function Hsk1PreviewModal({
  open,
  onClose,
  product,
  isOwned,
  onRequestPurchase,
  onRequestRedeemCode,
}: Hsk1PreviewModalProps) {
  const {
    isLoading: ttsLoading,
    isPlaying: ttsPlaying,
    activeTag,
    speak,
    stop: stopTTS,
  } = useBeijingTTS();

  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<'pdf' | 'radicals' | 'contexts' | 'quiz'>('pdf');
  const [pageIdx, setPageIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [illustrationsByKey, setIllustrationsByKey] = useState<
    Record<string, GrammarIllustrationRecord>
  >({});

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch('/api/grammar-illustrations')
      .then((res) => res.json())
      .then((payload: { ok?: boolean; items?: GrammarIllustrationRecord[] }) => {
        if (cancelled || !payload.ok || !Array.isArray(payload.items)) return;
        const map: Record<string, GrammarIllustrationRecord> = {};
        for (const item of payload.items) {
          map[item.grammar_key] = item;
        }
        setIllustrationsByKey(map);
      })
      .catch(() => null);
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopTTS();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose, stopTTS]);

  if (!open || !mounted) return null;

  const currentPage = HSK1_PREVIEW_PAGES[pageIdx] ?? HSK1_PREVIEW_PAGES[0];
  const answeredCount = HSK1_PREVIEW_QUESTIONS.filter((q) => Boolean(answers[q.id])).length;
  const correctCount = HSK1_PREVIEW_QUESTIONS.filter(
    (q) => answers[q.id] === q.correctAnswer
  ).length;

  const handleClose = () => {
    stopTTS();
    onClose();
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="hsk1-preview-title"
      className="fixed inset-0 z-[10000] flex items-start justify-center overflow-y-auto bg-black/60 p-3 backdrop-blur-xs sm:items-center sm:p-5"
      onClick={handleClose}
    >
      <div
        className="my-auto flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#D4AF37]/65 bg-[var(--bg-surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[#0F294A] px-5 py-4 text-white">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#D4AF37]">
              Trải nghiệm miễn phí trước khi mở khóa
            </p>
            <h2
              id="hsk1-preview-title"
              className="font-display mt-0.5 truncate text-base font-bold text-[#FAF8F5] sm:text-lg"
            >
              {product.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Đóng cửa sổ xem thử"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4AF37]/45 bg-white/10 text-[#FAF8F5] transition-colors hover:bg-white/20 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[#FAF8F5] px-5 py-3 dark:bg-[#171A21]">
          <div
            role="tablist"
            aria-label="Chế độ xem thử"
            className="inline-flex flex-wrap gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'pdf'}
              onClick={() => setActiveTab('pdf')}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'pdf'
                  ? 'bg-[#0F294A] text-white'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>Tab 1 · Đọc thử 3 trang Cẩm nang</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'radicals'}
              onClick={() => setActiveTab('radicals')}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'radicals'
                  ? 'bg-[#0F294A] text-white'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
              }`}
            >
              <Layers className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>Tab 2 · Học thử 10 Bộ thủ Minh họa</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'contexts'}
              onClick={() => setActiveTab('contexts')}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'contexts'
                  ? 'bg-[#0F294A] text-white'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>Tab 3 · Thực chiến 8 Ngành nghề</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'quiz'}
              onClick={() => setActiveTab('quiz')}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'quiz'
                  ? 'bg-[#0F294A] text-white'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>Tab 4 · Làm thử {HSK1_PREVIEW_QUESTIONS.length} câu thực chiến đầu</span>
            </button>
          </div>

          {activeTab === 'pdf' && (
            <div className="flex items-center gap-1.5">
              {HSK1_PREVIEW_PAGES.map((p, idx) => (
                <button
                  key={p.pageNumber}
                  type="button"
                  onClick={() => setPageIdx(idx)}
                  className={`min-h-[34px] min-w-[34px] rounded-lg border px-2.5 text-xs font-bold font-mono-tabular transition-colors cursor-pointer ${
                    pageIdx === idx
                      ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0F294A]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:border-[#D4AF37]'
                  }`}
                >
                  {p.pageNumber}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {activeTab === 'pdf' ? (
            <div className="space-y-5">
              <div className="rounded-2xl border border-[#D4AF37]/50 bg-[#FAF8F5] p-5 dark:bg-[#14171F] sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D4AF37]/25 pb-3">
                  <span className="text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
                    {currentPage.chapterLabel}
                  </span>
                  <span className="text-xs text-[var(--text-muted)]">
                    Trích đoạn Cẩm Nang Tương Tác · Hán Ngữ Studio
                  </span>
                </div>

                <h3 className="font-display mt-4 text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                  {currentPage.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                  {currentPage.intro}
                </p>

                {currentPage.grammarBlocks && (
                  <div className="mt-5 space-y-3.5">
                    {currentPage.grammarBlocks.map((block) => (
                      <div
                        key={block.title}
                        className="space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4"
                      >
                        {block.grammarKey && (
                          <GrammarIllustrationFrame
                            grammarKey={block.grammarKey}
                            customIllustration={illustrationsByKey[block.grammarKey]}
                            compact
                          />
                        )}
                        <div>
                          <p className="text-xs font-bold text-[#0F294A] dark:text-[#D4AF37]">
                            {block.title}
                          </p>
                          <p className="mt-1 font-mono text-xs font-semibold text-[#B45309] dark:text-[#FCD34D]">
                            {block.pattern}
                          </p>
                          <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
                            {block.rule}
                          </p>
                        </div>
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#FAF8F5] px-3.5 py-2.5 dark:bg-[#20242D]">
                          <div>
                            <p className="font-hanzi text-base font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                              {block.exampleHanzi}
                            </p>
                            <p className="text-xs font-medium text-[#B45309] dark:text-[#D4AF37]">
                              {block.examplePinyin} · {block.exampleMeaning}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                speak(block.exampleHanzi, {
                                  tag: `prev-block-1x-${block.title}`,
                                  rate: 1.0,
                                })
                              }
                              aria-label={`Nghe mẫu ${block.title} tốc độ 1.0x`}
                              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D4AF37]/70 bg-[#0F294A] px-3 py-1 text-xs font-semibold text-white hover:bg-[#0A1D36] cursor-pointer"
                            >
                              <SpeakerWaveIcon
                                active={ttsPlaying && activeTag === `prev-block-1x-${block.title}`}
                                loading={ttsLoading && activeTag === `prev-block-1x-${block.title}`}
                                className="h-3.5 w-3.5 text-[#D4AF37]"
                              />
                              <span>1.0x</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                speak(block.exampleHanzi, {
                                  tag: `prev-block-075-${block.title}`,
                                  rate: 0.75,
                                })
                              }
                              aria-label={`Nghe mẫu ${block.title} tốc độ 0.75x`}
                              className="inline-flex min-h-[36px] items-center rounded-lg border border-[#D4AF37]/70 bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-bold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer"
                            >
                              <span>0.75x</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {currentPage.vocabRows && (
                  <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {currentPage.vocabRows.map((row, idx) => (
                      <div
                        key={row.hanzi}
                        className="flex flex-col justify-between gap-2.5 rounded-xl border border-[#D4AF37]/45 bg-[var(--bg-surface)] p-3.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-baseline gap-2">
                              <span className="font-mono-tabular text-[11px] font-bold text-[#B45309] dark:text-[#D4AF37]">
                                #{String(row.order ?? idx + 1).padStart(3, '0')}
                              </span>
                              <span className="font-hanzi text-2xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                                {row.hanzi}
                              </span>
                              <span className="text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
                                {row.pinyin}
                              </span>
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-[var(--text-ink)]">
                              <span className="font-hanzi font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                                {row.hanzi}
                              </span>{' '}
                              |{' '}
                              <span className="font-semibold text-[#B45309] dark:text-[#D4AF37]">
                                {row.pinyin}
                              </span>{' '}
                              |{' '}
                              <span className="font-semibold text-[var(--text-muted)]">
                                {row.hanViet}
                              </span>{' '}
                              |{' '}
                              <span className="font-bold text-[#0F766E] dark:text-[#5EEAD4]">
                                {row.meaning}
                              </span>
                            </p>
                          </div>

                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                speak(row.hanzi, {
                                  tag: `prev-vocab-1x-${row.hanzi}`,
                                  rate: 1.0,
                                })
                              }
                              aria-label={`Nghe từ ${row.hanzi} tốc độ 1.0x`}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#D4AF37]/60 bg-[#0F294A] px-2 text-[11px] font-bold text-white hover:bg-[#0A1D36] cursor-pointer"
                            >
                              <SpeakerWaveIcon
                                active={ttsPlaying && activeTag === `prev-vocab-1x-${row.hanzi}`}
                                loading={ttsLoading && activeTag === `prev-vocab-1x-${row.hanzi}`}
                                className="h-3.5 w-3.5 text-[#D4AF37]"
                              />
                              <span>1x</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                speak(row.hanzi, {
                                  tag: `prev-vocab-075-${row.hanzi}`,
                                  rate: 0.75,
                                })
                              }
                              aria-label={`Nghe từ ${row.hanzi} tốc độ 0.75x`}
                              className="inline-flex h-8 items-center rounded-lg border border-[#D4AF37]/60 bg-[var(--bg-canvas)] px-2 text-[11px] font-bold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer"
                            >
                              <span>0.75x</span>
                            </button>
                          </div>
                        </div>

                        <div className="flex items-start justify-between gap-2 rounded-lg bg-[#FAF8F5] px-3 py-2 text-xs dark:bg-[#20242D]">
                          <div className="min-w-0">
                            <p className="font-hanzi font-semibold text-[#0F294A] dark:text-[#FAF8F5]">
                              {row.example}
                            </p>
                            {row.examplePinyin && (
                              <p className="mt-0.5 font-medium text-[#B45309] dark:text-[#D4AF37]">
                                {row.examplePinyin}
                              </p>
                            )}
                            <p className="mt-0.5 text-[var(--text-muted)]">{row.exampleMeaning}</p>
                          </div>

                          <div className="flex shrink-0 flex-col gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                speak(row.example, {
                                  tag: `prev-ex-1x-${row.hanzi}`,
                                  rate: 1.0,
                                })
                              }
                              aria-label={`Nghe câu ví dụ của ${row.hanzi} tốc độ 1.0x`}
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-[#D4AF37]/60 bg-[var(--bg-surface)] px-2 text-[10px] font-bold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer"
                            >
                              <SpeakerWaveIcon
                                active={ttsPlaying && activeTag === `prev-ex-1x-${row.hanzi}`}
                                loading={ttsLoading && activeTag === `prev-ex-1x-${row.hanzi}`}
                                className="h-3 w-3 text-[#D4AF37]"
                              />
                              <span>Câu 1x</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                speak(row.example, {
                                  tag: `prev-ex-075-${row.hanzi}`,
                                  rate: 0.75,
                                })
                              }
                              aria-label={`Nghe câu ví dụ của ${row.hanzi} tốc độ 0.75x`}
                              className="inline-flex h-7 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 text-[10px] font-semibold text-[var(--text-muted)] hover:border-[#D4AF37] cursor-pointer"
                            >
                              <span>0.75x</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {currentPage.checklist && (
                  <div className="mt-5 rounded-xl border border-[#D4AF37]/40 bg-[var(--bg-surface)] p-4">
                    <p className="text-xs font-bold text-[#0F294A] dark:text-[#D4AF37]">
                      Checklist 3 bước tránh mất điểm trong phòng thi HSK 1 (3.0):
                    </p>
                    <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-[var(--text-ink)] sm:text-sm">
                      {currentPage.checklist.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E] dark:text-[#2DD4BF]" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Page Pagination */}
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={pageIdx === 0}
                  onClick={() => setPageIdx((p) => Math.max(0, p - 1))}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-semibold text-[var(--text-ink)] hover:border-[#D4AF37] disabled:opacity-45 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Trang trước</span>
                </button>

                <span className="font-mono-tabular text-xs font-semibold text-[var(--text-muted)]">
                  Trang {pageIdx + 1} / {HSK1_PREVIEW_PAGES.length}
                </span>

                <button
                  type="button"
                  disabled={pageIdx >= HSK1_PREVIEW_PAGES.length - 1}
                  onClick={() =>
                    setPageIdx((p) => Math.min(HSK1_PREVIEW_PAGES.length - 1, p + 1))
                  }
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A1D36] disabled:opacity-45 cursor-pointer"
                >
                  <span>Trang tiếp</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : activeTab === 'radicals' ? (
            <RadicalFlashcardDeck
              radicals={HSK1_RADICALS_36.slice(0, 10)}
              isPreviewMode
              totalCountInFullEdition={HSK1_RADICALS_36.length}
              customIllustrationsByKey={illustrationsByKey}
              speak={speak}
              ttsPlaying={ttsPlaying}
              ttsLoading={ttsLoading}
              activeTag={activeTag}
              onRequestUnlock={
                !isOwned
                  ? () => {
                      handleClose();
                      onRequestPurchase();
                    }
                  : undefined
              }
            />
          ) : activeTab === 'contexts' ? (
            <div className="space-y-5">
              <div className="rounded-2xl border border-[#D4AF37]/60 bg-[#FAF8F5] p-4 dark:bg-[#171A21] sm:p-5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
                  Đặc quyền Lộ trình Cá nhân hóa 2 Bước cho VIP
                </p>
                <h3 className="font-display mt-1 text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                  Nghe thử 2 câu thực chiến mỗi ngành (8 Ngành nghề trọng điểm)
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
                  Học viên Miễn phí được nghe thử 2 câu giao tiếp chuẩn Bắc Kinh ở mỗi ngành bên dưới.
                  Nâng cấp VIP để mở khóa trọn bộ 12 câu cửa miệng/ngành, 6 bài tập xử lý tình huống,
                  tùy chỉnh ngành nghề riêng và Nhập vai Đối đáp AI.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {VIP_CONTEXT_CATALOG.map((ctx) => (
                  <article
                    key={ctx.key}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/70 bg-[#0F294A] text-[#D4AF37]">
                            <VipContextIcon name={ctx.iconName} className="h-4 w-4" />
                          </span>
                          <div>
                            <h4 className="text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                              {ctx.title}
                            </h4>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              Nghe thử 2/12 câu mẫu miễn phí
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        {ctx.previewPhrases.map((phrase, idx) => {
                          const tag1x = `prev-ctx-${ctx.key}-${idx}-1x`;
                          const tag075 = `prev-ctx-${ctx.key}-${idx}-075`;
                          return (
                            <div
                              key={phrase.hanzi}
                              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3"
                            >
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                                  {phrase.situation}
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => speak(phrase.hanzi, { tag: tag1x, rate: 1.0 })}
                                    className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-[#D4AF37]/70 bg-[#0F294A] px-2 py-0.5 text-[11px] font-bold text-white cursor-pointer"
                                  >
                                    <SpeakerWaveIcon
                                      active={ttsPlaying && activeTag === tag1x}
                                      loading={ttsLoading && activeTag === tag1x}
                                      className="h-3 w-3 text-[#D4AF37]"
                                    />
                                    <span>1.0x</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => speak(phrase.hanzi, { tag: tag075, rate: 0.75 })}
                                    className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-[#D4AF37]/60 bg-[var(--bg-canvas)] px-2 py-0.5 text-[11px] font-bold text-[#0F294A] dark:text-[#FAF8F5] cursor-pointer"
                                  >
                                    <span>0.75x</span>
                                  </button>
                                </div>
                              </div>
                              <p className="mt-1.5 text-sm font-semibold text-[#B45309] dark:text-[#D4AF37]">
                                {phrase.pinyin}
                              </p>
                              <p className="font-hanzi text-base font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                                {phrase.hanzi}
                              </p>
                              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                                {phrase.meaning}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {!isOwned && (
                      <div className="flex items-center justify-between gap-2 rounded-lg border border-[#D4AF37]/50 bg-[#FAF8F5] px-3 py-2 text-[11px] dark:bg-[#171A21]">
                        <span className="flex items-center gap-1.5 font-semibold text-[#92400E] dark:text-[#D4AF37]">
                          <Lock className="h-3.5 w-3.5 shrink-0 text-[#D4AF37]" />
                          <span>Còn 10 câu + 6 bài tập &amp; Nhập vai AI</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            handleClose();
                            onRequestPurchase();
                          }}
                          className="shrink-0 font-bold text-[#0F294A] underline hover:text-[#B45309] dark:text-[#D4AF37] cursor-pointer"
                        >
                          Mở khóa VIP
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {submitted && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D4AF37]/60 bg-[#FAF8F5] p-4 dark:bg-[#171A21]">
                  <div className="flex items-center gap-3">
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#D4AF37] bg-[#0F294A] font-mono-tabular text-base font-bold text-[#D4AF37]">
                      {correctCount}/{HSK1_PREVIEW_QUESTIONS.length}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                        Kết quả làm thử: Đúng {correctCount}/{HSK1_PREVIEW_QUESTIONS.length} câu
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        Xem giải thích chi tiết từng câu bên dưới hoặc mở khóa trọn bộ Ngân hàng 75 câu thực chiến (45 câu 3 chuyên đề + 2 Đề thi thử 30 câu).
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAnswers({});
                      setSubmitted(false);
                    }}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] hover:border-[#D4AF37] cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Làm lại</span>
                  </button>
                </div>
              )}

              {HSK1_PREVIEW_QUESTIONS.map((q, qIdx) => {
                const chosen = answers[q.id];
                const isCorrect = submitted && chosen === q.correctAnswer;

                return (
                  <article
                    key={q.id}
                    className="space-y-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 sm:p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#B45309] dark:text-[#D4AF37]">
                        Câu {qIdx + 1} · {q.sectionTag}
                      </span>
                      {submitted && (
                        <span
                          className={`inline-flex items-center gap-1 font-bold ${
                            isCorrect
                              ? 'text-[#0F766E] dark:text-[#2DD4BF]'
                              : 'text-[#B45309] dark:text-[#FCD34D]'
                          }`}
                        >
                          {isCorrect ? (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>Đúng</span>
                            </>
                          ) : (
                            <>
                              <AlertTriangle className="h-3.5 w-3.5" />
                              <span>Chưa đúng</span>
                            </>
                          )}
                        </span>
                      )}
                    </div>

                    <p className="text-sm font-bold leading-relaxed text-[#0F294A] dark:text-[#FAF8F5]">
                      {q.prompt}
                    </p>

                    {q.hanziHint && (
                      <p className="text-xs font-medium text-[var(--text-muted)]">{q.hanziHint}</p>
                    )}

                    {q.audioText && (
                      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#D4AF37]/45 bg-[var(--bg-surface)] p-3">
                        <Volume2 className="h-4 w-4 shrink-0 text-[#D4AF37]" />
                        <span className="text-xs font-semibold text-[var(--text-ink)]">
                          Nghe giọng Bắc Kinh:
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            speak(q.audioText!, {
                              tag: `${q.id}-male-1x`,
                              voice: 'male',
                              rate: 1.0,
                            })
                          }
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D4AF37]/70 bg-[#0F294A] px-3 py-1 text-xs font-semibold text-white cursor-pointer"
                        >
                          <SpeakerWaveIcon
                            active={ttsPlaying && activeTag === `${q.id}-male-1x`}
                            loading={ttsLoading && activeTag === `${q.id}-male-1x`}
                            className="h-3.5 w-3.5 text-[#D4AF37]"
                          />
                          <span>Nam (1x)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            speak(q.audioText!, {
                              tag: `${q.id}-female-075`,
                              voice: 'female',
                              rate: 0.75,
                            })
                          }
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D4AF37]/70 bg-[var(--bg-canvas)] px-3 py-1 text-xs font-semibold text-[#0F294A] dark:text-[#FAF8F5] cursor-pointer"
                        >
                          <SpeakerWaveIcon
                            active={ttsPlaying && activeTag === `${q.id}-female-075`}
                            loading={ttsLoading && activeTag === `${q.id}-female-075`}
                            className="h-3.5 w-3.5 text-[#D4AF37]"
                          />
                          <span>Nữ chậm (0.75x)</span>
                        </button>
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {q.options.map((opt, idx) => {
                        const selected = chosen === opt;
                        const isRightOpt = opt === q.correctAnswer;

                        let styleClass =
                          'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-ink)] hover:border-[#D4AF37]';
                        if (!submitted && selected) {
                          styleClass = 'border-[#D4AF37] bg-[#0F294A] text-white';
                        } else if (submitted && isRightOpt) {
                          styleClass =
                            'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]';
                        } else if (submitted && selected && !isRightOpt) {
                          styleClass =
                            'border-[#B45309] bg-[#FFFBEB] text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]';
                        }

                        return (
                            <button
                            key={opt}
                            type="button"
                            disabled={submitted}
                            onClick={() => {
                              const nextAnswers = {
                                ...answers,
                                [q.id]: opt,
                              };
                              setAnswers(nextAnswers);
                              const completedAll = HSK1_PREVIEW_QUESTIONS.every((item) =>
                                Boolean(nextAnswers[item.id])
                              );
                              if (completedAll) {
                                setSubmitted(true);
                              }
                            }}
                            className={`flex min-h-[44px] items-center gap-2.5 rounded-xl border px-3.5 py-2 text-left text-xs font-semibold transition-colors cursor-pointer disabled:cursor-default sm:text-sm ${styleClass}`}
                          >
                            <span className="font-mono-tabular inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-current/25 text-[11px] font-bold">
                              {OPTION_LETTERS[idx] ?? idx + 1}
                            </span>
                            <span className="font-hanzi leading-snug">{opt}</span>
                          </button>
                        );
                      })}
                    </div>

                    {submitted && (
                      <div className="rounded-xl border border-[#D4AF37]/40 bg-[var(--bg-surface)] p-3 text-xs leading-relaxed text-[var(--text-ink)]">
                        {q.correctPinyin && (
                          <p className="font-semibold text-[#B45309] dark:text-[#D4AF37]">
                            {q.correctPinyin}
                          </p>
                        )}
                        <p className="mt-1 text-[var(--text-muted)]">{q.explanation}</p>
                      </div>
                    )}
                  </article>
                );
              })}

              {!submitted ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-[var(--text-muted)]">
                    Hoàn thành đủ {HSK1_PREVIEW_QUESTIONS.length} câu để tự động tổng kết điểm số, hoặc bấm chấm điểm sớm.
                  </span>
                  <button
                    type="button"
                    disabled={answeredCount === 0}
                    onClick={() => setSubmitted(true)}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#0A1D36] disabled:opacity-50 cursor-pointer"
                  >
                    <CheckCircle2 className="h-4 w-4 text-[#D4AF37]" />
                    <span>Chấm điểm ngay ({answeredCount}/{HSK1_PREVIEW_QUESTIONS.length})</span>
                  </button>
                </div>
              ) : (
                <section
                  aria-label="Tổng kết trải nghiệm học thử HSK 1 (3.0)"
                  className="overflow-hidden rounded-2xl border-2 border-[#D4AF37] bg-[#0F294A] p-5 text-[#FAF8F5] shadow-md sm:p-6"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3.5">
                      <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl border border-[#D4AF37] bg-white/10">
                        <Award className="h-4 w-4 text-[#D4AF37]" />
                        <span className="font-mono-tabular mt-0.5 text-sm font-bold text-white">
                          {correctCount}/{HSK1_PREVIEW_QUESTIONS.length}
                        </span>
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs font-bold uppercase tracking-wider text-[#D4AF37]">
                          Tổng kết phần học thử · Điểm của bạn: {correctCount}/{HSK1_PREVIEW_QUESTIONS.length} câu đúng
                        </p>
                        <p className="text-sm leading-relaxed text-[#FAF8F5]">
                          Bạn đã hoàn thành 5 câu mở đầu trích từ Ngân hàng 75 câu thực chiến HSK 1 (3.0)! Mở khóa trọn bộ để chinh phục đầy đủ 300 từ vựng, 25 cấu trúc ngữ pháp 4 lớp, 75 câu hỏi &amp; 2 Đề thi thử có Gia sư AI chấm nhận xét.
                        </p>
                      </div>
                    </div>
                  </div>

                  {!isOwned && (
                    <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-white/15 pt-4">
                      <button
                        type="button"
                        onClick={() => {
                          handleClose();
                          onRequestPurchase();
                        }}
                        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#D4AF37] px-5 py-2 text-xs font-bold text-[#0F294A] transition-colors hover:bg-[#E5C158] cursor-pointer sm:text-sm"
                      >
                        <Sparkles className="h-4 w-4" />
                        <span>Mở khóa trọn bộ ngay</span>
                      </button>

                      {onRequestRedeemCode ? (
                        <button
                          type="button"
                          onClick={() => {
                            handleClose();
                            onRequestRedeemCode();
                          }}
                          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/75 bg-white/10 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-white/20 cursor-pointer sm:text-sm"
                        >
                          <KeyRound className="h-4 w-4 text-[#D4AF37]" />
                          <span>Nhập mã nhóm</span>
                        </button>
                      ) : (
                        <Link
                          href="/tai-lieu#khung-nhap-ma-kich-hoat"
                          onClick={handleClose}
                          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/75 bg-white/10 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-white/20 sm:text-sm"
                        >
                          <KeyRound className="h-4 w-4 text-[#D4AF37]" />
                          <span>Nhập mã nhóm</span>
                        </Link>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setAnswers({});
                          setSubmitted(false);
                        }}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/20 px-3.5 py-2 text-xs font-semibold text-[#FAF8F5]/85 hover:bg-white/10 cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Làm lại</span>
                      </button>
                    </div>
                  )}
                </section>
              )}
            </div>
          )}
        </div>

        {/* Sticky Footer CTA */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-5 py-3.5">
          <div className="text-xs text-[var(--text-muted)]">
            <span className="font-semibold text-[#0F294A] dark:text-[#FAF8F5]">
              Trọn bộ HSK 1 (Chuẩn 3.0):
            </span>{' '}
            <strong className="font-mono-tabular text-sm text-[#B45309] dark:text-[#D4AF37]">
              {formatVndCurrency(product.price_vnd)}
            </strong>{' '}
            <span className="line-through font-mono-tabular">
              {formatVndCurrency(product.original_price_vnd)}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleClose}
              className="min-h-[42px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer"
            >
              Đóng lại
            </button>

            {!isOwned && (
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  onRequestPurchase();
                }}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#0A1D36] whitespace-nowrap cursor-pointer"
              >
                <Lock className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>Mua trọn bộ &amp; Mở khóa ngay</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
