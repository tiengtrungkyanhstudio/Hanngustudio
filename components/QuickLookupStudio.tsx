'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, BookOpen, Grid, Layers, Search, X } from 'lucide-react';
import { SpeakerWaveIcon } from '@/components/SpeakerWaveIcon';
import { useBeijingTTS } from '@/hooks/useBeijingTTS';
import {
  QUICK_LOOKUP_ENTRIES,
  decomposeHanziRadicals,
  searchQuickLookup,
  searchRadicals214,
  type QuickLookupRadicalPart,
} from '@/lib/quickLookupIndex';
import { RADICALS_214, type KangxiRadicalEntry } from '@/lib/radicals214Data';

type LookupMode = 'words' | 'radicals214';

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

const STROKE_COUNTS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17] as const;

export function QuickLookupStudio() {
  const { isLoading: ttsLoading, isPlaying: ttsPlaying, activeTag, speak } = useBeijingTTS();

  const [mode, setMode] = useState<LookupMode>('words');
  const [query, setQuery] = useState('');
  const [expandedRadicalEntryId, setExpandedRadicalEntryId] = useState<string | null>(null);
  const [selectedRadical, setSelectedRadical] = useState<KangxiRadicalEntry | null>(
    RADICALS_214[8] ?? null // Bộ Nhân (人 / 亻) làm mẫu mặc định khi bấm xem bộ thủ
  );
  const [radicalQuery, setRadicalQuery] = useState('');
  const [strokeFilter, setStrokeFilter] = useState<number | 'all'>('all');

  const wordResults = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      // Hiển thị sẵn 12 mục từ phổ biến nhất để người dùng có thể bấm thử ngay
      return QUICK_LOOKUP_ENTRIES.slice(0, 12);
    }
    return searchQuickLookup(trimmed, 40);
  }, [query]);

  const filteredRadicals = useMemo(
    () => searchRadicals214(radicalQuery, strokeFilter),
    [radicalQuery, strokeFilter]
  );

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
            className="inline-flex rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1"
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
              <span>214 Bộ thủ</span>
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
            Kho dữ liệu tĩnh tích hợp sẵn · Tức thì không tốn API
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F294A] dark:text-[#FAF8F5] sm:text-3xl">
            Tra Cứu Từ Nhanh &amp; 214 Bộ Thủ Khang Hy
          </h1>
          <p className="max-w-3xl text-sm leading-relaxed text-[var(--text-muted)]">
            Hỗ trợ gõ Chữ Hán, Pinyin có dấu hoặc không dấu (ví dụ: <code className="font-mono">nihao</code>,{' '}
            <code className="font-mono">xie</code>), âm Hán-Việt hoặc nghĩa tiếng Việt. Bấm tách bộ thủ để hiểu cấu tạo chữ ngay lập tức.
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
                      ? ` · Biến thể: ${selectedRadical.variants.join(' / ')}`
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

              <div className="flex items-center gap-2 shrink-0">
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
                  onClick={() => setMode('radicals214')}
                  className="inline-flex min-h-[38px] items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer"
                >
                  Mở bảng 214 bộ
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
                            Chạm vào từng bộ thủ để xem nghĩa &amp; chữ mẫu trong 214 bộ:
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {decomposed.map((part) => (
                              <button
                                key={`${item.id}-part-${part.char}`}
                                type="button"
                                onClick={() => handleInspectRadicalPart(part)}
                                className="flex items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-left text-xs transition-colors hover:border-[#D4AF37] cursor-pointer"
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
      {/* CHẾ ĐỘ 2: BẢNG TRA CỨU ĐẦY ĐỦ 214 BỘ THỦ KHANG HY                     */}
      {/* ===================================================================== */}
      {mode === 'radicals214' && (
        <div className="space-y-6">
          {/* Bộ lọc & tìm trong 214 bộ */}
          <div className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#D4AF37]" />
                <input
                  type="search"
                  value={radicalQuery}
                  onChange={(e) => setRadicalQuery(e.target.value)}
                  placeholder="Tìm bộ thủ theo số (1-214), chữ (氵, 木), Pinyin (shui), Hán-Việt (Thủy)..."
                  aria-label="Tìm trong 214 bộ thủ"
                  className="min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pl-10 pr-4 text-sm text-[var(--text-ink)] focus:border-[#0F294A] focus:outline-none"
                />
              </div>

              <span className="font-mono-tabular text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
                Hiển thị {filteredRadicals.length}/214 bộ
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border-hairline)] pt-3">
              <button
                type="button"
                onClick={() => setStrokeFilter('all')}
                className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                  strokeFilter === 'all'
                    ? 'border-[#0F294A] bg-[#0F294A] text-white'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)]'
                }`}
              >
                Tất cả nét
              </button>
              {STROKE_COUNTS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStrokeFilter(s)}
                  className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                    strokeFilter === s
                      ? 'border-[#0F294A] bg-[#0F294A] text-white'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)]'
                  }`}
                >
                  {s} nét
                </button>
              ))}
            </div>
          </div>

          {/* Chi tiết bộ thủ đang chọn */}
          {selectedRadical && (
            <section className="rounded-xl border border-[#D4AF37]/65 bg-[var(--bg-surface)] p-5 sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-4">
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-[#0F294A] font-hanzi text-4xl font-bold text-[#D4AF37]">
                    {selectedRadical.radical}
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
                      Bộ #{selectedRadical.number} · {selectedRadical.strokes} nét
                      {selectedRadical.variants && selectedRadical.variants.length > 0
                        ? ` · Dạng ghép: ${selectedRadical.variants.join(' / ')}`
                        : ''}
                    </p>
                    <h2 className="font-display text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                      {selectedRadical.hanViet} ({selectedRadical.pinyin})
                    </h2>
                    <p className="text-sm text-[#0F766E] dark:text-[#5EEAD4]">
                      Ý nghĩa: {selectedRadical.meaning}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {selectedRadical.sampleChars.map((ch) => {
                    const tag = `rad-sample-${selectedRadical.number}-${ch}`;
                    return (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => speak(ch, { tag, rate: 0.9 })}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 font-hanzi text-base font-bold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer"
                      >
                        <span>{ch}</span>
                        <SpeakerWaveIcon
                          active={ttsPlaying && activeTag === tag}
                          loading={ttsLoading && activeTag === tag}
                          className="h-3.5 w-3.5 text-[#D4AF37]"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {/* Lưới 214 Bộ thủ */}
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
                  className={`flex flex-col items-center justify-between gap-1 rounded-xl border p-3 text-center transition-colors cursor-pointer ${
                    active
                      ? 'border-[#0F294A] bg-[#0F294A] text-white'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between text-[10px] opacity-75">
                    <span className="font-mono-tabular">#{rad.number}</span>
                    <span>{rad.strokes}n</span>
                  </div>
                  <span className="font-hanzi text-2xl font-bold leading-none py-1">
                    {rad.radical}
                  </span>
                  <span
                    className={`text-xs font-semibold truncate max-w-full ${
                      active ? 'text-[#D4AF37]' : 'text-[#B45309] dark:text-[#D4AF37]'
                    }`}
                  >
                    {rad.hanViet}
                  </span>
                  <span className="text-[10px] truncate max-w-full opacity-75">{rad.meaning}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
