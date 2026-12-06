'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, RotateCcw, Volume2, X } from 'lucide-react';
import type { PlaybackSpeed, VocabItem } from '@/lib/types';
import { playVocabAudio } from '@/lib/vocabAudio';
import { shuffleArray } from '@/lib/practiceUtils';

interface WordMatchTabProps {
  vocabList: VocabItem[];
  playbackSpeed: PlaybackSpeed;
}

interface MatchPair {
  pairId: number;
  item: VocabItem;
}

interface RoundState {
  leftCards: MatchPair[];
  rightCards: MatchPair[];
  usedKeys: string[];
}

function createMatchRound(pool: VocabItem[], previousKeys: string[] = []): RoundState {
  const valid = pool.filter((v) => v.hanzi.trim() && v.meaning.trim());
  const targetCount = Math.min(6, valid.length);
  if (targetCount < 2) {
    return { leftCards: [], rightCards: [], usedKeys: [] };
  }

  // Prefer words not used in the immediate previous round when pool has > 6 words
  const prevSet = new Set(previousKeys);
  const unseen = shuffleArray(valid.filter((v) => !prevSet.has(v.hanzi.trim())));
  const seen = shuffleArray(valid.filter((v) => prevSet.has(v.hanzi.trim())));
  const selected = [...unseen, ...seen].slice(0, targetCount);

  const pairs: MatchPair[] = selected.map((item, idx) => ({
    pairId: idx,
    item,
  }));

  return {
    leftCards: shuffleArray(pairs),
    rightCards: shuffleArray(pairs),
    usedKeys: selected.map((v) => v.hanzi.trim()),
  };
}

export function WordMatchTab({ vocabList, playbackSpeed }: WordMatchTabProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mismatchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [round, setRound] = useState<RoundState>(() => createMatchRound(vocabList));
  const [selectedLeftId, setSelectedLeftId] = useState<number | null>(null);
  const [selectedRightId, setSelectedRightId] = useState<number | null>(null);
  const [matchedIds, setMatchedIds] = useState<number[]>([]);
  const [mismatchPair, setMismatchPair] = useState<{ left: number; right: number } | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [speakingId, setSpeakingId] = useState<number | null>(null);

  useEffect(() => {
    if (mismatchTimerRef.current) clearTimeout(mismatchTimerRef.current);
    setRound(createMatchRound(vocabList));
    setSelectedLeftId(null);
    setSelectedRightId(null);
    setMatchedIds([]);
    setMismatchPair(null);
    setMistakes(0);
  }, [vocabList]);

  useEffect(() => {
    return () => {
      if (mismatchTimerRef.current) clearTimeout(mismatchTimerRef.current);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const handleNewRound = () => {
    if (mismatchTimerRef.current) clearTimeout(mismatchTimerRef.current);
    setRound((prev) => createMatchRound(vocabList, prev.usedKeys));
    setSelectedLeftId(null);
    setSelectedRightId(null);
    setMatchedIds([]);
    setMismatchPair(null);
    setMistakes(0);
  };

  if (round.leftCards.length < 2) {
    return (
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-6 text-center text-sm text-[var(--text-muted)]">
        Cần ít nhất 2 từ vựng có đủ Chữ Hán và Nghĩa tiếng Việt để chơi Ghép từ.
      </div>
    );
  }

  const isCompleted = matchedIds.length === round.leftCards.length;

  const evaluatePair = (leftId: number, rightId: number) => {
    if (leftId === rightId) {
      setMatchedIds((prev) => (prev.includes(leftId) ? prev : [...prev, leftId]));
      setSelectedLeftId(null);
      setSelectedRightId(null);
      return;
    }

    setMistakes((prev) => prev + 1);
    setMismatchPair({ left: leftId, right: rightId });
    mismatchTimerRef.current = setTimeout(() => {
      setMismatchPair(null);
      setSelectedLeftId(null);
      setSelectedRightId(null);
    }, 550);
  };

  const handleSelectLeft = (pairId: number) => {
    if (mismatchPair || matchedIds.includes(pairId)) return;
    if (selectedLeftId === pairId) {
      setSelectedLeftId(null);
      return;
    }
    setSelectedLeftId(pairId);
    if (selectedRightId !== null) {
      evaluatePair(pairId, selectedRightId);
    }
  };

  const handleSelectRight = (pairId: number) => {
    if (mismatchPair || matchedIds.includes(pairId)) return;
    if (selectedRightId === pairId) {
      setSelectedRightId(null);
      return;
    }
    setSelectedRightId(pairId);
    if (selectedLeftId !== null) {
      evaluatePair(selectedLeftId, pairId);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-[var(--text-ink)]">
            Ghép {round.leftCards.length} cặp từ ngẫu nhiên
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">
            Đã nối:{' '}
            <strong className="text-[var(--accent-jade)]">
              {matchedIds.length} / {round.leftCards.length}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">
            Nhầm: <strong className="text-[var(--text-ink)]">{mistakes}</strong>
          </span>
        </div>

        <button
          type="button"
          onClick={handleNewRound}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5 text-[var(--accent-seal)]" />
          <span>Ván mới</span>
        </button>
      </div>

      {/* 2 Independent Columns */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-5">
        {/* Left Column: Hanzi + Speaker */}
        <div className="space-y-2.5">
          <p className="text-xs font-semibold text-[var(--text-muted)]">
            Cột 1 · Chữ Hán & Phát âm
          </p>
          {round.leftCards.map((card) => {
            const isMatched = matchedIds.includes(card.pairId);
            const isSelected = selectedLeftId === card.pairId;
            const isWrong = mismatchPair?.left === card.pairId;

            let cardStyle =
              'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-ink)] hover:bg-[var(--bg-canvas)]';
            if (isMatched) {
              cardStyle =
                'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] dark:border-[#2DD4BF] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]';
            } else if (isWrong) {
              cardStyle =
                'border-[#B91C1C] bg-[#FEF2F2] text-[#991B1B] dark:border-[#EF4444] dark:bg-[#991B1B]/20 dark:text-[#FCA5A5]';
            } else if (isSelected) {
              cardStyle =
                'border-[var(--accent-seal)] bg-[var(--bg-canvas)] text-[var(--accent-seal)] ring-1 ring-[var(--accent-seal)]/30';
            }

            return (
              <div
                key={`left-${card.pairId}`}
                className={`flex min-h-[54px] items-center justify-between gap-2 rounded-xl border px-3 py-2 transition-colors ${cardStyle}`}
              >
                <button
                  type="button"
                  disabled={isMatched}
                  onClick={() => handleSelectLeft(card.pairId)}
                  className="flex min-h-[40px] flex-1 items-center gap-2 text-left cursor-pointer disabled:cursor-default"
                >
                  <span className="font-hanzi text-xl font-semibold">{card.item.hanzi}</span>
                  {isMatched && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium">
                      <Check className="h-3.5 w-3.5" />
                      <span>Đúng</span>
                    </span>
                  )}
                  {isWrong && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium">
                      <X className="h-3.5 w-3.5" />
                      <span>Chưa khớp</span>
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    playVocabAudio({
                      hanzi: card.item.hanzi,
                      audioUrl: card.item.audio_url,
                      rate: playbackSpeed,
                      audioRef,
                      onStart: () => setSpeakingId(card.pairId),
                      onEnd: () => setSpeakingId(null),
                    });
                  }}
                  aria-label={`Nghe phát âm ${card.item.hanzi}`}
                  className={`flex h-10 w-10 items-center justify-center rounded-lg border transition-colors shrink-0 cursor-pointer ${
                    speakingId === card.pairId
                      ? 'border-[var(--accent-seal)] bg-[var(--accent-seal)] text-white'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  <Volume2 className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Right Column: Vietnamese Meaning */}
        <div className="space-y-2.5">
          <p className="text-xs font-semibold text-[var(--text-muted)]">
            Cột 2 · Nghĩa tiếng Việt
          </p>
          {round.rightCards.map((card) => {
            const isMatched = matchedIds.includes(card.pairId);
            const isSelected = selectedRightId === card.pairId;
            const isWrong = mismatchPair?.right === card.pairId;

            let cardStyle =
              'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-ink)] hover:bg-[var(--bg-canvas)]';
            if (isMatched) {
              cardStyle =
                'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] dark:border-[#2DD4BF] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]';
            } else if (isWrong) {
              cardStyle =
                'border-[#B91C1C] bg-[#FEF2F2] text-[#991B1B] dark:border-[#EF4444] dark:bg-[#991B1B]/20 dark:text-[#FCA5A5]';
            } else if (isSelected) {
              cardStyle =
                'border-[var(--accent-seal)] bg-[var(--bg-canvas)] text-[var(--accent-seal)] ring-1 ring-[var(--accent-seal)]/30';
            }

            return (
              <button
                key={`right-${card.pairId}`}
                type="button"
                disabled={isMatched}
                onClick={() => handleSelectRight(card.pairId)}
                className={`flex min-h-[54px] w-full items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-left text-sm font-medium transition-colors cursor-pointer disabled:cursor-default ${cardStyle}`}
              >
                <span>{card.item.meaning}</span>
                {isMatched && <Check className="h-4 w-4 shrink-0" />}
                {isWrong && <X className="h-4 w-4 shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>

      {isCompleted && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#0F766E]/30 bg-[#F0FDFA] p-4 text-xs text-[#0F766E] dark:border-[#2DD4BF]/35 dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]"
        >
          <div>
            <strong className="font-semibold">
              Hoàn thành ván ghép {round.leftCards.length} cặp từ!
            </strong>{' '}
            Số lần chọn nhầm: <span className="font-mono-tabular font-semibold">{mistakes}</span>.
            Bấm &ldquo;Ván mới&rdquo; để bốc bộ từ khác.
          </div>
          <button
            type="button"
            onClick={handleNewRound}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[var(--accent-seal)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-seal-hover)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Ván mới</span>
          </button>
        </div>
      )}
    </div>
  );
}
