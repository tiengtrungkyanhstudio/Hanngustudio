'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  RotateCcw,
  Shuffle,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { sanitizeMediaUrl, type VocabItem } from '@/lib/types';
import { playVocabAudio } from '@/lib/vocabAudio';
import { useSiteSettings } from '@/components/SiteSettingsProvider';
import { PlaybackSpeedControl } from '@/components/PlaybackSpeedControl';

interface PracticeArenaProps {
  vocabList: VocabItem[];
  compact?: boolean;
}

type PracticeMode = 'flashcard' | 'mixed';

interface ListeningChoiceStep {
  kind: 'A';
  id: string;
  item: VocabItem;
  options: VocabItem[];
  showImages: boolean;
}

interface DictationTypeStep {
  kind: 'B';
  id: string;
  item: VocabItem;
}

interface ReadingChoiceStep {
  kind: 'C';
  id: string;
  item: VocabItem;
  askTarget: 'pinyin' | 'meaning';
  options: string[];
  correctAnswer: string;
}

interface MatchPairCard {
  pairId: number;
  item: VocabItem;
}

interface QuickMatchStep {
  kind: 'D';
  id: string;
  leftCards: MatchPairCard[];
  rightCards: MatchPairCard[];
}

type MixedExerciseStep =
  | ListeningChoiceStep
  | DictationTypeStep
  | ReadingChoiceStep
  | QuickMatchStep;

function shuffleArray<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildMixedExercises(
  vocabList: VocabItem[],
  shouldShuffle: boolean
): MixedExerciseStep[] {
  if (vocabList.length === 0) return [];

  const shuffled = shouldShuffle ? shuffleArray(vocabList) : [...vocabList];
  const steps: MixedExerciseStep[] = [];

  let singleWordPool: VocabItem[] = shuffled;
  let matchPool: VocabItem[] = [];

  if (shuffled.length >= 8) {
    matchPool = shuffled.slice(0, 5);
    singleWordPool = shuffled.slice(5);
  } else if (shuffled.length >= 2) {
    matchPool = shuffled.slice(0, Math.min(5, shuffled.length));
    singleWordPool = shuffled;
  }

  const singleTypes: Array<'A' | 'B' | 'C'> = ['A', 'B', 'C'];

  singleWordPool.forEach((item, idx) => {
    const chosenKind: 'A' | 'B' | 'C' = shouldShuffle
      ? singleTypes[
          idx < 3
            ? idx
            : Math.floor(Math.random() * singleTypes.length)
        ]
      : singleTypes[idx % 3];

    if (chosenKind === 'A') {
      const others = (shouldShuffle ? shuffleArray(vocabList) : vocabList).filter(
        (v) => v.hanzi !== item.hanzi || v.meaning !== item.meaning
      );
      const uniqueOthers: VocabItem[] = [];
      const seenMeanings = new Set<string>([item.meaning.trim()]);
      for (const candidate of others) {
        const key = candidate.meaning.trim();
        if (key && !seenMeanings.has(key)) {
          seenMeanings.add(key);
          uniqueOthers.push(candidate);
        }
        if (uniqueOthers.length >= 3) break;
      }
      const rawOptions = [item, ...uniqueOthers];
      const options = shouldShuffle ? shuffleArray(rawOptions) : rawOptions;
      const showImages =
        options.length >= 2 &&
        options.every((opt) => Boolean(sanitizeMediaUrl(opt.image_url)));

      steps.push({
        kind: 'A',
        id: `step-A-${idx}-${item.hanzi}`,
        item,
        options,
        showImages,
      });
      return;
    }

    if (chosenKind === 'B') {
      steps.push({
        kind: 'B',
        id: `step-B-${idx}-${item.hanzi}`,
        item,
      });
      return;
    }

    const canAskPinyin = Boolean(item.pinyin.trim());
    const askTarget: 'pinyin' | 'meaning' =
      canAskPinyin && (shouldShuffle ? Math.random() < 0.5 : idx % 2 === 0)
        ? 'pinyin'
        : 'meaning';

    const correctAnswer =
      askTarget === 'pinyin'
        ? item.pinyin.trim() || item.meaning.trim()
        : item.meaning.trim() || item.pinyin.trim();

    const poolValues = Array.from(
      new Set(
        vocabList
          .map((v) => (askTarget === 'pinyin' ? v.pinyin.trim() : v.meaning.trim()))
          .filter((val) => val && val !== correctAnswer)
      )
    );
    const distractors = (shouldShuffle ? shuffleArray(poolValues) : poolValues).slice(0, 3);
    const rawOptions = [correctAnswer, ...distractors];
    const options = shouldShuffle ? shuffleArray(rawOptions) : rawOptions;

    steps.push({
      kind: 'C',
      id: `step-C-${idx}-${item.hanzi}`,
      item,
      askTarget,
      options,
      correctAnswer,
    });
  });

  if (matchPool.length >= 2) {
    const pairs: MatchPairCard[] = matchPool.map((item, idx) => ({
      pairId: idx,
      item,
    }));
    steps.push({
      kind: 'D',
      id: `step-D-${pairs.length}`,
      leftCards: shouldShuffle ? shuffleArray(pairs) : pairs,
      rightCards: shouldShuffle ? shuffleArray(pairs) : [...pairs].reverse(),
    });
  }

  return shouldShuffle ? shuffleArray(steps) : steps;
}

const STEP_TYPE_LABEL: Record<MixedExerciseStep['kind'], string> = {
  A: 'Dạng A · Nghe hiểu',
  B: 'Dạng B · Nghe & Gõ chữ Hán',
  C: 'Dạng C · Đọc hiểu trắc nghiệm',
  D: 'Dạng D · Nối từ nhanh',
};

export function PracticeArena({ vocabList, compact = false }: PracticeArenaProps) {
  const { playbackSpeed } = useSiteSettings();
  const [activeMode, setActiveMode] = useState<PracticeMode>('flashcard');
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const matchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [cards, setCards] = useState<VocabItem[]>(() => [...vocabList]);
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [speakingCard, setSpeakingCard] = useState(false);
  const [failedFlashImg, setFailedFlashImg] = useState<Record<number, boolean>>({});

  const [exercises, setExercises] = useState<MixedExerciseStep[]>(() =>
    buildMixedExercises(vocabList, false)
  );
  const [stepIndex, setStepIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [speakingStep, setSpeakingStep] = useState(false);

  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [stepResult, setStepResult] = useState<'correct' | 'wrong' | null>(null);
  const [typedHanzi, setTypedHanzi] = useState('');
  const [showPinyinHint, setShowPinyinHint] = useState(false);
  const [failedStepImg, setFailedStepImg] = useState<Record<string, boolean>>({});

  const [selectedLeftId, setSelectedLeftId] = useState<number | null>(null);
  const [selectedRightId, setSelectedRightId] = useState<number | null>(null);
  const [matchedIds, setMatchedIds] = useState<number[]>([]);
  const [mismatchPair, setMismatchPair] = useState<{ left: number; right: number } | null>(
    null
  );
  const [matchMistakes, setMatchMistakes] = useState(0);

  const resetStepInteraction = () => {
    if (matchTimerRef.current) clearTimeout(matchTimerRef.current);
    setSelectedChoice(null);
    setStepResult(null);
    setTypedHanzi('');
    setShowPinyinHint(false);
    setSelectedLeftId(null);
    setSelectedRightId(null);
    setMatchedIds([]);
    setMismatchPair(null);
    setMatchMistakes(0);
  };

  useEffect(() => {
    setCards([...vocabList]);
    setCardIndex(0);
    setIsFlipped(false);
    setFailedFlashImg({});

    setExercises(buildMixedExercises(vocabList, true));
    setStepIndex(0);
    setScore(0);
    setFinished(false);
    setFailedStepImg({});
    resetStepInteraction();
  }, [vocabList]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (matchTimerRef.current) clearTimeout(matchTimerRef.current);
    };
  }, []);

  if (vocabList.length === 0) {
    return (
      <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-sm text-[var(--text-muted)]">
        Bài học này chưa có từ vựng để luyện tập tương tác.
      </section>
    );
  }

  const handleShuffleFlashcards = () => {
    setCards(shuffleArray(vocabList));
    setCardIndex(0);
    setIsFlipped(false);
    setFailedFlashImg({});
  };

  const handleCreateNewMixedSet = () => {
    setExercises(buildMixedExercises(vocabList, true));
    setStepIndex(0);
    setScore(0);
    setFinished(false);
    setFailedStepImg({});
    resetStepInteraction();
  };

  const handleNextExerciseStep = () => {
    resetStepInteraction();
    if (stepIndex + 1 >= exercises.length) {
      setFinished(true);
    } else {
      setStepIndex((prev) => prev + 1);
    }
  };

  const currentCard = cards[cardIndex] ?? cards[0];
  const currentCardImg = currentCard ? sanitizeMediaUrl(currentCard.image_url) : undefined;
  const currentStep = exercises[stepIndex];

  const handleSelectOptionA = (step: ListeningChoiceStep, chosenOpt: VocabItem) => {
    if (stepResult !== null) return;
    const isCorrect =
      chosenOpt.hanzi === step.item.hanzi && chosenOpt.meaning === step.item.meaning;
    setSelectedChoice(chosenOpt.meaning);
    setStepResult(isCorrect ? 'correct' : 'wrong');
    if (isCorrect) setScore((prev) => prev + 1);

    playVocabAudio({
      hanzi: step.item.hanzi,
      audioUrl: step.item.audio_url,
      rate: playbackSpeed,
      audioRef,
      onStart: () => setSpeakingStep(true),
      onEnd: () => setSpeakingStep(false),
    });
  };

  const handleSubmitTypeB = (e: React.FormEvent, step: DictationTypeStep) => {
    e.preventDefault();
    if (stepResult !== null) return;
    const normalizedInput = typedHanzi.replace(/\s+/g, '').trim();
    const normalizedTarget = step.item.hanzi.replace(/\s+/g, '').trim();
    if (!normalizedInput) return;

    const isCorrect = normalizedInput === normalizedTarget;
    setStepResult(isCorrect ? 'correct' : 'wrong');
    if (isCorrect) setScore((prev) => prev + 1);

    playVocabAudio({
      hanzi: step.item.hanzi,
      audioUrl: step.item.audio_url,
      rate: playbackSpeed,
      audioRef,
      onStart: () => setSpeakingStep(true),
      onEnd: () => setSpeakingStep(false),
    });
  };

  const handleSelectOptionC = (step: ReadingChoiceStep, chosenOpt: string) => {
    if (stepResult !== null) return;
    const isCorrect = chosenOpt === step.correctAnswer;
    setSelectedChoice(chosenOpt);
    setStepResult(isCorrect ? 'correct' : 'wrong');
    if (isCorrect) setScore((prev) => prev + 1);

    playVocabAudio({
      hanzi: step.item.hanzi,
      audioUrl: step.item.audio_url,
      rate: playbackSpeed,
      audioRef,
      onStart: () => setSpeakingStep(true),
      onEnd: () => setSpeakingStep(false),
    });
  };

  const evaluateMatchPair = (step: QuickMatchStep, leftId: number, rightId: number) => {
    if (leftId === rightId) {
      const nextMatched = matchedIds.includes(leftId) ? matchedIds : [...matchedIds, leftId];
      setMatchedIds(nextMatched);
      setSelectedLeftId(null);
      setSelectedRightId(null);

      if (nextMatched.length === step.leftCards.length && stepResult === null) {
        setStepResult('correct');
        setScore((prev) => prev + 1);
      }
      return;
    }

    setMatchMistakes((prev) => prev + 1);
    setMismatchPair({ left: leftId, right: rightId });
    matchTimerRef.current = setTimeout(() => {
      setMismatchPair(null);
      setSelectedLeftId(null);
      setSelectedRightId(null);
    }, 500);
  };

  const handleSelectLeftD = (step: QuickMatchStep, pairId: number) => {
    if (mismatchPair || matchedIds.includes(pairId) || stepResult !== null) return;
    if (selectedLeftId === pairId) {
      setSelectedLeftId(null);
      return;
    }
    setSelectedLeftId(pairId);
    if (selectedRightId !== null) {
      evaluateMatchPair(step, pairId, selectedRightId);
    }
  };

  const handleSelectRightD = (step: QuickMatchStep, pairId: number) => {
    if (mismatchPair || matchedIds.includes(pairId) || stepResult !== null) return;
    if (selectedRightId === pairId) {
      setSelectedRightId(null);
      return;
    }
    setSelectedRightId(pairId);
    if (selectedLeftId !== null) {
      evaluateMatchPair(step, selectedLeftId, pairId);
    }
  };

  const neutralCtaClass =
    'border border-[var(--accent-gold)]/45 bg-[var(--accent-seal)] text-white hover:bg-[var(--accent-seal-hover)]';
  const correctBannerClass =
    'border-[#0F766E]/30 bg-[#F0FDFA] text-[#0F766E] dark:border-[#2DD4BF]/35 dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]';
  const wrongBannerClass =
    'border-[#B91C1C]/30 bg-[#FEF2F2] text-[#991B1B] dark:border-[#EF4444]/35 dark:bg-[#991B1B]/20 dark:text-[#FCA5A5]';

  return (
    <section
      aria-label="Bài tập tương tác ngẫu nhiên"
      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
    >
      {/* Header, Mode Tabs & Synced Speed Selector */}
      <div className="flex flex-col gap-3 border-b border-[var(--border-hairline)] px-4 py-3.5 sm:px-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-[var(--text-ink)]">
              Bài tập tương tác ngẫu nhiên
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Luyện tập {vocabList.length} từ vựng với Flashcard và Bài tập tổng hợp biến hóa mỗi lượt
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Chế độ luyện tập"
            className="flex items-center gap-1 self-start rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1 sm:self-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeMode === 'flashcard'}
              onClick={() => setActiveMode('flashcard')}
              className={`min-h-[38px] rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeMode === 'flashcard'
                  ? 'bg-[var(--accent-seal)] text-white shadow-xs'
                  : 'text-[var(--text-muted)] hover:bg-[var(--bg-surface)]/70 hover:text-[var(--text-ink)]'
              }`}
            >
              Flashcard
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeMode === 'mixed'}
              onClick={() => setActiveMode('mixed')}
              className={`min-h-[38px] rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeMode === 'mixed'
                  ? 'bg-[var(--accent-seal)] text-white shadow-xs'
                  : 'text-[var(--text-muted)] hover:bg-[var(--bg-surface)]/70 hover:text-[var(--text-ink)]'
              }`}
            >
              Làm bài tập tổng hợp
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)]/60 pt-2.5">
          <PlaybackSpeedControl compact={compact} />
        </div>
      </div>

      <div className={compact ? 'p-4' : 'p-4 sm:p-6'}>
        {/* MODE 1: FLASHCARD (Grid-overlap 3D flip prevents content clipping on any screen) */}
        {activeMode === 'flashcard' && currentCard && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
              <span className="font-mono-tabular font-semibold text-[var(--text-ink)]">
                Thẻ {cardIndex + 1} / {cards.length}
              </span>
              <button
                type="button"
                onClick={handleShuffleFlashcards}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] transition-colors hover:bg-[var(--bg-subtle)] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Shuffle className="h-3.5 w-3.5 text-[var(--accent-seal)]" />
                <span>Đảo thứ tự ngẫu nhiên</span>
              </button>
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
                aria-label={
                  isFlipped
                    ? 'Đang xem mặt sau, chạm để lật lại mặt trước'
                    : 'Đang xem mặt trước, chạm để lật xem Pinyin và nghĩa'
                }
                className={`preserve-3d grid w-full cursor-pointer transition-transform duration-300 ${
                  isFlipped ? 'rotate-y-180' : ''
                }`}
              >
                {/* Front Face */}
                <div
                  className={`backface-hidden col-start-1 row-start-1 flex flex-col items-center justify-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5 text-center sm:p-6 ${
                    compact ? 'min-h-[190px]' : 'min-h-[220px] sm:min-h-[250px]'
                  }`}
                >
                  {currentCardImg && !failedFlashImg[cardIndex] && (
                    <img
                      src={currentCardImg}
                      alt={`Minh họa ${currentCard.hanzi}`}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedFlashImg((prev) => ({ ...prev, [cardIndex]: true }))
                      }
                      className="mb-3 h-16 w-16 rounded-xl border border-[var(--border-hairline)] object-cover sm:h-20 sm:w-20"
                    />
                  )}

                  <p
                    className={`font-hanzi font-semibold text-[var(--text-ink)] ${
                      compact ? 'text-4xl' : 'text-4xl sm:text-5xl'
                    }`}
                  >
                    {currentCard.hanzi}
                  </p>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      playVocabAudio({
                        hanzi: currentCard.hanzi,
                        audioUrl: currentCard.audio_url,
                        rate: playbackSpeed,
                        audioRef,
                        onStart: () => setSpeakingCard(true),
                        onEnd: () => setSpeakingCard(false),
                      });
                    }}
                    aria-label={`Nghe phát âm ${currentCard.hanzi}`}
                    className={`mt-4 inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      speakingCard
                        ? 'border-[var(--accent-seal)] bg-[var(--accent-seal)] text-white'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <Volume2 className="h-4 w-4" />
                    <span>Nghe phát âm</span>
                  </button>

                  <p className="mt-3 text-[11px] text-[var(--text-muted)]">
                    Chạm vào thẻ để lật xem Pinyin & nghĩa
                  </p>
                </div>

                {/* Back Face */}
                <div
                  className={`backface-hidden rotate-y-180 col-start-1 row-start-1 flex flex-col items-center justify-center rounded-2xl border border-[var(--accent-seal)]/35 bg-[var(--bg-surface)] p-5 text-center sm:p-6 ${
                    compact ? 'min-h-[190px]' : 'min-h-[220px] sm:min-h-[250px]'
                  }`}
                >
                  <p className="text-xl font-bold text-[var(--accent-seal)] sm:text-2xl">
                    {currentCard.pinyin}
                  </p>
                  <p className="mt-2 max-w-md text-base font-medium text-[var(--text-ink)] sm:text-lg">
                    {currentCard.meaning}
                  </p>
                  <p className="font-hanzi mt-3 text-lg text-[var(--text-muted)]">
                    {currentCard.hanzi}
                  </p>
                  <p className="mt-3 text-[11px] text-[var(--text-muted)]">
                    Chạm lại để quay về mặt trước
                  </p>
                </div>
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
        )}

        {/* MODE 2: MIXED RANDOMIZED EXERCISES (Dạng A, B, C, D) */}
        {activeMode === 'mixed' && (
          <div>
            {finished ? (
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-6 text-center">
                <p className="text-xs font-semibold text-[var(--accent-jade)]">
                  Hoàn thành bài tập tổng hợp
                </p>
                <p className="font-display font-mono-tabular mt-2 text-4xl font-bold text-[var(--text-ink)]">
                  {score} / {exercises.length}
                </p>
                <p className="mt-2 text-sm text-[var(--text-muted)]">
                  {score === exercises.length
                    ? 'Xuất sắc! Bạn đã hoàn thành chính xác tất cả các dạng bài tập trong lượt này.'
                    : 'Bấm tạo bài tập mới để hệ thống tiếp tục xáo trộn và biến hóa bộ câu hỏi khác.'}
                </p>
                <button
                  type="button"
                  onClick={handleCreateNewMixedSet}
                  className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--accent-seal)] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-seal-hover)] cursor-pointer"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Tạo bài tập mới (Ngẫu nhiên)</span>
                </button>
              </div>
            ) : (
              currentStep && (
                <div className="space-y-4">
                  {/* Top Progress & Shuffle New Set Button */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-tabular font-semibold text-[var(--text-ink)]">
                        Bài {stepIndex + 1} / {exercises.length}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-[var(--accent-seal)]">
                        {STEP_TYPE_LABEL[currentStep.kind]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">
                        Điểm: <strong className="text-[var(--text-ink)]">{score}</strong>
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={handleCreateNewMixedSet}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] transition-colors hover:bg-[var(--bg-subtle)] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5 text-[var(--accent-seal)]" />
                      <span>Tạo bài tập mới (Ngẫu nhiên)</span>
                    </button>
                  </div>

                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                    <div
                      className="h-full rounded-full bg-[var(--accent-seal)] transition-all duration-200"
                      style={{
                        width: `${((stepIndex + 1) / Math.max(1, exercises.length)) * 100}%`,
                      }}
                    />
                  </div>

                  {/* DẠNG A: NGHE HIỂU */}
                  {currentStep.kind === 'A' && (
                    <div className="space-y-4">
                      <div className="flex flex-col items-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5 text-center sm:p-6">
                        <p className="text-xs font-medium text-[var(--text-muted)]">
                          Nghe phát âm tiếng Trung và chọn đáp án đúng
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            playVocabAudio({
                              hanzi: currentStep.item.hanzi,
                              audioUrl: currentStep.item.audio_url,
                              rate: playbackSpeed,
                              audioRef,
                              onStart: () => setSpeakingStep(true),
                              onEnd: () => setSpeakingStep(false),
                            })
                          }
                          aria-label="Nghe câu hỏi phát âm"
                          className={`mt-4 inline-flex min-h-[52px] items-center gap-2.5 rounded-xl px-6 py-3 text-sm font-semibold transition-colors cursor-pointer ${
                            speakingStep
                              ? 'bg-[var(--accent-seal)] text-white'
                              : neutralCtaClass
                          }`}
                        >
                          <Volume2 className="h-5 w-5" />
                          <span>Nghe phát âm tiếng Trung</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {currentStep.options.map((opt, idx) => {
                          const isAnswered = stepResult !== null;
                          const isCorrectOpt =
                            opt.hanzi === currentStep.item.hanzi &&
                            opt.meaning === currentStep.item.meaning;
                          const isSelectedOpt = selectedChoice === opt.meaning;
                          const optImg = currentStep.showImages
                            ? sanitizeMediaUrl(opt.image_url)
                            : undefined;

                          let btnStyle =
                            'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-ink)] hover:border-[var(--text-muted)]/50 hover:bg-[var(--bg-canvas)]';
                          if (isAnswered) {
                            if (isCorrectOpt) {
                              btnStyle =
                                'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] dark:border-[#2DD4BF] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]';
                            } else if (isSelectedOpt) {
                              btnStyle =
                                'border-[#B91C1C] bg-[#FEF2F2] text-[#991B1B] dark:border-[#EF4444] dark:bg-[#991B1B]/20 dark:text-[#FCA5A5]';
                            } else {
                              btnStyle =
                                'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] opacity-60';
                            }
                          }

                          return (
                            <button
                              key={`${opt.hanzi}-${idx}`}
                              type="button"
                              disabled={isAnswered}
                              onClick={() => handleSelectOptionA(currentStep, opt)}
                              className={`flex min-h-[52px] items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors cursor-pointer disabled:cursor-default ${btnStyle}`}
                            >
                              <div className="flex items-center gap-3">
                                {optImg && (
                                  <img
                                    src={optImg}
                                    alt={opt.meaning}
                                    loading="lazy"
                                    decoding="async"
                                    referrerPolicy="no-referrer"
                                    className="h-11 w-11 rounded-lg border border-[var(--border-hairline)] object-cover shrink-0"
                                  />
                                )}
                                <span>
                                  <span className="mr-1.5 font-mono-tabular text-xs font-semibold opacity-70">
                                    {String.fromCharCode(65 + idx)}.
                                  </span>
                                  {opt.meaning || opt.pinyin}
                                </span>
                              </div>
                              {isAnswered && isCorrectOpt && (
                                <Check className="h-4 w-4 shrink-0" />
                              )}
                              {isAnswered && isSelectedOpt && !isCorrectOpt && (
                                <X className="h-4 w-4 shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {stepResult && (
                        <div
                          role="status"
                          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs ${
                            stepResult === 'correct' ? correctBannerClass : wrongBannerClass
                          }`}
                        >
                          <div>
                            <strong className="font-semibold">
                              {stepResult === 'correct' ? 'Chính xác!' : 'Chưa đúng.'}
                            </strong>{' '}
                            Đáp án chuẩn:{' '}
                            <span className="font-hanzi text-sm font-semibold">
                              {currentStep.item.hanzi}
                            </span>{' '}
                            ({currentStep.item.pinyin}) – {currentStep.item.meaning}
                          </div>
                          <button
                            type="button"
                            onClick={handleNextExerciseStep}
                            className={`min-h-[40px] rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer ${neutralCtaClass}`}
                          >
                            {stepIndex + 1 >= exercises.length
                              ? 'Xem tổng kết'
                              : 'Câu tiếp theo →'}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* DẠNG B: NGHE & GÕ CHỮ HÁN */}
                  {currentStep.kind === 'B' && (
                    <div className="space-y-4">
                      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5 text-center">
                        <p className="text-xs font-medium text-[var(--text-muted)]">
                          Nghe phát âm, xem nghĩa tiếng Việt và gõ lại chữ Hán
                        </p>
                        <p className="mt-2 text-lg font-semibold text-[var(--text-ink)]">
                          {currentStep.item.meaning}
                        </p>

                        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              playVocabAudio({
                                hanzi: currentStep.item.hanzi,
                                audioUrl: currentStep.item.audio_url,
                                rate: playbackSpeed,
                                audioRef,
                                onStart: () => setSpeakingStep(true),
                                onEnd: () => setSpeakingStep(false),
                              })
                            }
                            className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                              speakingStep
                                ? 'bg-[var(--accent-seal)] text-white'
                                : neutralCtaClass
                            }`}
                          >
                            <Volume2 className="h-4 w-4" />
                            <span>Nghe phát âm</span>
                          </button>

                          {currentStep.item.pinyin && (
                            <button
                              type="button"
                              onClick={() => setShowPinyinHint((prev) => !prev)}
                              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                            >
                              <HelpCircle className="h-3.5 w-3.5 text-[var(--accent-seal)]" />
                              <span>
                                {showPinyinHint
                                  ? `Pinyin: ${currentStep.item.pinyin}`
                                  : 'Gợi ý Pinyin'}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>

                      <form
                        onSubmit={(e) => handleSubmitTypeB(e, currentStep)}
                        className="flex flex-col gap-2.5 sm:flex-row"
                      >
                        <input
                          type="text"
                          value={typedHanzi}
                          disabled={stepResult !== null}
                          onChange={(e) => setTypedHanzi(e.target.value)}
                          placeholder="Gõ chữ Hán vào đây (ví dụ: 你好)..."
                          aria-label="Nhập chữ Hán"
                          autoCapitalize="off"
                          autoCorrect="off"
                          spellCheck={false}
                          className="min-h-[48px] flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 font-hanzi text-lg text-[var(--text-ink)] disabled:bg-[var(--bg-canvas)]"
                        />
                        <button
                          type="submit"
                          disabled={stepResult !== null || !typedHanzi.trim()}
                          className="min-h-[48px] rounded-xl bg-[var(--accent-seal)] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-seal-hover)] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Kiểm tra
                        </button>
                      </form>

                      {stepResult && (
                        <div
                          role="status"
                          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs ${
                            stepResult === 'correct' ? correctBannerClass : wrongBannerClass
                          }`}
                        >
                          <div>
                            <strong className="font-semibold">
                              {stepResult === 'correct' ? 'Chính xác!' : 'Chưa đúng.'}
                            </strong>{' '}
                            Đáp án chuẩn:{' '}
                            <span className="font-hanzi text-base font-semibold">
                              {currentStep.item.hanzi}
                            </span>{' '}
                            ({currentStep.item.pinyin})
                          </div>
                          <button
                            type="button"
                            onClick={handleNextExerciseStep}
                            className={`min-h-[40px] rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer ${neutralCtaClass}`}
                          >
                            {stepIndex + 1 >= exercises.length
                              ? 'Xem tổng kết'
                              : 'Câu tiếp theo →'}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* DẠNG C: ĐỌC HIỂU TRẮC NGHIỆM */}
                  {currentStep.kind === 'C' && (
                    <div className="space-y-4">
                      <div className="flex flex-col items-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5 text-center">
                        <p className="text-xs font-medium text-[var(--text-muted)]">
                          {currentStep.askTarget === 'pinyin'
                            ? 'Đọc chữ Hán và chọn Pinyin đúng'
                            : 'Đọc chữ Hán và chọn nghĩa tiếng Việt đúng'}
                        </p>

                        {sanitizeMediaUrl(currentStep.item.image_url) &&
                          !failedStepImg[currentStep.id] && (
                            <img
                              src={sanitizeMediaUrl(currentStep.item.image_url)}
                              alt={`Minh họa ${currentStep.item.hanzi}`}
                              loading="lazy"
                              decoding="async"
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setFailedStepImg((prev) => ({
                                  ...prev,
                                  [currentStep.id]: true,
                                }))
                              }
                              className="mt-3 h-20 w-20 rounded-xl border border-[var(--border-hairline)] object-cover"
                            />
                          )}

                        <p
                          className={`font-hanzi mt-2 font-semibold text-[var(--text-ink)] ${
                            compact ? 'text-4xl' : 'text-5xl'
                          }`}
                        >
                          {currentStep.item.hanzi}
                        </p>
                      </div>

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {currentStep.options.map((opt, idx) => {
                          const isAnswered = stepResult !== null;
                          const isCorrectOpt = opt === currentStep.correctAnswer;
                          const isSelectedOpt = selectedChoice === opt;

                          let btnStyle =
                            'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-ink)] hover:border-[var(--text-muted)]/50 hover:bg-[var(--bg-canvas)]';
                          if (isAnswered) {
                            if (isCorrectOpt) {
                              btnStyle =
                                'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] dark:border-[#2DD4BF] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]';
                            } else if (isSelectedOpt) {
                              btnStyle =
                                'border-[#B91C1C] bg-[#FEF2F2] text-[#991B1B] dark:border-[#EF4444] dark:bg-[#991B1B]/20 dark:text-[#FCA5A5]';
                            } else {
                              btnStyle =
                                'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] opacity-60';
                            }
                          }

                          return (
                            <button
                              key={`${opt}-${idx}`}
                              type="button"
                              disabled={isAnswered}
                              onClick={() => handleSelectOptionC(currentStep, opt)}
                              className={`flex min-h-[48px] items-center justify-between gap-2 rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors cursor-pointer disabled:cursor-default ${btnStyle}`}
                            >
                              <span>
                                <span className="mr-2 font-mono-tabular text-xs font-semibold opacity-70">
                                  {String.fromCharCode(65 + idx)}.
                                </span>
                                {opt}
                              </span>
                              {isAnswered && isCorrectOpt && (
                                <Check className="h-4 w-4 shrink-0" />
                              )}
                              {isAnswered && isSelectedOpt && !isCorrectOpt && (
                                <X className="h-4 w-4 shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {stepResult && (
                        <div
                          role="status"
                          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs ${
                            stepResult === 'correct' ? correctBannerClass : wrongBannerClass
                          }`}
                        >
                          <div>
                            <strong className="font-semibold">
                              {stepResult === 'correct' ? 'Chính xác!' : 'Chưa đúng.'}
                            </strong>{' '}
                            Đáp án chuẩn:{' '}
                            <span className="font-hanzi text-sm font-semibold">
                              {currentStep.item.hanzi}
                            </span>{' '}
                            ({currentStep.item.pinyin}) – {currentStep.item.meaning}
                          </div>
                          <button
                            type="button"
                            onClick={handleNextExerciseStep}
                            className={`min-h-[40px] rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer ${neutralCtaClass}`}
                          >
                            {stepIndex + 1 >= exercises.length
                              ? 'Xem tổng kết'
                              : 'Câu tiếp theo →'}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* DẠNG D: NỐI TỪ NHANH */}
                  {currentStep.kind === 'D' && (
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                        <span>
                          Ghép {currentStep.leftCards.length} cặp Chữ Hán và Nghĩa tiếng Việt tương
                          ứng
                        </span>
                        <span className="font-mono-tabular">
                          Đã nối:{' '}
                          <strong className="text-[var(--text-ink)]">
                            {matchedIds.length} / {currentStep.leftCards.length}
                          </strong>
                          {matchMistakes > 0 ? ` · Nhầm: ${matchMistakes}` : ''}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
                        <div className="space-y-2.5">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                            Chữ Hán
                          </p>
                          {currentStep.leftCards.map((card) => {
                            const isMatched = matchedIds.includes(card.pairId);
                            const isError = mismatchPair?.left === card.pairId;
                            const isSelected = selectedLeftId === card.pairId;

                            let style =
                              'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-ink)] hover:border-[var(--text-muted)]/50';
                            if (isMatched) {
                              style =
                                'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] dark:border-[#2DD4BF] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4] cursor-default';
                            } else if (isError) {
                              style =
                                'border-[#B91C1C] bg-[#FEF2F2] text-[#991B1B] dark:border-[#EF4444] dark:bg-[#991B1B]/20 dark:text-[#FCA5A5]';
                            } else if (isSelected) {
                              style =
                                'border-[var(--accent-seal)] bg-[var(--bg-canvas)] ring-1 ring-[var(--accent-seal)]/30';
                            }

                            return (
                              <div
                                key={`left-${card.pairId}`}
                                role="button"
                                tabIndex={isMatched ? -1 : 0}
                                aria-disabled={isMatched}
                                onClick={() => handleSelectLeftD(currentStep, card.pairId)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    handleSelectLeftD(currentStep, card.pairId);
                                  }
                                }}
                                className={`flex min-h-[52px] items-center justify-between gap-2 rounded-xl border px-3 py-2 transition-colors select-none cursor-pointer ${style}`}
                              >
                                <span className="font-hanzi text-lg font-semibold sm:text-xl">
                                  {card.item.hanzi}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    playVocabAudio({
                                      hanzi: card.item.hanzi,
                                      audioUrl: card.item.audio_url,
                                      rate: playbackSpeed,
                                      audioRef,
                                    });
                                  }}
                                  aria-label={`Nghe phát âm ${card.item.hanzi}`}
                                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--accent-seal)] shrink-0 cursor-pointer"
                                >
                                  <Volume2 className="h-4 w-4" />
                                </button>
                              </div>
                            );
                          })}
                        </div>

                        <div className="space-y-2.5">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                            Nghĩa tiếng Việt
                          </p>
                          {currentStep.rightCards.map((card) => {
                            const isMatched = matchedIds.includes(card.pairId);
                            const isError = mismatchPair?.right === card.pairId;
                            const isSelected = selectedRightId === card.pairId;

                            let style =
                              'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-ink)] hover:border-[var(--text-muted)]/50';
                            if (isMatched) {
                              style =
                                'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] dark:border-[#2DD4BF] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4] cursor-default';
                            } else if (isError) {
                              style =
                                'border-[#B91C1C] bg-[#FEF2F2] text-[#991B1B] dark:border-[#EF4444] dark:bg-[#991B1B]/20 dark:text-[#FCA5A5]';
                            } else if (isSelected) {
                              style =
                                'border-[var(--accent-seal)] bg-[var(--bg-canvas)] ring-1 ring-[var(--accent-seal)]/30';
                            }

                            return (
                              <button
                                key={`right-${card.pairId}`}
                                type="button"
                                disabled={isMatched}
                                onClick={() => handleSelectRightD(currentStep, card.pairId)}
                                className={`flex min-h-[52px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium break-words sm:text-sm transition-colors cursor-pointer ${style}`}
                              >
                                <span>{card.item.meaning || card.item.pinyin}</span>
                                {isMatched && <Check className="h-4 w-4 shrink-0" />}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {stepResult === 'correct' && (
                        <div
                          role="status"
                          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs ${correctBannerClass}`}
                        >
                          <div>
                            <strong className="font-semibold">Hoàn thành nối từ!</strong> Bạn đã
                            ghép chính xác {currentStep.leftCards.length} cặp từ
                            {matchMistakes > 0 ? ` (${matchMistakes} lần chọn nhầm)` : ''}.
                          </div>
                          <button
                            type="button"
                            onClick={handleNextExerciseStep}
                            className="min-h-[40px] rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F766E]/90 cursor-pointer"
                          >
                            {stepIndex + 1 >= exercises.length
                              ? 'Xem tổng kết'
                              : 'Câu tiếp theo →'}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            )}
          </div>
        )}
      </div>
    </section>
  );
}
