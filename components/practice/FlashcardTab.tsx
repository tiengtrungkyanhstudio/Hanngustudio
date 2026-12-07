'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, ChevronLeft, ChevronRight, Shuffle, Volume2 } from 'lucide-react';
import { sanitizeMediaUrl, type PlaybackSpeed, type VocabItem } from '@/lib/types';
import { playVocabAudio } from '@/lib/vocabAudio';
import { shuffleArray } from '@/lib/practiceUtils';

interface FlashcardTabProps {
  vocabList: VocabItem[];
  lessonLabel: string;
  playbackSpeed: PlaybackSpeed;
}

export function FlashcardTab({ vocabList, lessonLabel, playbackSpeed }: FlashcardTabProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [cards, setCards] = useState<VocabItem[]>(() => [...vocabList]);
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isSwapped, setIsSwapped] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [failedImg, setFailedImg] = useState<Record<number, boolean>>({});

  useEffect(() => {
    setCards([...vocabList]);
    setCardIndex(0);
    setIsFlipped(false);
    setFailedImg({});
  }, [vocabList]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  if (cards.length === 0) {
    return (
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-6 text-center text-sm text-[var(--text-muted)]">
        Phạm vi đang chọn chưa có từ vựng để luyện Flashcard.
      </div>
    );
  }

  const currentCard = cards[cardIndex] ?? cards[0];
  const imgUrl = sanitizeMediaUrl(currentCard.image_url);

  const handleShuffle = () => {
    setCards(shuffleArray(vocabList));
    setCardIndex(0);
    setIsFlipped(false);
    setFailedImg({});
  };

  const handleToggleSwap = () => {
    setIsSwapped((prev) => !prev);
    setIsFlipped(false);
  };

  const renderHanziFace = (isBackFace: boolean) => (
    <div
      className={`backface-hidden col-start-1 row-start-1 flex min-h-[230px] flex-col items-center justify-center rounded-2xl border p-5 text-center sm:min-h-[270px] sm:p-8 ${
        isBackFace
          ? 'rotate-y-180 border-[var(--accent-seal)]/35 bg-[var(--bg-surface)]'
          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
      }`}
    >
      {imgUrl && !failedImg[cardIndex] && (
        <img
          src={imgUrl}
          alt={`Minh họa ${currentCard.hanzi}`}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedImg((prev) => ({ ...prev, [cardIndex]: true }))}
          className="mb-3 h-16 w-16 rounded-xl border border-[var(--border-hairline)] object-cover sm:h-20 sm:w-20"
        />
      )}

      <p className="font-hanzi text-4xl font-semibold text-[var(--text-ink)] sm:text-6xl">
        {currentCard.hanzi}
      </p>

      {isBackFace && currentCard.pinyin && (
        <p className="mt-2 text-base font-semibold text-[var(--accent-seal)]">
          {currentCard.pinyin}
        </p>
      )}

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          playVocabAudio({
            hanzi: currentCard.hanzi,
            audioUrl: currentCard.audio_url,
            rate: playbackSpeed,
            audioRef,
            onStart: () => setSpeaking(true),
            onEnd: () => setSpeaking(false),
          });
        }}
        aria-label={`Nghe phát âm ${currentCard.hanzi}`}
        className={`mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          speaking
            ? 'border-[var(--accent-seal)] bg-[var(--accent-seal)] text-white'
            : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]'
        }`}
      >
        <Volume2 className="h-4 w-4" />
        <span>Nghe phát âm</span>
      </button>

      <p className="mt-3 text-[11px] text-[var(--text-muted)]">
        {isBackFace
          ? 'Chạm lại để quay về mặt trước'
          : 'Chạm vào thẻ để lật xem Pinyin & nghĩa'}
      </p>
    </div>
  );

  const renderMeaningFace = (isBackFace: boolean) => (
    <div
      className={`backface-hidden col-start-1 row-start-1 flex min-h-[230px] flex-col items-center justify-center rounded-2xl border p-5 text-center sm:min-h-[270px] sm:p-8 ${
        isBackFace
          ? 'rotate-y-180 border-[var(--accent-seal)]/35 bg-[var(--bg-surface)]'
          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
      }`}
    >
      {currentCard.pinyin && (
        <p className="text-xl font-bold text-[var(--accent-seal)] sm:text-2xl">
          {currentCard.pinyin}
        </p>
      )}
      <p className="mt-2 max-w-md text-lg font-semibold text-[var(--text-ink)] sm:text-xl">
        {currentCard.meaning || 'Chưa có giải nghĩa'}
      </p>
      {isBackFace && (
        <p className="font-hanzi mt-3 text-xl text-[var(--text-muted)]">{currentCard.hanzi}</p>
      )}
      <p className="mt-4 text-[11px] text-[var(--text-muted)]">
        {isBackFace
          ? 'Chạm lại để quay về mặt trước'
          : 'Chạm vào thẻ để lật xem Chữ Hán & nghe phát âm'}
      </p>
    </div>
  );

  const neutralCtaClass =
    'border border-[var(--accent-gold)]/45 bg-[var(--accent-seal)] text-white hover:bg-[var(--accent-seal-hover)]';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
          <span className="font-semibold text-[var(--text-ink)]">Flashcard ({lessonLabel})</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular font-semibold text-[var(--accent-seal)]">
            Thẻ {cardIndex + 1} / {cards.length}
          </span>
          <span aria-hidden="true">·</span>
          <span>{isSwapped ? 'Mặt trước: Pinyin & Nghĩa' : 'Mặt trước: Chữ Hán'}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleSwap}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isSwapped
                ? 'border-[var(--accent-seal)] bg-[var(--accent-seal)] text-white'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            <span>Đảo mặt thẻ</span>
          </button>

          <button
            type="button"
            onClick={handleShuffle}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] transition-colors hover:bg-[var(--bg-subtle)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Shuffle className="h-3.5 w-3.5 text-[var(--accent-seal)]" />
            <span>Trộn ngẫu nhiên</span>
          </button>
        </div>
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
        <div
          className="h-full rounded-full bg-[var(--accent-seal)] transition-all duration-200"
          style={{ width: `${((cardIndex + 1) / cards.length) * 100}%` }}
        />
      </div>

      <div className="perspective-1000">
        <div
          role="button"
          tabIndex={0}
          onClick={() => setIsFlipped((prev) => !prev)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setIsFlipped((prev) => !prev);
            }
          }}
          aria-label={isFlipped ? 'Chạm để quay về mặt trước' : 'Chạm để lật xem mặt sau'}
          className={`preserve-3d grid w-full cursor-pointer transition-transform duration-300 ${
            isFlipped ? 'rotate-y-180' : ''
          }`}
        >
          {isSwapped ? (
            <>
              {renderMeaningFace(false)}
              {renderHanziFace(true)}
            </>
          ) : (
            <>
              {renderHanziFace(false)}
              {renderMeaningFace(true)}
            </>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 pt-1">
        <button
          type="button"
          disabled={cardIndex === 0}
          onClick={() => {
            setIsFlipped(false);
            setCardIndex((prev) => Math.max(0, prev - 1));
          }}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-ink)] transition-colors hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" />
          <span>Trước</span>
        </button>

        <button
          type="button"
          disabled={cardIndex >= cards.length - 1}
          onClick={() => {
            setIsFlipped(false);
            setCardIndex((prev) => Math.min(cards.length - 1, prev + 1));
          }}
          className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer ${neutralCtaClass}`}
        >
          <span>Sau</span>
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
