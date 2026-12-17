'use client';

import React, { useMemo, useState } from 'react';
import { RotateCcw, Shuffle, Sparkles, Volume2 } from 'lucide-react';
import { RadicalPictogramSvg } from '@/components/RadicalPictogramSvg';
import { SpeakerWaveIcon } from '@/components/SpeakerWaveIcon';
import { useBeijingTTS } from '@/hooks/useBeijingTTS';
import type { GrammarIllustrationRecord } from '@/lib/grammarIllustrations';
import {
  HSK1_RADICALS_36,
  RADICAL_GROUPS,
  type Hsk1RadicalItem,
  type RadicalGroupId,
} from '@/lib/hsk1RadicalsData';

interface RadicalFlashcardDeckProps {
  radicals?: readonly Hsk1RadicalItem[];
  isPreviewMode?: boolean;
  totalCountInFullEdition?: number;
  searchQuery?: string;
  customIllustrationsByKey?: Record<string, GrammarIllustrationRecord>;
  speak?: (
    text: string,
    options?: { tag?: string; rate?: number; voice?: 'female' | 'male' }
  ) => void;
  ttsPlaying?: boolean;
  ttsLoading?: boolean;
  activeTag?: string | null;
  beginnerMode?: boolean;
  onRequestUnlock?: () => void;
}

function normalizeText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

const GROUP_LABEL_BY_ID: Record<RadicalGroupId, string> = {
  'chuong-1': 'Chương 1 · Con người & Gia đình',
  'chuong-2': 'Chương 2 · Lời nói & Cơ thể',
  'chuong-3': 'Chương 3 · Thiên nhiên & Ẩm thực',
  'chuong-4': 'Chương 4 · Nhà cửa & Di chuyển',
};

function renderRadicalGlyph(radical: string): React.ReactNode {
  if (!radical.includes('/')) {
    return (
      <span className="font-hanzi text-5xl font-bold leading-none text-[#FAF8F5]">
        {radical}
      </span>
    );
  }
  const [primary, variant] = radical.split('/').map((part) => part.trim());
  return (
    <div className="flex flex-col items-center justify-center leading-none">
      <span className="font-hanzi text-4xl font-bold leading-none text-[#FAF8F5]">
        {primary}
      </span>
      <span className="font-hanzi mt-1 text-sm font-semibold leading-none text-[#D4AF37]">
        / {variant}
      </span>
    </div>
  );
}

export function RadicalFlashcardDeck({
  radicals = HSK1_RADICALS_36,
  isPreviewMode = false,
  totalCountInFullEdition = HSK1_RADICALS_36.length,
  searchQuery = '',
  customIllustrationsByKey,
  speak: externalSpeak,
  ttsPlaying: externalPlaying,
  ttsLoading: externalLoading,
  activeTag: externalActiveTag,
  beginnerMode = false,
  onRequestUnlock,
}: RadicalFlashcardDeckProps) {
  const internalTts = useBeijingTTS();

  const speak = externalSpeak ?? internalTts.speak;
  const ttsPlaying = externalPlaying ?? internalTts.isPlaying;
  const ttsLoading = externalLoading ?? internalTts.isLoading;
  const activeTag = externalActiveTag ?? internalTts.activeTag;

  const [activeGroup, setActiveGroup] = useState<RadicalGroupId | 'all'>('all');
  const [shuffledIds, setShuffledIds] = useState<string[] | null>(null);
  const [flippedCards, setFlippedCards] = useState<Record<string, boolean>>({});
  const [selectedExampleIdx, setSelectedExampleIdx] = useState<Record<string, number>>({});

  const normalizedSearch = useMemo(() => normalizeText(searchQuery), [searchQuery]);

  const orderedRadicals = useMemo(() => {
    if (!shuffledIds) return radicals;
    const byId = new Map(radicals.map((item) => [item.id, item]));
    const next: Hsk1RadicalItem[] = [];
    for (const id of shuffledIds) {
      const found = byId.get(id);
      if (found) next.push(found);
    }
    for (const item of radicals) {
      if (!shuffledIds.includes(item.id)) next.push(item);
    }
    return next;
  }, [radicals, shuffledIds]);

  const groupCounts = useMemo(() => {
    const counts: Record<RadicalGroupId, number> = {
      'chuong-1': 0,
      'chuong-2': 0,
      'chuong-3': 0,
      'chuong-4': 0,
    };
    for (const item of radicals) {
      counts[item.groupId] += 1;
    }
    return counts;
  }, [radicals]);

  const visibleRadicals = useMemo(() => {
    return orderedRadicals.filter((item) => {
      if (activeGroup !== 'all' && item.groupId !== activeGroup) return false;
      if (!normalizedSearch) return true;
      const haystack = normalizeText(
        `${item.radical} ${item.nameHanViet} ${item.pinyin} ${item.symbolicMeaning} ${item.visualMnemonic} ${item.examples
          .map((ex) => `${ex.hanzi} ${ex.pinyin} ${ex.meaning}`)
          .join(' ')}`
      );
      return haystack.includes(normalizedSearch);
    });
  }, [orderedRadicals, activeGroup, normalizedSearch]);

  const handleToggleFlip = (id: string) => {
    setFlippedCards((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const handleShuffle = () => {
    const ids = radicals.map((r) => r.id);
    for (let i = ids.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = ids[i];
      ids[i] = ids[j];
      ids[j] = tmp;
    }
    setShuffledIds(ids);
    setFlippedCards({});
  };

  const handleResetOrder = () => {
    setShuffledIds(null);
    setFlippedCards({});
  };

  const handleResetAllFlips = () => {
    setFlippedCards({});
  };

  const anyFlipped = useMemo(
    () => Object.values(flippedCards).some(Boolean),
    [flippedCards]
  );

  return (
    <div className="space-y-4">
      {/* Preview Banner */}
      {isPreviewMode && (
        <div className="flex flex-col gap-3 rounded-xl border border-[#D4AF37]/65 bg-[#FAF8F5] p-3.5 dark:bg-[#171A21] sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <p className="text-xs font-bold text-[#0F294A] dark:text-[#D4AF37]">
              Học thử miễn phí {radicals.length} / {totalCountInFullEdition} Bộ thủ cốt lõi HSK 1 (3.0)
            </p>
            <p className="text-xs leading-relaxed text-[var(--text-muted)]">
              Chạm vào từng thẻ để lật xem âm Hán-Việt, mẹo hình ảnh và bấm trực tiếp từ vựng ví dụ để nghe phát âm Bắc Kinh.
            </p>
          </div>
          {onRequestUnlock && (
            <button
              type="button"
              onClick={onRequestUnlock}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#0A1D36] whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>Mở khóa trọn {totalCountInFullEdition} bộ thủ</span>
            </button>
          )}
        </div>
      )}

      {/* Chapter Filter Chips + Shuffle Bar */}
      <div className="no-print flex flex-col gap-2.5 rounded-xl border border-[#D4AF37]/45 bg-[#FAF8F5] p-3.5 dark:bg-[#171A21] lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveGroup('all')}
            className={`min-h-[36px] rounded-lg border px-3 py-1 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
              activeGroup === 'all'
                ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-ink)] hover:border-[#D4AF37]'
            }`}
          >
            Tất cả ({radicals.length})
          </button>

          {RADICAL_GROUPS.map((grp) => {
            const count = groupCounts[grp.id];
            if (isPreviewMode && count === 0) return null;
            const active = activeGroup === grp.id;
            return (
              <button
                key={grp.id}
                type="button"
                onClick={() => setActiveGroup(grp.id)}
                className={`min-h-[36px] rounded-lg border px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0F294A]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:border-[#D4AF37] hover:text-[var(--text-ink)]'
                }`}
              >
                {grp.label} ({count})
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleShuffle}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-[var(--bg-surface)] px-3 py-1 text-xs font-bold text-[#0F294A] transition-colors hover:bg-[var(--bg-subtle)] dark:text-[#FAF8F5] whitespace-nowrap cursor-pointer"
          >
            <Shuffle className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span>Xáo trộn thẻ</span>
          </button>

          {shuffledIds && (
            <button
              type="button"
              onClick={handleResetOrder}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-semibold text-[var(--text-muted)] hover:border-[#D4AF37] hover:text-[#0F294A] whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Thứ tự gốc</span>
            </button>
          )}

          {anyFlipped && (
            <button
              type="button"
              onClick={handleResetAllFlips}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-semibold text-[#B45309] hover:border-[#D4AF37] dark:text-[#D4AF37] whitespace-nowrap cursor-pointer"
            >
              <span>Úp lại tất cả</span>
            </button>
          )}
        </div>
      </div>

      {/* Cards Grid */}
      {visibleRadicals.length === 0 ? (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-8 text-center">
          <p className="text-sm font-semibold text-[var(--text-muted)]">
            Không tìm thấy bộ thủ nào khớp với bộ lọc hiện tại.
          </p>
          <button
            type="button"
            onClick={() => setActiveGroup('all')}
            className="mt-3 inline-flex min-h-[40px] items-center rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 py-2 text-xs font-bold text-white cursor-pointer"
          >
            Xem lại tất cả bộ thủ
          </button>
        </div>
      ) : (
        <div
          className={`grid grid-cols-1 gap-4 ${
            isPreviewMode ? 'md:grid-cols-2' : 'md:grid-cols-2 xl:grid-cols-3'
          }`}
        >
          {visibleRadicals.map((item) => {
            const isFlipped = Boolean(flippedCards[item.id]);
            const activeExIdx = selectedExampleIdx[item.id] ?? 0;
            const activeExample = item.examples[activeExIdx] ?? item.examples[0];
            const audioTag = `rad-main-${item.id}`;
            const customIllustration = customIllustrationsByKey?.[item.id];
            const hasActiveCustomImage = Boolean(
              customIllustration && customIllustration.is_active && customIllustration.image_url
            );

            return (
              <div key={item.id} className="perspective-1000 w-full">
                <div
                  role="button"
                  tabIndex={0}
                  aria-pressed={isFlipped}
                  aria-label={`Thẻ bộ thủ ${item.radical} (${item.nameHanViet}). Nhấn để lật xem mặt sau.`}
                  onClick={() => handleToggleFlip(item.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleToggleFlip(item.id);
                    }
                  }}
                  className={`preserve-3d relative h-[415px] w-full cursor-pointer transition-transform duration-500 ${
                    isFlipped ? 'rotate-y-180' : ''
                  }`}
                >
                  {/* ======================================================= */}
                  {/* FRONT SIDE: SVG/CUSTOM IMAGE + HANZI + PINYIN + TTS     */}
                  {/* ======================================================= */}
                  <article className="backface-hidden absolute inset-0 flex h-full w-full flex-col justify-between rounded-2xl border border-[#D4AF37]/65 bg-[var(--bg-surface)] p-4 shadow-2xs transition-colors hover:border-[#D4AF37]">
                    {/* Card Top Metadata */}
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono-tabular font-bold text-[#B45309] dark:text-[#D4AF37]">
                        #{String(item.order).padStart(2, '0')}
                      </span>
                      <span className="truncate text-[11px] font-semibold text-[var(--text-muted)]">
                        {GROUP_LABEL_BY_ID[item.groupId]}
                      </span>
                    </div>

                    {/* Visual Vector Pictogram or Custom Admin Image Box */}
                    <div className="flex flex-col items-center gap-2 rounded-xl border border-[#D4AF37]/35 bg-[#FAF8F5] px-3 py-3 dark:bg-[#171A21]">
                      <div className="flex items-center gap-4">
                        <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-xl border border-[#D4AF37]/45 bg-white p-1.5 shadow-2xs dark:bg-[#FAF8F5]">
                          {hasActiveCustomImage ? (
                            <img
                              src={customIllustration!.image_url}
                              alt={`Ảnh minh họa bộ ${item.nameHanViet}`}
                              loading="lazy"
                              className="h-full w-full rounded-lg object-contain"
                            />
                          ) : (
                            <RadicalPictogramSvg
                              radicalId={item.id}
                              radicalChar={item.radical}
                              className="h-full w-full"
                            />
                          )}
                        </div>

                        <span aria-hidden="true" className="text-lg font-bold text-[#D4AF37]">
                          →
                        </span>

                        <div className="flex h-20 w-20 items-center justify-center rounded-xl border border-[#0F294A]/20 bg-[#0F294A] px-1 text-center shadow-2xs">
                          {renderRadicalGlyph(item.radical)}
                        </div>
                      </div>

                      <p className="text-center text-[11px] font-medium leading-snug text-[#0F294A]/85 dark:text-[#FAF8F5]/85">
                        {item.pictogramCaption}
                      </p>
                    </div>

                    {/* Large Radical Pinyin & Audio Button */}
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5">
                      <div className="min-w-0">
                        <p className="font-mono-tabular text-base font-bold text-[#B45309] dark:text-[#D4AF37]">
                          {item.pinyin}
                        </p>
                        <p className="truncate text-xs font-semibold text-[#0F294A] dark:text-[#FAF8F5]">
                          Bộ {item.nameHanViet}
                        </p>
                      </div>

                      <button
                        type="button"
                        aria-label={`Nghe phát âm bộ ${item.nameHanViet}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          speak(item.audioText, { tag: audioTag, rate: 0.9 });
                        }}
                        className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#0A1D36] cursor-pointer"
                      >
                        <SpeakerWaveIcon
                          active={ttsPlaying && activeTag === audioTag}
                          loading={ttsLoading && activeTag === audioTag}
                          className="h-3.5 w-3.5 text-[#D4AF37]"
                        />
                        <span>Nghe bộ</span>
                      </button>
                    </div>

                    {/* Flip Hint Footer */}
                    <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--text-muted)]">
                      <span>Chạm thẻ để lật xem Hán-Việt &amp; từ ghép</span>
                      <span className="text-[#B45309] dark:text-[#D4AF37]">Mặt trước ↻</span>
                    </div>
                  </article>

                  {/* ======================================================= */}
                  {/* BACK SIDE: HAN-VIET + MNEMONIC + INTERACTIVE EXAMPLES   */}
                  {/* ======================================================= */}
                  <article className="backface-hidden rotate-y-180 absolute inset-0 flex h-full w-full flex-col justify-between overflow-y-auto rounded-2xl border-2 border-[#D4AF37] bg-[#FAF8F5] p-4 shadow-sm dark:bg-[#171A21]">
                    <div className="space-y-2.5">
                      {/* Header */}
                      <div className="flex items-center justify-between gap-2 border-b border-[#D4AF37]/35 pb-2">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span className="font-hanzi text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                            {item.radical}
                          </span>
                          <span className="text-sm font-bold text-[#B45309] dark:text-[#D4AF37]">
                            {item.nameHanViet}
                          </span>
                          <span className="text-xs font-medium text-[var(--text-muted)]">
                            ({item.pinyin})
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleFlip(item.id);
                          }}
                          className="shrink-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-muted)] hover:border-[#D4AF37] hover:text-[#0F294A] cursor-pointer"
                        >
                          Lật lại ↺
                        </button>
                      </div>

                      {/* Symbolic Meaning + Visual Mnemonic */}
                      <div className="space-y-1.5 text-xs leading-relaxed">
                        <p className="text-[#0F294A] dark:text-[#FAF8F5]">
                          <strong className="text-[#0F766E] dark:text-[#5EEAD4]">
                            Ý nghĩa biểu tượng:
                          </strong>{' '}
                          {item.symbolicMeaning}
                        </p>
                        <p className="rounded-lg border border-[#D4AF37]/40 bg-[var(--bg-surface)] px-2.5 py-2 text-[var(--text-ink)]">
                          <strong className="text-[#B45309] dark:text-[#D4AF37]">
                            Mẹo nhớ hình ảnh:
                          </strong>{' '}
                          {item.visualMnemonic}
                        </p>
                      </div>

                      {/* 3-4 Interactive HSK 1 (3.0) Examples */}
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-bold text-[var(--text-muted)]">
                          Từ HSK 1 (3.0) chứa bộ này (chạm từ để nghe &amp; xem nghĩa):
                        </p>
                        <div
                          className={`grid gap-1.5 ${
                            item.examples.length <= 3 ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'
                          }`}
                        >
                          {item.examples.map((ex, exIdx) => {
                            const selected = exIdx === activeExIdx;
                            const exTag = `rad-ex-${item.id}-${exIdx}`;
                            const isPlayingThis = ttsPlaying && activeTag === exTag;
                            const sizeClass =
                              ex.hanzi.length >= 3
                                ? 'text-sm'
                                : ex.hanzi.length === 2
                                  ? 'text-base'
                                  : 'text-xl';

                            return (
                              <button
                                key={`${item.id}-${ex.hanzi}-${exIdx}`}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedExampleIdx((prev) => ({
                                    ...prev,
                                    [item.id]: exIdx,
                                  }));
                                  speak(ex.hanzi, { tag: exTag, rate: 0.9 });
                                }}
                                className={`flex min-h-[46px] flex-col items-center justify-center rounded-xl border px-1.5 py-1 transition-colors cursor-pointer ${
                                  selected
                                    ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                                    : 'border-[#D4AF37]/45 bg-[var(--bg-surface)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5]'
                                }`}
                              >
                                <div className="flex flex-col items-center">
                                  {beginnerMode && (
                                    <span className="text-[11px] font-bold leading-tight text-[#D4AF37]">
                                      {ex.pinyin}
                                    </span>
                                  )}
                                  <span
                                    className={`font-hanzi font-bold leading-tight ${
                                      beginnerMode ? 'text-xs opacity-90' : sizeClass
                                    }`}
                                  >
                                    {ex.hanzi}
                                  </span>
                                </div>
                                {isPlayingThis && (
                                  <Volume2 className="mt-0.5 h-3 w-3 text-[#D4AF37]" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Active Example Reveal Strip */}
                    {activeExample && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-[#0F766E]/35 bg-[#F0FDFA] px-3 py-2 dark:bg-[#0F766E]/20"
                      >
                        <div className="min-w-0">
                          {beginnerMode ? (
                            <div className="flex flex-wrap items-baseline gap-2">
                              <span className="text-lg font-bold text-[#B45309] dark:text-[#D4AF37]">
                                {activeExample.pinyin}
                              </span>
                              <span className="font-hanzi text-xs font-semibold text-[#0F294A] dark:text-[#FAF8F5]">
                                {activeExample.hanzi}
                              </span>
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-baseline gap-2">
                              <span className="font-hanzi text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                                {activeExample.hanzi}
                              </span>
                              <span className="text-xs font-bold text-[#B45309] dark:text-[#D4AF37]">
                                {activeExample.pinyin}
                              </span>
                            </div>
                          )}
                          <p className="truncate text-xs font-medium text-[#0F766E] dark:text-[#5EEAD4]">
                            {activeExample.meaning}
                          </p>
                        </div>

                        <button
                          type="button"
                          aria-label={`Nghe lại từ ${activeExample.hanzi}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            speak(activeExample.hanzi, {
                              tag: `rad-ex-${item.id}-${activeExIdx}`,
                              rate: 0.85,
                            });
                          }}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#D4AF37] bg-[#0F294A] text-[#D4AF37] hover:bg-[#0A1D36] cursor-pointer"
                        >
                          <SpeakerWaveIcon
                            active={
                              ttsPlaying &&
                              activeTag === `rad-ex-${item.id}-${activeExIdx}`
                            }
                            loading={
                              ttsLoading &&
                              activeTag === `rad-ex-${item.id}-${activeExIdx}`
                            }
                            className="h-3.5 w-3.5"
                          />
                        </button>
                      </div>
                    )}
                  </article>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
