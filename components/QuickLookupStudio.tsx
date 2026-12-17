'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Grid,
  Info,
  Layers,
  LayoutList,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { SpeakerWaveIcon } from '@/components/SpeakerWaveIcon';
import { useBeijingTTS } from '@/hooks/useBeijingTTS';
import {
  QUICK_LOOKUP_ENTRIES,
  decomposeHanziRadicals,
  findHsk1VocabForRadical,
  findMatchingRadicalsForQuickLookup,
  searchQuickLookup,
  searchRadicals214,
  type QuickLookupEntry,
  type QuickLookupRadicalPart,
} from '@/lib/quickLookupIndex';
import { RADICALS_214, type KangxiRadicalEntry } from '@/lib/radicals214Data';

type LookupMode = 'words' | 'radicals214';
type RadicalViewMode = 'compact' | 'cards';

const QUICK_SUGGESTIONS = [
  '你好',
  'nihao',
  'cảm ơn',
  'xie',
  'học tiếng Trung',
  'bao nhiêu tiền',
  'nước',
  'làm việc',
] as const;

const RADICAL_QUICK_EXAMPLES = ['讠', '辶', '阝', '氵', '女', 'nu', 'thủy', 'kim'] as const;

const STROKE_COUNTS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17] as const;

export function QuickLookupStudio() {
  const { isLoading: ttsLoading, isPlaying: ttsPlaying, activeTag, speak } = useBeijingTTS();

  const [mode, setMode] = useState<LookupMode>('words');
  const [query, setQuery] = useState('');
  const [expandedRadicalEntryId, setExpandedRadicalEntryId] = useState<string | null>(null);
  const [selectedRadical, setSelectedRadical] = useState<KangxiRadicalEntry | null>(
    RADICALS_214[8] ?? null // #9 人 (Nhân) mặc định
  );
  const [radicalQuery, setRadicalQuery] = useState('');
  const [strokeFilter, setStrokeFilter] = useState<number | 'all'>('all');
  const [radicalViewMode, setRadicalViewMode] = useState<RadicalViewMode>('compact');

  const radicalDetailRef = useRef<HTMLElement | null>(null);

  // Hỗ trợ đọc tham số URL (?tab=214&rad=149 hoặc ?q=你好) sau khi mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab');
    const radParam = params.get('rad');
    const qParam = params.get('q');

    if (tabParam === '214' || tabParam === 'radicals214') {
      setMode('radicals214');
    }
    if (radParam) {
      const num = Number(radParam);
      const found = RADICALS_214.find((r) => r.number === num);
      if (found) {
        setSelectedRadical(found);
        setMode('radicals214');
      }
    }
    if (qParam) {
      setQuery(qParam);
    }
  }, []);

  const wordResults = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      return QUICK_LOOKUP_ENTRIES.slice(0, 12);
    }
    return searchQuickLookup(trimmed, 40);
  }, [query]);

  const matchingRadicalsForWordQuery = useMemo(() => {
    if (!query.trim()) return [];
    return findMatchingRadicalsForQuickLookup(query, 4);
  }, [query]);

  const filteredRadicals = useMemo(
    () => searchRadicals214(radicalQuery, strokeFilter),
    [radicalQuery, strokeFilter]
  );

  const selectedRadicalHsk1Vocab = useMemo(() => {
    if (!selectedRadical) return [];
    return findHsk1VocabForRadical(selectedRadical.number, 8);
  }, [selectedRadical]);

  const openRadicalIn214Tab = (radical: KangxiRadicalEntry) => {
    setSelectedRadical(radical);
    setStrokeFilter('all');
    setRadicalQuery('');
    setMode('radicals214');
    requestAnimationFrame(() => {
      radicalDetailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const openWordInQuickLookup = (entry: QuickLookupEntry) => {
    setQuery(entry.hanzi);
    setExpandedRadicalEntryId(entry.id);
    setMode('words');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleInspectRadicalPart = (part: QuickLookupRadicalPart) => {
    if (part.kangxiRadical) {
      setSelectedRadical(part.kangxiRadical);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
      {/* Header tinh gọn */}
      <header className="space-y-5 border-b border-[var(--border-hairline)] pb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-medium text-[#0F294A] transition-colors hover:border-[#D4AF37] dark:text-[#FAF8F5]"
            >
              <ArrowLeft className="h-4 w-4 text-[#D4AF37]" />
              <span>Trang chủ</span>
            </Link>
            <Link
              href="/nhap-mon"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-medium text-[#0F294A] transition-colors hover:border-[#D4AF37] dark:text-[#FAF8F5]"
            >
              <BookOpen className="h-4 w-4 text-[#D4AF37]" />
              <span>Học Từ số 0</span>
            </Link>
          </div>

          <div
            role="tablist"
            aria-label="Chuyển đổi chế độ tra cứu"
            className="inline-flex flex-wrap rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'words'}
              onClick={() => setMode('words')}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'words'
                  ? 'bg-[#0F294A] text-white'
                  : 'text-[var(--text-muted)] hover:text-[#0F294A] dark:hover:text-[#FAF8F5]'
              }`}
            >
              <Search className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>Tra từ nhanh</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={mode === 'radicals214'}
              onClick={() => setMode('radicals214')}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'radicals214'
                  ? 'bg-[#0F294A] text-white'
                  : 'text-[var(--text-muted)] hover:text-[#0F294A] dark:hover:text-[#FAF8F5]'
              }`}
            >
              <Grid className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>214 Bộ Thủ (1 → 17 nét)</span>
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
            Kho dữ liệu tĩnh tích hợp sẵn · Tức thì không tốn API
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F294A] dark:text-[#FAF8F5] sm:text-3xl">
            Tra Cứu Từ Nhanh &amp; 214 Bộ Thủ (1 → 17 nét)
          </h1>
          <p className="max-w-3xl text-sm leading-relaxed text-[var(--text-muted)]">
            Hỗ trợ gõ Chữ Hán, Pinyin có dấu hoặc không dấu (ví dụ: <code className="font-mono">nihao</code>,{' '}
            <code className="font-mono">xie</code>), âm Hán-Việt hoặc nghĩa tiếng Việt. Tách bộ thủ liên thông trực tiếp với bảng 214 Bộ Khang Hy.
          </p>
        </div>
      </header>

      {/* ===================================================================== */}
      {/* CHẾ ĐỘ 1: TRA CỨU TỪ NHANH + TÁCH BỘ THỦ                             */}
      {/* ===================================================================== */}
      {mode === 'words' && (
        <div className="space-y-6">
          {/* Thanh tìm kiếm lớn tối giản */}
          <div className="space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-6">
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-4 h-5 w-5 text-[#D4AF37]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Gõ Chữ Hán, Pinyin không dấu (vd: nihao), Hán-Việt hoặc nghĩa tiếng Việt..."
                aria-label="Tìm kiếm từ vựng nhanh"
                className="min-h-[50px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pl-12 pr-12 text-base text-[var(--text-ink)] placeholder:text-[var(--text-muted)] focus:border-[#0F294A] focus:outline-none"
              />
              {query.length > 0 && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Xóa từ khóa tìm kiếm"
                  className="absolute right-3 flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[#0F294A] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-[var(--text-muted)]">Gợi ý nhanh:</span>
              {QUICK_SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setQuery(s)}
                  className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs font-medium text-[#0F294A] transition-colors hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer"
                >
                  {s}
                </button>
              ))}
            </div>

            {/* Liên kết chéo: Nếu từ khóa khớp với bộ thủ Khang Hy */}
            {matchingRadicalsForWordQuery.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-3">
                <span className="text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
                  Bộ thủ Khang Hy liên quan:
                </span>
                {matchingRadicalsForWordQuery.map((rad) => (
                  <button
                    key={`match-rad-${rad.number}`}
                    type="button"
                    onClick={() => openRadicalIn214Tab(rad)}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#D4AF37]/60 bg-[var(--bg-canvas)] px-2.5 py-1 text-xs font-semibold text-[#0F294A] transition-colors hover:border-[#0F294A] dark:text-[#FAF8F5] cursor-pointer"
                  >
                    <span className="font-hanzi text-base font-bold text-[#B45309] dark:text-[#D4AF37]">
                      {rad.radical}
                    </span>
                    <span>
                      {rad.hanViet} (#{rad.number})
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#D4AF37]" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Bảng thông tin chi tiết Bộ thủ khi bấm vào một chữ/bộ bất kỳ */}
          {selectedRadical && (
            <aside
              aria-label="Chi tiết bộ thủ vừa chọn"
              className="flex flex-col gap-4 rounded-xl border border-[#D4AF37]/65 bg-[var(--bg-surface)] p-5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-[#0F294A] font-hanzi text-3xl font-bold text-[#D4AF37]">
                  {selectedRadical.radical}
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
                    Bộ #{selectedRadical.number} · {selectedRadical.strokes} nét
                    {selectedRadical.variants && selectedRadical.variants.length > 0
                      ? ` · Biến thể: ${selectedRadical.variants.join(' · ')}`
                      : ''}
                  </p>
                  <h2 className="font-display text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                    {selectedRadical.hanViet} ({selectedRadical.pinyin}) — {selectedRadical.meaning}
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Chữ tiêu biểu:{' '}
                    <span className="font-hanzi text-sm font-semibold text-[#0F294A] dark:text-[#FAF8F5]">
                      {selectedRadical.sampleChars.join(' · ')}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    speak(selectedRadical.sampleChars[0] ?? selectedRadical.radical, {
                      tag: `sel-rad-${selectedRadical.number}`,
                      rate: 0.9,
                    })
                  }
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0F294A] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                >
                  <SpeakerWaveIcon
                    active={ttsPlaying && activeTag === `sel-rad-${selectedRadical.number}`}
                    loading={ttsLoading && activeTag === `sel-rad-${selectedRadical.number}`}
                    className="h-3.5 w-3.5 text-[#D4AF37]"
                  />
                  <span>Nghe âm mẫu</span>
                </button>
                <button
                  type="button"
                  onClick={() => openRadicalIn214Tab(selectedRadical)}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer"
                >
                  <span>Mở trong 214 bộ</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#D4AF37]" />
                </button>
              </div>
            </aside>
          )}

          {/* Kết quả tìm kiếm */}
          {wordResults.length === 0 ? (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-muted)]">
              Không tìm thấy mục nào khớp với “{query}”. Hãy thử gõ Pinyin không dấu (ví dụ: <code className="font-mono">xiexie</code>) hoặc nghĩa tiếng Việt ngắn gọn.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {wordResults.map((item) => {
                const isExpanded = expandedRadicalEntryId === item.id;
                const decomposed = isExpanded ? decomposeHanziRadicals(item.hanzi) : [];
                const tag1 = `ql-${item.id}-1x`;
                const tag075 = `ql-${item.id}-075`;
                const exTag = `ql-ex-${item.id}`;

                return (
                  <article
                    key={item.id}
                    className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-baseline gap-2.5">
                            <span className="font-hanzi text-2xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                              {item.hanzi}
                            </span>
                            <span className="text-base font-semibold text-[#B45309] dark:text-[#D4AF37]">
                              {item.pinyin}
                            </span>
                            {item.hanViet && (
                              <span className="text-xs font-medium text-[var(--text-muted)]">
                                [{item.hanViet}]
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-sm font-medium text-[#0F766E] dark:text-[#5EEAD4]">
                            {item.meaning}
                          </p>
                        </div>

                        <span className="shrink-0 text-[11px] font-medium text-[var(--text-muted)]">
                          {item.sourceLabel}
                        </span>
                      </div>

                      {/* 1 câu ví dụ ngắn kèm loa */}
                      {item.exampleHanzi && (
                        <div className="flex items-start justify-between gap-2 rounded-lg bg-[var(--bg-canvas)] p-3 text-xs">
                          <div className="space-y-0.5">
                            <p className="font-hanzi text-sm font-semibold text-[#0F294A] dark:text-[#FAF8F5]">
                              {item.exampleHanzi}
                            </p>
                            {item.examplePinyin && (
                              <p className="font-medium text-[#B45309] dark:text-[#D4AF37]">
                                {item.examplePinyin}
                              </p>
                            )}
                            {item.exampleMeaning && (
                              <p className="text-[var(--text-muted)]">{item.exampleMeaning}</p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => speak(item.exampleHanzi ?? '', { tag: exTag, rate: 0.95 })}
                            aria-label="Nghe câu ví dụ"
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer"
                          >
                            <SpeakerWaveIcon
                              active={ttsPlaying && activeTag === exTag}
                              loading={ttsLoading && activeTag === exTag}
                              className="h-3.5 w-3.5 text-[#D4AF37]"
                            />
                          </button>
                        </div>
                      )}

                      {/* Khu vực Tách bộ thủ từng chữ */}
                      {isExpanded && decomposed.length > 0 && (
                        <div className="space-y-2 rounded-lg border border-[#D4AF37]/45 bg-[var(--bg-canvas)] p-3">
                          <p className="text-[11px] font-semibold text-[#B45309] dark:text-[#D4AF37]">
                            Chạm vào từng bộ thủ để xem nhanh hoặc mở thẳng trong bảng 214 Bộ thủ:
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {decomposed.map((part) => (
                              <div
                                key={`${item.id}-part-${part.char}`}
                                className="inline-flex items-center overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs"
                              >
                                <button
                                  type="button"
                                  onClick={() => handleInspectRadicalPart(part)}
                                  className="flex items-center gap-2 px-2.5 py-1.5 text-left transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer"
                                >
                                  <span className="font-hanzi text-base font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                                    {part.char}
                                  </span>
                                  <span className="text-[var(--text-muted)]">→</span>
                                  <span className="font-medium text-[#0F294A] dark:text-[#D4AF37]">
                                    {part.kangxiRadical
                                      ? `Bộ ${part.kangxiRadical.radical} (${part.kangxiRadical.hanViet})`
                                      : part.radicalLabel}
                                  </span>
                                </button>
                                {part.kangxiRadical && (
                                  <button
                                    type="button"
                                    onClick={() => openRadicalIn214Tab(part.kangxiRadical!)}
                                    title={`Mở bộ #${part.kangxiRadical.number} trong 214 Bộ thủ`}
                                    aria-label={`Mở bộ ${part.kangxiRadical.hanViet} trong bảng 214 Bộ thủ`}
                                    className="flex h-full items-center border-l border-[var(--border-hairline)] px-2 py-1.5 text-[#B45309] hover:bg-[#0F294A] hover:text-[#D4AF37] dark:text-[#D4AF37] cursor-pointer"
                                  >
                                    <ArrowUpRight className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-3">
                      <button
                        type="button"
                        onClick={() => speak(item.hanzi, { tag: tag1, rate: 1.0 })}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0F294A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0A1D36] cursor-pointer"
                      >
                        <SpeakerWaveIcon
                          active={ttsPlaying && activeTag === tag1}
                          loading={ttsLoading && activeTag === tag1}
                          className="h-3.5 w-3.5 text-[#D4AF37]"
                        />
                        <span>Nghe 1.0x</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => speak(item.hanzi, { tag: tag075, rate: 0.75 })}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer"
                      >
                        <SpeakerWaveIcon
                          active={ttsPlaying && activeTag === tag075}
                          loading={ttsLoading && activeTag === tag075}
                          className="h-3.5 w-3.5 text-[#D4AF37]"
                        />
                        <span>0.75x</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedRadicalEntryId((prev) => (prev === item.id ? null : item.id))
                        }
                        className={`ml-auto inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                          isExpanded
                            ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5]'
                        }`}
                      >
                        <Layers className="h-3.5 w-3.5 text-[#D4AF37]" />
                        <span>{isExpanded ? 'Thu gọn bộ thủ' : 'Tách bộ thủ'}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* CHẾ ĐỘ 2: BẢNG TRA CỨU ĐẦY ĐỦ 214 BỘ THỦ (1 → 17 NÉT)               */}
      {/* ===================================================================== */}
      {mode === 'radicals214' && (
        <div className="space-y-6">
          {/* Ghi chú nhẹ về biến thể giản thể so với số nét truyền thống */}
          <div className="flex items-start gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 text-xs leading-relaxed text-[var(--text-muted)]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#D4AF37]" />
            <p>
              <strong className="font-semibold text-[#0F294A] dark:text-[#FAF8F5]">
                Lưu ý phân loại Khang Hy:
              </strong>{' '}
              Một số biến thể giản thể có số nét ít hơn nét truyền thống (ví dụ:{' '}
              <span className="font-hanzi font-semibold text-[#0F294A] dark:text-[#FAF8F5]">讠</span> 2 nét xếp ở bộ{' '}
              <span className="font-hanzi font-semibold text-[#0F294A] dark:text-[#FAF8F5]">言</span> 7 nét #149;{' '}
              <span className="font-hanzi font-semibold text-[#0F294A] dark:text-[#FAF8F5]">辶</span> 3 nét xếp ở bộ{' '}
              <span className="font-hanzi font-semibold text-[#0F294A] dark:text-[#FAF8F5]">辵</span> 7 nét #162; chữ{' '}
              <span className="font-hanzi font-semibold text-[#0F294A] dark:text-[#FAF8F5]">阝</span> đứng bên phải là bộ{' '}
              <span className="font-hanzi font-semibold text-[#0F294A] dark:text-[#FAF8F5]">邑</span> #163 còn đứng bên trái là bộ{' '}
              <span className="font-hanzi font-semibold text-[#0F294A] dark:text-[#FAF8F5]">阜</span> #170).
            </p>
          </div>

          {/* Thanh tìm kiếm, công tắc Chế độ xem & Hàng chip lọc số nét */}
          <div className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-6">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#D4AF37]" />
                <input
                  type="search"
                  value={radicalQuery}
                  onChange={(e) => setRadicalQuery(e.target.value)}
                  placeholder="Tìm bộ thủ / biến thể (讠, 辶, 阝), Pinyin (shui, nv/nu), Hán-Việt (Thủy) hoặc nghĩa..."
                  aria-label="Tìm trong 214 bộ thủ"
                  className="min-h-[46px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pl-10 pr-10 text-sm text-[var(--text-ink)] placeholder:text-[var(--text-muted)] focus:border-[#0F294A] focus:outline-none"
                />
                {radicalQuery.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setRadicalQuery('')}
                    aria-label="Xóa từ khóa tìm bộ thủ"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[#0F294A] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="font-mono-tabular text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
                  Hiển thị {filteredRadicals.length}/214 bộ
                </span>

                {/* Công tắc nhỏ: Chế độ bảng gọn / Thẻ học */}
                <div
                  role="group"
                  aria-label="Chế độ hiển thị 214 bộ thủ"
                  className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-0.5"
                >
                  <button
                    type="button"
                    onClick={() => setRadicalViewMode('compact')}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                      radicalViewMode === 'compact'
                        ? 'bg-[#0F294A] text-white'
                        : 'text-[var(--text-muted)] hover:text-[#0F294A] dark:hover:text-[#FAF8F5]'
                    }`}
                  >
                    <Grid className="h-3.5 w-3.5 text-[#D4AF37]" />
                    <span>Bảng gọn</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRadicalViewMode('cards')}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                      radicalViewMode === 'cards'
                        ? 'bg-[#0F294A] text-white'
                        : 'text-[var(--text-muted)] hover:text-[#0F294A] dark:hover:text-[#FAF8F5]'
                    }`}
                  >
                    <LayoutList className="h-3.5 w-3.5 text-[#D4AF37]" />
                    <span>Thẻ học</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Gợi ý tìm nhanh bộ thủ */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-[var(--text-muted)]">Tìm thử nhanh:</span>
              {RADICAL_QUICK_EXAMPLES.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => {
                    setRadicalQuery(ex);
                    setStrokeFilter('all');
                  }}
                  className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-0.5 text-xs font-medium text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer"
                >
                  {ex}
                </button>
              ))}
            </div>

            {/* Hàng chip lọc nhanh theo số nét: Tất cả (214) | 1 → 17 */}
            <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border-hairline)] pt-3">
              <button
                type="button"
                onClick={() => setStrokeFilter('all')}
                className={`min-h-[36px] rounded-lg border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  strokeFilter === 'all'
                    ? 'border-[#0F294A] bg-[#0F294A] text-white'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5]'
                }`}
              >
                Tất cả (214)
              </button>
              {STROKE_COUNTS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStrokeFilter(s)}
                  className={`min-h-[36px] min-w-[36px] rounded-lg border px-2.5 py-1 font-mono-tabular text-xs font-semibold transition-colors cursor-pointer ${
                    strokeFilter === s
                      ? 'border-[#0F294A] bg-[#0F294A] text-white'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:border-[#D4AF37] hover:text-[#0F294A] dark:hover:text-[#FAF8F5]'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Thẻ Chi Tiết Bộ Thủ Đang Chọn + Chữ HSK 1 Liên Quan */}
          {selectedRadical && (
            <section
              ref={radicalDetailRef}
              aria-label="Chi tiết bộ thủ đang chọn"
              className="space-y-5 rounded-xl border border-[#D4AF37]/65 bg-[var(--bg-surface)] p-5 sm:p-6"
            >
              <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                <div className="flex items-start gap-4">
                  <div className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-xl bg-[#0F294A] text-[#D4AF37]">
                    <span className="font-hanzi text-4xl font-bold leading-none">
                      {selectedRadical.radical}
                    </span>
                    <span className="mt-1 font-mono-tabular text-[10px] font-semibold text-[#FAF8F5]/80">
                      #{selectedRadical.number}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
                      <span>Bộ #{selectedRadical.number} / 214</span>
                      <span>·</span>
                      <span>{selectedRadical.strokes} nét</span>
                      {selectedRadical.variants && selectedRadical.variants.length > 0 && (
                        <>
                          <span>·</span>
                          <span>
                            Biến thể:{' '}
                            <span className="font-hanzi text-sm text-[#0F294A] dark:text-[#FAF8F5]">
                              {selectedRadical.variants.join(' · ')}
                            </span>
                          </span>
                        </>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="font-display text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                        {selectedRadical.hanViet}
                      </h2>
                      <span className="rounded-md bg-[var(--bg-canvas)] px-2 py-0.5 text-sm font-semibold text-[#B45309] dark:text-[#D4AF37]">
                        {selectedRadical.pinyin}
                      </span>
                    </div>

                    <p className="text-sm font-medium text-[#0F766E] dark:text-[#5EEAD4]">
                      Ý nghĩa: {selectedRadical.meaning}
                    </p>
                  </div>
                </div>

                {/* Nút nghe phát âm Bắc Kinh & chữ tiêu biểu */}
                <div className="flex flex-col gap-2.5 sm:items-end">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        speak(selectedRadical.sampleChars[0] ?? selectedRadical.radical, {
                          tag: `rad-det-1x-${selectedRadical.number}`,
                          rate: 1.0,
                        })
                      }
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0F294A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0A1D36] cursor-pointer"
                    >
                      <SpeakerWaveIcon
                        active={ttsPlaying && activeTag === `rad-det-1x-${selectedRadical.number}`}
                        loading={ttsLoading && activeTag === `rad-det-1x-${selectedRadical.number}`}
                        className="h-3.5 w-3.5 text-[#D4AF37]"
                      />
                      <span>Nghe 1.0x</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        speak(selectedRadical.sampleChars[0] ?? selectedRadical.radical, {
                          tag: `rad-det-075-${selectedRadical.number}`,
                          rate: 0.75,
                        })
                      }
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer"
                    >
                      <SpeakerWaveIcon
                        active={ttsPlaying && activeTag === `rad-det-075-${selectedRadical.number}`}
                        loading={ttsLoading && activeTag === `rad-det-075-${selectedRadical.number}`}
                        className="h-3.5 w-3.5 text-[#D4AF37]"
                      />
                      <span>Chậm 0.75x</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-[var(--text-muted)]">Chữ tiêu biểu:</span>
                    {selectedRadical.sampleChars.map((ch) => {
                      const tag = `rad-sample-${selectedRadical.number}-${ch}`;
                      return (
                        <button
                          key={ch}
                          type="button"
                          onClick={() => speak(ch, { tag, rate: 0.9 })}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1 font-hanzi text-sm font-bold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer"
                        >
                          <span>{ch}</span>
                          <SpeakerWaveIcon
                            active={ttsPlaying && activeTag === tag}
                            loading={ttsLoading && activeTag === tag}
                            className="h-3 w-3 text-[#D4AF37]"
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Từ vựng HSK 1 có sẵn trên web chứa bộ thủ này */}
              <div className="border-t border-[var(--border-hairline)] pt-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#0F294A] dark:text-[#FAF8F5]">
                    Từ vựng HSK 1 (3.0) chứa bộ thủ này ({selectedRadicalHsk1Vocab.length > 0 ? `${selectedRadicalHsk1Vocab.length}+ từ` : 'ít gặp ở HSK 1'}):
                  </p>
                  <Link
                    href="/tai-lieu/cam-nang-hsk1"
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#B45309] hover:underline dark:text-[#D4AF37]"
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>36 Bộ thủ minh họa VIP trong Cẩm nang HSK 1 →</span>
                  </Link>
                </div>

                {selectedRadicalHsk1Vocab.length > 0 ? (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    {selectedRadicalHsk1Vocab.map((vocab) => {
                      const vTag = `rad-hsk1-${selectedRadical.number}-${vocab.id}`;
                      return (
                        <div
                          key={vocab.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2"
                        >
                          <button
                            type="button"
                            onClick={() => openWordInQuickLookup(vocab)}
                            title="Bấm để xem tách bộ thủ & câu ví dụ trong Tra từ nhanh"
                            className="min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <div className="flex items-baseline gap-1.5">
                              <span className="font-hanzi text-base font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                                {vocab.hanzi}
                              </span>
                              <span className="truncate text-xs font-medium text-[#B45309] dark:text-[#D4AF37]">
                                {vocab.pinyin}
                              </span>
                            </div>
                            <p className="truncate text-[11px] text-[var(--text-muted)]">
                              {vocab.meaning}
                            </p>
                          </button>

                          <button
                            type="button"
                            onClick={() => speak(vocab.hanzi, { tag: vTag, rate: 0.95 })}
                            aria-label={`Nghe phát âm ${vocab.hanzi}`}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer"
                          >
                            <SpeakerWaveIcon
                              active={ttsPlaying && activeTag === vTag}
                              loading={ttsLoading && activeTag === vTag}
                              className="h-3.5 w-3.5 text-[#D4AF37]"
                            />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-muted)]">
                    Bộ thủ này chủ yếu xuất hiện ở trình độ HSK trung – cao cấp hoặc chữ cổ điển; bạn có thể nghe chữ tiêu biểu ở trên để làm quen mặt chữ.
                  </p>
                )}
              </div>
            </section>
          )}

          {/* Danh sách 214 Bộ thủ theo Chế độ Bảng gọn hoặc Thẻ học */}
          {filteredRadicals.length === 0 ? (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-muted)]">
              Không tìm thấy bộ thủ nào khớp với “{radicalQuery}” trong bộ lọc hiện tại. Hãy chọn <strong>Tất cả (214)</strong> hoặc xóa từ khóa tìm kiếm.
            </div>
          ) : radicalViewMode === 'compact' ? (
            /* CHẾ ĐỘ BẢNG GỌN */
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
              {filteredRadicals.map((rad) => {
                const active = selectedRadical?.number === rad.number;
                return (
                  <button
                    key={rad.number}
                    type="button"
                    onClick={() => {
                      setSelectedRadical(rad);
                      speak(rad.sampleChars[0] ?? rad.radical, {
                        tag: `rad-grid-${rad.number}`,
                        rate: 0.9,
                      });
                    }}
                    className={`flex min-h-[104px] flex-col items-center justify-between gap-1 rounded-xl border p-2.5 text-center transition-colors cursor-pointer ${
                      active
                        ? 'border-[#0F294A] bg-[#0F294A] text-white'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5]'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between text-[10px] opacity-75">
                      <span className="font-mono-tabular">#{rad.number}</span>
                      <span>{rad.strokes}n</span>
                    </div>
                    <div className="flex items-baseline justify-center gap-1 py-0.5">
                      <span className="font-hanzi text-2xl font-bold leading-none">
                        {rad.radical}
                      </span>
                      {rad.variants && rad.variants.length > 0 && (
                        <span
                          className={`font-hanzi text-xs font-medium ${
                            active ? 'text-[#FAF8F5]/80' : 'text-[var(--text-muted)]'
                          }`}
                        >
                          ({rad.variants[0]?.replace(/\s*\([^)]*\)/g, '')})
                        </span>
                      )}
                    </div>
                    <div className="w-full space-y-0.5">
                      <p
                        className={`truncate text-xs font-semibold ${
                          active ? 'text-[#D4AF37]' : 'text-[#B45309] dark:text-[#D4AF37]'
                        }`}
                      >
                        {rad.hanViet} · {rad.pinyin}
                      </p>
                      <p className="truncate text-[10px] opacity-75">{rad.meaning}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            /* CHẾ ĐỘ THẺ HỌC */
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredRadicals.map((rad) => {
                const active = selectedRadical?.number === rad.number;
                const cardTag = `rad-card-${rad.number}`;
                return (
                  <article
                    key={rad.number}
                    onClick={() => setSelectedRadical(rad)}
                    className={`flex flex-col justify-between gap-3 rounded-xl border p-4 transition-colors cursor-pointer ${
                      active
                        ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div
                          className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl font-hanzi text-3xl font-bold ${
                            active
                              ? 'bg-[#FAF8F5]/10 text-[#D4AF37]'
                              : 'bg-[#0F294A] text-[#D4AF37]'
                          }`}
                        >
                          {rad.radical}
                        </div>
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] opacity-80">
                            <span className="font-mono-tabular font-semibold">#{rad.number}</span>
                            <span>·</span>
                            <span>{rad.strokes} nét</span>
                          </div>
                          <h3 className="font-display text-base font-bold">
                            {rad.hanViet}{' '}
                            <span
                              className={`text-sm font-semibold ${
                                active ? 'text-[#D4AF37]' : 'text-[#B45309] dark:text-[#D4AF37]'
                              }`}
                            >
                              ({rad.pinyin})
                            </span>
                          </h3>
                          <p
                            className={`text-xs leading-relaxed ${
                              active ? 'text-[#FAF8F5]/90' : 'text-[#0F766E] dark:text-[#5EEAD4]'
                            }`}
                          >
                            {rad.meaning}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedRadical(rad);
                          speak(rad.sampleChars[0] ?? rad.radical, { tag: cardTag, rate: 0.9 });
                        }}
                        aria-label={`Nghe âm mẫu bộ ${rad.hanViet}`}
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border cursor-pointer ${
                          active
                            ? 'border-[#D4AF37]/60 bg-[#FAF8F5]/10 text-[#D4AF37]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5]'
                        }`}
                      >
                        <SpeakerWaveIcon
                          active={ttsPlaying && activeTag === cardTag}
                          loading={ttsLoading && activeTag === cardTag}
                          className="h-4 w-4 text-[#D4AF37]"
                        />
                      </button>
                    </div>

                    <div
                      className={`flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-xs ${
                        active ? 'border-white/15 text-[#FAF8F5]/85' : 'border-[var(--border-hairline)] text-[var(--text-muted)]'
                      }`}
                    >
                      <span className="truncate">
                        {rad.variants && rad.variants.length > 0
                          ? `Biến thể: ${rad.variants.join(' · ')}`
                          : 'Không có biến thể'}
                      </span>
                      <span className="font-hanzi font-semibold">
                        Mẫu: {rad.sampleChars.slice(0, 3).join(' ')}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
