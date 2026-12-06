'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Eye, EyeOff, Shuffle, Volume2 } from 'lucide-react';
import type { Lesson, PlaybackSpeed } from '@/lib/types';
import { playVocabAudio } from '@/lib/vocabAudio';
import {
  PHONETICS_RULE_CARDS,
  WRITING_RULE_CARDS,
  extractGrammarRulesFromLessons,
  shuffleArray,
  type RuleCard,
  type RuleCategory,
} from '@/lib/practiceUtils';

interface RuleCardsTabProps {
  targetLessons: Lesson[];
  allPublishedLessons: Lesson[];
  playbackSpeed: PlaybackSpeed;
}

const MASTERED_STORAGE_KEY = 'hanngu_mastered_rules_v1';

type GroupFilter = 'all' | RuleCategory;

const GROUP_LABEL: Record<GroupFilter, string> = {
  all: 'Tất cả (3 nhóm)',
  grammar: 'Ngữ pháp theo bài',
  phonetics: 'Biến điệu & Phát âm',
  writing: 'Quy tắc viết chữ Hán',
};

const CATEGORY_NAME: Record<RuleCategory, string> = {
  grammar: 'Ngữ pháp theo bài',
  phonetics: 'Biến điệu & Phát âm',
  writing: 'Quy tắc viết chữ Hán',
};

export function RuleCardsTab({
  targetLessons,
  allPublishedLessons,
  playbackSpeed,
}: RuleCardsTabProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [groupFilter, setGroupFilter] = useState<GroupFilter>('all');
  const [selfTestMode, setSelfTestMode] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [masteredIds, setMasteredIds] = useState<Record<string, boolean>>({});
  const [hideMastered, setHideMastered] = useState(false);
  const [speakingCardId, setSpeakingCardId] = useState<string | null>(null);
  const [shuffleSeed, setShuffleSeed] = useState(0);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(MASTERED_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Record<string, boolean>;
        if (parsed && typeof parsed === 'object') {
          setMasteredIds(parsed);
        }
      }
    } catch {
      // Ignore storage failures
    }
  }, []);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const grammarCards = useMemo(() => {
    const primary = extractGrammarRulesFromLessons(targetLessons);
    if (primary.length > 0) return primary;
    return extractGrammarRulesFromLessons(allPublishedLessons);
  }, [targetLessons, allPublishedLessons]);

  const allCards = useMemo<RuleCard[]>(
    () => [...grammarCards, ...PHONETICS_RULE_CARDS, ...WRITING_RULE_CARDS],
    [grammarCards]
  );

  const visibleCards = useMemo(() => {
    const byGroup =
      groupFilter === 'all'
        ? allCards
        : allCards.filter((c) => c.category === groupFilter);
    const filtered = hideMastered ? byGroup.filter((c) => !masteredIds[c.id]) : byGroup;
    return shuffleSeed > 0 ? shuffleArray(filtered) : filtered;
  }, [allCards, groupFilter, hideMastered, masteredIds, shuffleSeed]);

  const toggleMastered = (id: string) => {
    setMasteredIds((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        window.localStorage.setItem(MASTERED_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage failures
      }
      return next;
    });
  };

  const toggleReveal = (id: string) => {
    if (!selfTestMode) return;
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleToggleSelfTest = () => {
    setSelfTestMode((prev) => !prev);
    setRevealedIds({});
  };

  const masteredCount = allCards.filter((c) => Boolean(masteredIds[c.id])).length;

  return (
    <div className="space-y-4">
      {/* Toolbar: Group Tabs + Self-Test + Shuffle */}
      <div className="flex flex-col gap-3 border-b border-[var(--border-hairline)] pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="group"
            aria-label="Nhóm quy tắc"
            className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1"
          >
            {(['all', 'grammar', 'phonetics', 'writing'] as GroupFilter[]).map((grp) => {
              const active = groupFilter === grp;
              const count =
                grp === 'all'
                  ? allCards.length
                  : allCards.filter((c) => c.category === grp).length;
              return (
                <button
                  key={grp}
                  type="button"
                  onClick={() => setGroupFilter(grp)}
                  className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-seal)] text-white shadow-xs'
                      : 'text-[var(--text-muted)] hover:bg-[var(--bg-surface)]/70 hover:text-[var(--text-ink)]'
                  }`}
                >
                  {GROUP_LABEL[grp]}{' '}
                  <span className="font-mono-tabular opacity-80">({count})</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
            <span className="font-mono-tabular">
              Đã thuộc:{' '}
              <strong className="text-[var(--accent-jade)]">
                {masteredCount} / {allCards.length}
              </strong>{' '}
              thẻ
            </span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setHideMastered((prev) => !prev)}
              className="font-semibold text-[var(--accent-seal)] hover:underline cursor-pointer"
            >
              {hideMastered ? 'Hiện cả thẻ đã thuộc' : 'Chỉ xem thẻ chưa thuộc'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggleSelfTest}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selfTestMode
                  ? 'border-[var(--accent-seal)] bg-[var(--accent-seal)] text-white'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              {selfTestMode ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              <span>Chế độ tự kiểm tra</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setRevealedIds({});
                setShuffleSeed((prev) => prev + 1);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Shuffle className="h-3.5 w-3.5 text-[var(--accent-seal)]" />
              <span>Trộn ngẫu nhiên</span>
            </button>
          </div>
        </div>
      </div>

      {/* Cards Grid */}
      {visibleCards.length === 0 ? (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-6 text-center text-sm text-[var(--text-muted)]">
          {hideMastered
            ? 'Bạn đã đánh dấu thuộc hết các thẻ trong nhóm này!'
            : 'Chưa có thẻ quy tắc nào trong nhóm đang chọn.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {visibleCards.map((card) => {
            const isMastered = Boolean(masteredIds[card.id]);
            const isAnswerVisible = !selfTestMode || Boolean(revealedIds[card.id]);

            return (
              <article
                key={card.id}
                onClick={() => toggleReveal(card.id)}
                className={`flex flex-col justify-between rounded-2xl border p-5 transition-colors ${
                  selfTestMode ? 'cursor-pointer' : ''
                } ${
                  isMastered
                    ? 'border-[#0F766E]/40 bg-[#F0FDFA]/50 dark:border-[#2DD4BF]/35 dark:bg-[#0F766E]/10'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
                }`}
              >
                <div className="space-y-3">
                  {/* Unboxed inline metadata */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-[var(--accent-seal)]">
                        {CATEGORY_NAME[card.category]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{card.sourceLabel}</span>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleMastered(card.id);
                      }}
                      className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isMastered
                          ? 'border-[#0F766E] bg-[#0F766E] text-white dark:border-[#2DD4BF] dark:bg-[#0F766E]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>{isMastered ? 'Đã thuộc' : 'Đánh dấu thuộc'}</span>
                    </button>
                  </div>

                  <h3 className="font-display text-base font-bold text-[var(--text-ink)] sm:text-lg">
                    {card.title}
                  </h3>

                  {isAnswerVisible ? (
                    <div className="space-y-2.5">
                      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs font-semibold text-[var(--accent-seal)]">
                        {card.formula}
                      </div>
                      <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                        {card.explanation}
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-5 text-center text-xs text-[var(--text-muted)]">
                      Tự nhẩm công thức & cách dùng của quy tắc này, sau đó{' '}
                      <strong className="font-semibold text-[var(--accent-seal)]">
                        chạm vào thẻ để lật đáp án
                      </strong>
                      .
                    </div>
                  )}
                </div>

                {/* Example + Mandarin Speaker */}
                {card.exampleHanzi && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-3.5">
                    <div className="min-w-0">
                      <p className="font-hanzi text-xl font-semibold text-[var(--text-ink)]">
                        {card.exampleHanzi}
                      </p>
                      {(card.examplePinyin || card.exampleMeaning) && isAnswerVisible && (
                        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                          {card.examplePinyin ? `${card.examplePinyin} · ` : ''}
                          {card.exampleMeaning}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        playVocabAudio({
                          hanzi: card.exampleHanzi,
                          rate: playbackSpeed,
                          audioRef,
                          onStart: () => setSpeakingCardId(card.id),
                          onEnd: () => setSpeakingCardId(null),
                        });
                      }}
                      aria-label={`Nghe ví dụ ${card.exampleHanzi}`}
                      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        speakingCardId === card.id
                          ? 'border-[var(--accent-seal)] bg-[var(--accent-seal)] text-white'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]'
                      }`}
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>Nghe ví dụ</span>
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
