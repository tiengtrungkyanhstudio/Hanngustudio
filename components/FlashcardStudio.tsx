'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Layers,
  LogIn,
  Mic,
  RotateCcw,
  RotateCw,
  Shuffle,
  Square,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { BeijingPhoneticRecorder } from '@/components/BeijingPhoneticRecorder';
import { PlaybackSpeedControl } from '@/components/PlaybackSpeedControl';
import { SpeakerWaveIcon } from '@/components/SpeakerWaveIcon';
import { useBeijingTTS } from '@/hooks/useBeijingTTS';
import { DEFAULT_FLASHCARDS, shuffleFisherYates } from '@/lib/learningData';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import {
  normalizeFlashcardRecord,
  normalizeHskLevel,
  normalizeUserFlashcardProgress,
  type FlashcardRecord,
  type UserFlashcardStatus,
} from '@/lib/types';
import { warmUpMandarinVoices } from '@/lib/vocabAudio';

type CardStatus = UserFlashcardStatus;
type LevelFilter = 'all' | 1 | 2 | 3 | 4 | 5 | 6;
type StatusFilter = 'all' | 'review' | 'mastered';

const FLASHCARD_PROGRESS_KEY = 'han_ngu_flashcard_progress_v1';

function readProgress(): Record<string, CardStatus> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(FLASHCARD_PROGRESS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const result: Record<string, CardStatus> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v === 'mastered' || v === 'review') {
        result[k] = v;
      }
    }
    return result;
  } catch {
    return {};
  }
}

function writeProgress(map: Record<string, CardStatus>) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FLASHCARD_PROGRESS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function getCardProgressStatus(
  card: FlashcardRecord,
  map: Record<string, CardStatus>
): CardStatus | undefined {
  return map[card.hanzi.trim()] ?? map[card.id];
}

export function FlashcardStudio() {
  const { user, loading: authLoading } = useAuth();
  const {
    playbackSpeed,
    isLoading,
    isPlaying,
    isActive,
    activeTag,
    speak,
    stop,
  } = useBeijingTTS();
  const [supabaseCards, setSupabaseCards] = useState<FlashcardRecord[]>([]);
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [progressMap, setProgressMap] = useState<Record<string, CardStatus>>({});
  const [deckOrder, setDeckOrder] = useState<FlashcardRecord[]>(() => [...DEFAULT_FLASHCARDS]);
  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [isFlipped, setIsFlipped] = useState<boolean>(false);
  const [phoneticDrawerOpen, setPhoneticDrawerOpen] = useState<boolean>(false);
  const [phoneticTargetMode, setPhoneticTargetMode] = useState<'word' | 'example'>('word');

  useEffect(() => {
    warmUpMandarinVoices();
  }, []);

  // Load progress from Supabase user_flashcard_progress when signed in, else fallback to localStorage
  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      setProgressMap(readProgress());
      return;
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setProgressMap(readProgress());
      return;
    }

    let active = true;
    const loadCloudProgress = async () => {
      try {
        const { data, error } = await supabase
          .from('user_flashcard_progress')
          .select('*')
          .eq('user_id', user.id);

        if (!active) return;
        if (error || !Array.isArray(data)) {
          setProgressMap(readProgress());
          return;
        }

        const nextMap: Record<string, CardStatus> = {};
        for (const row of data) {
          const parsed = normalizeUserFlashcardProgress(row as Record<string, unknown>);
          if (parsed) {
            nextMap[parsed.hanzi] = parsed.status;
          }
        }
        setProgressMap(nextMap);
      } catch {
        if (active) setProgressMap(readProgress());
      }
    };

    void loadCloudProgress();
    return () => {
      active = false;
    };
  }, [authLoading, user]);

  // Load all flashcards from Supabase and merge cleanly with built-in cards (deduplicated by hanzi)
  useEffect(() => {
    let active = true;
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    const loadCustomCards = async () => {
      try {
        let rows: Record<string, unknown>[] = [];
        const firstRes = await supabase
          .from('flashcards')
          .select('*')
          .order('created_at', { ascending: true });

        if (!active) return;

        if (!firstRes.error && Array.isArray(firstRes.data)) {
          rows = firstRes.data as Record<string, unknown>[];
          // Handle PostgREST 1000-row page size transparently if there are >1000 records
          if (rows.length === 1000) {
            let offset = 1000;
            while (active) {
              const pageRes = await supabase
                .from('flashcards')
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
          const fallbackRes = await supabase.from('flashcards').select('*');
          if (!active || fallbackRes.error || !Array.isArray(fallbackRes.data)) return;
          rows = fallbackRes.data as Record<string, unknown>[];
        }

        if (!active) return;
        const custom = rows
          .map((row) => normalizeFlashcardRecord(row))
          .filter((item): item is FlashcardRecord => Boolean(item));
        setSupabaseCards(custom);
      } catch {
        // Keep built-in defaults gracefully
      }
    };

    void loadCustomCards();
    return () => {
      active = false;
    };
  }, []);

  const allCards = useMemo(() => {
    const merged: FlashcardRecord[] = [];
    const seenHanzi = new Set<string>();
    for (const card of supabaseCards) {
      const key = card.hanzi.trim();
      if (!key || seenHanzi.has(key)) continue;
      seenHanzi.add(key);
      merged.push(card);
    }
    for (const def of DEFAULT_FLASHCARDS) {
      const key = def.hanzi.trim();
      if (!key || seenHanzi.has(key)) continue;
      seenHanzi.add(key);
      merged.push(def);
    }
    return merged;
  }, [supabaseCards]);

  // Rebuild filtered deck whenever filters or merged data change
  useEffect(() => {
    const filtered = allCards.filter((card) => {
      const cardLevel = normalizeHskLevel(card.hsk_level) ?? card.hsk_level;
      if (levelFilter !== 'all' && cardLevel !== levelFilter) {
        return false;
      }

      const status = getCardProgressStatus(card, progressMap);
      if (statusFilter === 'mastered' && status !== 'mastered') return false;
      if (statusFilter === 'review' && status !== 'review') return false;
      return true;
    });

    setDeckOrder(filtered);
    setCurrentIdx(0);
    setIsFlipped(false);
  }, [allCards, levelFilter, statusFilter]);

  const activeCard = deckOrder[currentIdx] ?? null;
  const activeStatus = activeCard ? getCardProgressStatus(activeCard, progressMap) : undefined;

  const stats = useMemo(() => {
    let mastered = 0;
    let review = 0;
    for (const card of allCards) {
      const st = getCardProgressStatus(card, progressMap);
      if (st === 'mastered') mastered += 1;
      else if (st === 'review') review += 1;
    }
    return {
      total: allCards.length,
      mastered,
      review,
    };
  }, [allCards, progressMap]);

  const handleSpeak = useCallback(
    (text: string, target: 'word' | 'example') => {
      if (!text.trim()) return;
      speak(text, {
        tag: `flashcard-${target}`,
        rate: playbackSpeed,
      });
    },
    [playbackSpeed, speak]
  );

  const persistProgressToSupabase = useCallback(
    async (hanzi: string, status: CardStatus) => {
      if (!user) return;
      const supabase = getBrowserSupabaseClient();
      if (!supabase) return;

      try {
        const { error } = await supabase
          .from('user_flashcard_progress')
          .upsert(
            {
              user_id: user.id,
              hanzi,
              status,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'user_id,hanzi' }
          );

        if (error) {
          const msg = (error.message || '').toLowerCase();
          if (msg.includes('updated_at')) {
            await supabase
              .from('user_flashcard_progress')
              .upsert({ user_id: user.id, hanzi, status }, { onConflict: 'user_id,hanzi' });
          } else {
            const { data: existing } = await supabase
              .from('user_flashcard_progress')
              .select('id')
              .eq('user_id', user.id)
              .eq('hanzi', hanzi)
              .maybeSingle();
            if (existing?.id) {
              await supabase
                .from('user_flashcard_progress')
                .update({ status })
                .eq('id', existing.id);
            } else {
              await supabase
                .from('user_flashcard_progress')
                .insert({ user_id: user.id, hanzi, status });
            }
          }
        }
      } catch {
        // Ignore transient sync failures without blocking card flow
      }
    },
    [user]
  );

  const handleMarkStatus = (status: CardStatus) => {
    if (!activeCard) return;
    const hanziKey = activeCard.hanzi.trim();
    const nextMap: Record<string, CardStatus> = {
      ...progressMap,
      [hanziKey]: status,
    };
    setProgressMap(nextMap);
    if (!user) {
      writeProgress(nextMap);
    } else {
      void persistProgressToSupabase(hanziKey, status);
    }

    // Advance automatically to next card for smooth study flow
    if (statusFilter === 'all' && currentIdx < deckOrder.length - 1) {
      setIsFlipped(false);
      setCurrentIdx((prev) => prev + 1);
    } else if (statusFilter !== 'all' && status !== statusFilter) {
      setDeckOrder((prev) => {
        const nextDeck = prev.filter((c) => c.hanzi.trim() !== hanziKey);
        setCurrentIdx((idx) => (idx >= nextDeck.length ? Math.max(0, nextDeck.length - 1) : idx));
        return nextDeck;
      });
      setIsFlipped(false);
    }
  };

  const handleShuffleDeck = () => {
    setDeckOrder((prev) => shuffleFisherYates(prev));
    setCurrentIdx(0);
    setIsFlipped(false);
  };

  const handleResetProgress = async () => {
    setProgressMap({});
    setStatusFilter('all');
    if (!user) {
      writeProgress({});
      return;
    }
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;
    try {
      await supabase.from('user_flashcard_progress').delete().eq('user_id', user.id);
    } catch {
      // Ignore cleanup errors
    }
  };

  const handlePrev = useCallback(() => {
    setIsFlipped(false);
    setCurrentIdx((prev) => Math.max(0, prev - 1));
  }, []);

  const handleNext = useCallback(() => {
    setIsFlipped(false);
    setCurrentIdx((prev) => Math.min(Math.max(0, deckOrder.length - 1), prev + 1));
  }, [deckOrder.length]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLButtonElement ||
        e.target instanceof HTMLAnchorElement
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsFlipped((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePrev, handleNext]);

  return (
    <div
      className="mx-auto max-w-6xl space-y-6 px-4 py-6 pb-24 sm:px-6 sm:py-8 sm:pb-12 lg:px-8"
      style={{
        paddingLeft: 'max(1rem, env(safe-area-inset-left))',
        paddingRight: 'max(1rem, env(safe-area-inset-right))',
      }}
    >
      {/* Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-5">
        <div className="space-y-1.5">
          <Link
            href="/"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D4AF37]/60 bg-[#0F294A] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0A1D36] whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4 text-[#D4AF37]" />
            <span>Quay lại trang chủ</span>
          </Link>
          <h1 className="font-display pt-1 text-2xl font-bold text-[var(--text-ink)] sm:text-3xl">
            Flashcard Từ Vựng Tương Tác
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Lật thẻ 3D ghi nhớ Chữ Hán, Pinyin, Âm Hán Việt và nghe phát âm chuẩn Bắc Kinh.
          </p>
        </div>

        <div className="flex flex-col items-start gap-2 sm:items-end">
          <PlaybackSpeedControl />
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
            <span className="font-mono-tabular font-semibold text-[var(--text-ink)]">
              {stats.total} thẻ
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular font-semibold text-[#0F766E] dark:text-[#2DD4BF]">
              {stats.mastered} đã thuộc
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular font-semibold text-[#B45309] dark:text-[#D4AF37]">
              {stats.review} cần ôn lại
            </span>
          </div>
        </div>
      </header>

      {/* Filter & Shuffle Controls */}
      <section className="flex flex-col gap-3 rounded-2xl border border-[#D4AF37]/45 bg-[var(--bg-surface)] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: 'Tất cả' },
              { id: 1, label: 'HSK 1' },
              { id: 2, label: 'HSK 2' },
              { id: 3, label: 'HSK 3' },
              { id: 4, label: 'HSK 4' },
              { id: 5, label: 'HSK 5' },
              { id: 6, label: 'HSK 6' },
            ] as ReadonlyArray<{ id: LevelFilter; label: string }>
          ).map((item) => {
            const active = levelFilter === item.id;
            return (
              <button
                key={String(item.id)}
                type="button"
                onClick={() => setLevelFilter(item.id)}
                className={`min-h-[40px] rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1">
            {(
              [
                { id: 'all', label: 'Tất cả' },
                { id: 'review', label: 'Cần ôn' },
                { id: 'mastered', label: 'Đã thuộc' },
              ] as ReadonlyArray<{ id: StatusFilter; label: string }>
            ).map((st) => {
              const active = statusFilter === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStatusFilter(st.id)}
                  className={`min-h-[34px] rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#0F294A] text-white'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                  }`}
                >
                  {st.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={deckOrder.length < 2}
            onClick={handleShuffleDeck}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D4AF37]/65 bg-[var(--bg-canvas)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-ink)] transition-colors hover:border-[#D4AF37] hover:bg-[var(--bg-subtle)] disabled:opacity-45 whitespace-nowrap cursor-pointer"
          >
            <Shuffle className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span>Xáo trộn thẻ</span>
          </button>

          {(stats.mastered > 0 || stats.review > 0) && (
            <button
              type="button"
              onClick={handleResetProgress}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-ink)] whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Đặt lại tiến độ</span>
            </button>
          )}
        </div>
      </section>

      {/* Main 3D Flashcard Stage */}
      {!activeCard ? (
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center">
          <Layers className="mx-auto h-9 w-9 text-[#D4AF37]" />
          <h2 className="font-display mt-3 text-lg font-bold text-[var(--text-ink)]">
            Không có thẻ nào trong bộ lọc hiện tại
          </h2>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Hãy chuyển sang &ldquo;Tất cả&rdquo; hoặc chọn cấp độ HSK khác để tiếp tục ôn tập.
          </p>
          <button
            type="button"
            onClick={() => {
              setLevelFilter('all');
              setStatusFilter('all');
            }}
            className="mt-4 min-h-[44px] rounded-xl border border-[#D4AF37]/70 bg-[#0F294A] px-5 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            Xem toàn bộ thẻ
          </button>
        </div>
      ) : (
        <div className="mx-auto max-w-2xl space-y-4">
          {!authLoading && !user && (
            <div className="flex justify-end">
              <Link
                href="/dang-nhap"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B45309] underline-offset-4 hover:underline dark:text-[#D4AF37]"
              >
                <LogIn className="h-3.5 w-3.5 shrink-0" />
                <span>Đăng nhập để lưu tiến độ học tập vĩnh viễn trên mọi thiết bị</span>
              </Link>
            </div>
          )}

          {/* Card Progress Bar */}
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span className="font-mono-tabular font-semibold text-[var(--text-ink)]">
              Thẻ {currentIdx + 1} / {deckOrder.length}
            </span>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-[#0F294A] dark:text-[#D4AF37]">
                HSK {activeCard.hsk_level}
              </span>
              {activeStatus && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      activeStatus === 'mastered'
                        ? 'font-semibold text-[#0F766E] dark:text-[#2DD4BF]'
                        : 'font-semibold text-[#B45309] dark:text-[#D4AF37]'
                    }
                  >
                    {activeStatus === 'mastered' ? 'Đã thuộc' : 'Cần ôn lại'}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
            <div
              className="h-full rounded-full bg-[#D4AF37] transition-all duration-200"
              style={{ width: `${Math.round(((currentIdx + 1) / deckOrder.length) * 100)}%` }}
            />
          </div>

          {/* Interactive 3D Flip Card */}
          <div className="perspective-1000">
            <div
              role="button"
              tabIndex={0}
              aria-label={
                isFlipped
                  ? `Mặt sau thẻ ${activeCard.hanzi}. Nhấn để lật về mặt trước`
                  : `Mặt trước thẻ ${activeCard.hanzi}. Nhấn để lật xem Pinyin và nghĩa`
              }
              onClick={() => setIsFlipped((prev) => !prev)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  setIsFlipped((prev) => !prev);
                }
              }}
              className={`preserve-3d grid w-full cursor-pointer transition-transform duration-500 ${
                isFlipped ? 'rotate-y-180' : ''
              }`}
            >
              {/* FRONT FACE */}
              <div className="backface-hidden col-start-1 row-start-1 flex min-h-[340px] flex-col items-center justify-between rounded-2xl border-2 border-[#D4AF37]/75 bg-[var(--bg-surface)] p-6 shadow-sm sm:min-h-[380px] sm:p-8">
                <div className="flex w-full items-center justify-between text-xs text-[var(--text-muted)]">
                  <span>Mặt trước · HSK {activeCard.hsk_level}</span>
                  <span className="inline-flex items-center gap-1 font-medium text-[#B45309] dark:text-[#D4AF37]">
                    <RotateCw className="h-3.5 w-3.5" />
                    <span>Chạm để lật thẻ</span>
                  </span>
                </div>

                <div className="my-auto flex flex-col items-center py-6 text-center">
                  <span className="font-hanzi text-6xl font-semibold tracking-wide text-[#0F294A] dark:text-[#FAF8F5] sm:text-7xl">
                    {activeCard.hanzi}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSpeak(activeCard.hanzi, 'word');
                    }}
                    className={`mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-5 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                      isActive && activeTag === 'flashcard-word'
                        ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0F294A]'
                        : 'border-[#D4AF37]/70 bg-[#0F294A] text-white hover:bg-[#0A1D36]'
                    }`}
                  >
                    <SpeakerWaveIcon
                      active={isPlaying && activeTag === 'flashcard-word'}
                      loading={isLoading && activeTag === 'flashcard-word'}
                      className={`h-4 w-4 ${
                        isActive && activeTag === 'flashcard-word'
                          ? 'text-[#0F294A]'
                          : 'text-[#D4AF37]'
                      }`}
                    />
                    <span>
                      {isLoading && activeTag === 'flashcard-word'
                        ? 'Đang tải giọng Bắc Kinh...'
                        : `Nghe phát âm (${playbackSpeed}x)`}
                    </span>
                  </button>
                </div>

                <p className="text-xs text-[var(--text-muted)]">
                  Gợi ý: Nhấn phím Space hoặc chạm vào thẻ để xem Pinyin &amp; câu ví dụ
                </p>
              </div>

              {/* BACK FACE */}
              <div className="backface-hidden rotate-y-180 col-start-1 row-start-1 flex min-h-[340px] flex-col justify-between rounded-2xl border-2 border-[#D4AF37] bg-[#FAF8F5] p-6 shadow-sm dark:bg-[#171A21] sm:min-h-[380px] sm:p-8">
                <div className="flex w-full items-center justify-between text-xs text-[var(--text-muted)]">
                  <span>Mặt sau · Chi tiết từ vựng</span>
                  <span className="inline-flex items-center gap-1 font-medium text-[#B45309] dark:text-[#D4AF37]">
                    <RotateCw className="h-3.5 w-3.5" />
                    <span>Chạm để lật lại</span>
                  </span>
                </div>

                <div className="my-auto space-y-4 py-2 text-center">
                  <div>
                    <div className="flex flex-wrap items-baseline justify-center gap-3">
                      <span className="font-hanzi text-3xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                        {activeCard.hanzi}
                      </span>
                      <span className="text-xl font-bold text-[#B45309] dark:text-[#D4AF37]">
                        {activeCard.pinyin}
                      </span>
                    </div>
                    {activeCard.han_viet && (
                      <p className="mt-1 text-xs font-semibold text-[var(--text-muted)]">
                        Âm Hán Việt: {activeCard.han_viet}
                      </p>
                    )}
                    <p className="mt-2 font-display text-xl font-bold text-[var(--text-ink)] sm:text-2xl">
                      {activeCard.meaning}
                    </p>
                  </div>

                  {activeCard.example_sentence && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="rounded-xl border border-[#D4AF37]/45 bg-[var(--bg-surface)] p-4 text-left"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <p className="font-hanzi text-base font-semibold text-[var(--text-ink)] sm:text-lg">
                            {activeCard.example_sentence}
                          </p>
                          {activeCard.example_pinyin && (
                            <p className="text-xs font-medium text-[#B45309] dark:text-[#D4AF37]">
                              {activeCard.example_pinyin}
                            </p>
                          )}
                          {activeCard.example_meaning && (
                            <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                              {activeCard.example_meaning}
                            </p>
                          )}
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSpeak(activeCard.example_sentence, 'example');
                            }}
                            aria-label="Nghe câu ví dụ"
                            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                              isActive && activeTag === 'flashcard-example'
                                ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0F294A]'
                                : 'border-[#D4AF37]/60 bg-[#0F294A] text-white hover:bg-[#0A1D36]'
                            }`}
                          >
                            <SpeakerWaveIcon
                              active={isPlaying && activeTag === 'flashcard-example'}
                              loading={isLoading && activeTag === 'flashcard-example'}
                              className={`h-4 w-4 ${
                                isActive && activeTag === 'flashcard-example'
                                  ? 'text-[#0F294A]'
                                  : 'text-[#D4AF37]'
                              }`}
                            />
                            <span className="hidden sm:inline">
                              {isLoading && activeTag === 'flashcard-example'
                                ? 'Đang tải...'
                                : isPlaying && activeTag === 'flashcard-example'
                                ? 'Đang đọc'
                                : 'Nghe câu'}
                            </span>
                          </button>

                          {isActive && activeTag === 'flashcard-example' && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                stop();
                              }}
                              aria-label="Dừng đọc câu ví dụ"
                              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#D4AF37] bg-[var(--bg-canvas)] px-2.5 py-2 text-xs font-semibold text-[#0F294A] dark:text-[#D4AF37] cursor-pointer"
                            >
                              <Square className="h-3.5 w-3.5 fill-current" />
                              <span className="hidden sm:inline">Dừng</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSpeak(activeCard.hanzi, 'word');
                    }}
                    className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-semibold text-[#0F294A] hover:underline dark:text-[#D4AF37] cursor-pointer"
                  >
                    <SpeakerWaveIcon
                      active={isPlaying && activeTag === 'flashcard-word'}
                      loading={isLoading && activeTag === 'flashcard-word'}
                      className="h-3.5 w-3.5"
                    />
                    <span>Đọc lại từ vựng ({playbackSpeed}x)</span>
                  </button>

                  <span aria-hidden="true" className="text-xs text-[var(--text-muted)]">
                    ·
                  </span>

                  <Link
                    href={`/luyen-phat-am?text=${encodeURIComponent(
                      activeCard.example_sentence || activeCard.hanzi
                    )}`}
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4AF37]/70 bg-[var(--bg-surface)] px-3 py-1 text-xs font-semibold text-[#0F294A] transition-colors hover:border-[#D4AF37] hover:bg-[var(--bg-subtle)] dark:text-[#FAF8F5]"
                  >
                    <Mic className="h-3.5 w-3.5 text-[#D4AF37]" />
                    <span>Luyện nói &amp; Chấm điểm</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* Mastery Actions + Navigation */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center">
              <button
                type="button"
                onClick={() => handleMarkStatus('review')}
                className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  activeStatus === 'review'
                    ? 'border-[#D4AF37] bg-[#FFFBEB] text-[#B45309] dark:bg-[#2A2212] dark:text-[#FCD34D]'
                    : 'border-[#D4AF37]/60 bg-[var(--bg-surface)] text-[var(--text-ink)] hover:bg-[#FFFBEB] dark:hover:bg-[#2A2212]'
                }`}
              >
                <RotateCcw className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>Cần ôn lại</span>
              </button>

              <button
                type="button"
                onClick={() => handleMarkStatus('mastered')}
                className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  activeStatus === 'mastered'
                    ? 'border-[#0F766E] bg-[#0F766E] text-white'
                    : 'border-[#0F766E]/45 bg-[#F0FDFA] text-[#0F766E] hover:bg-[#CCFBF1] dark:border-[#2DD4BF]/40 dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]'
                }`}
              >
                <Check className="h-3.5 w-3.5" />
                <span>Đã thuộc</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center">
              <button
                type="button"
                aria-expanded={phoneticDrawerOpen}
                onClick={() => setPhoneticDrawerOpen((prev) => !prev)}
                className={`col-span-2 inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  phoneticDrawerOpen
                    ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0F294A]'
                    : 'border-[#D4AF37]/75 bg-[var(--bg-surface)] text-[#0F294A] hover:border-[#D4AF37] hover:bg-[var(--bg-subtle)] dark:text-[#FAF8F5]'
                }`}
              >
                <Mic className={`h-3.5 w-3.5 ${phoneticDrawerOpen ? 'text-[#0F294A]' : 'text-[#D4AF37]'}`} />
                <span>{phoneticDrawerOpen ? 'Thu gọn Luyện đọc AI' : 'Luyện đọc & Chấm ngữ âm (AI)'}</span>
              </button>

              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={handlePrev}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Thẻ trước</span>
              </button>

              <button
                type="button"
                disabled={currentIdx >= deckOrder.length - 1}
                onClick={handleNext}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#D4AF37]/65 bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A1D36] disabled:opacity-40 cursor-pointer"
              >
                <span>Thẻ tiếp theo</span>
                <ChevronRight className="h-4 w-4 text-[#D4AF37]" />
              </button>
            </div>
          </div>

          {/* Inline Beijing Phonetic Analyzer Drawer */}
          {phoneticDrawerOpen && (
            <div className="space-y-3 pt-2">
              {activeCard.example_sentence && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D4AF37]/45 bg-[var(--bg-surface)] px-3.5 py-2.5">
                  <span className="text-xs font-semibold text-[var(--text-muted)]">
                    Chọn nội dung thu âm chấm điểm:
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPhoneticTargetMode('word')}
                      className={`min-h-[36px] rounded-lg border px-3 py-1 text-xs font-bold transition-colors cursor-pointer ${
                        phoneticTargetMode === 'word'
                          ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)]'
                      }`}
                    >
                      Từ vựng ({activeCard.hanzi})
                    </button>
                    <button
                      type="button"
                      onClick={() => setPhoneticTargetMode('example')}
                      className={`min-h-[36px] rounded-lg border px-3 py-1 text-xs font-bold transition-colors cursor-pointer ${
                        phoneticTargetMode === 'example'
                          ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)]'
                      }`}
                    >
                      Câu ví dụ
                    </button>
                  </div>
                </div>
              )}

              <BeijingPhoneticRecorder
                targetSentence={
                  phoneticTargetMode === 'example' && activeCard.example_sentence
                    ? activeCard.example_sentence
                    : activeCard.hanzi
                }
                targetPinyin={
                  phoneticTargetMode === 'example' && activeCard.example_sentence
                    ? activeCard.example_pinyin || undefined
                    : activeCard.pinyin
                }
                meaning={
                  phoneticTargetMode === 'example' && activeCard.example_sentence
                    ? activeCard.example_meaning || activeCard.meaning
                    : activeCard.meaning
                }
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
