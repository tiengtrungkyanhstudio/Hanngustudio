'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  HelpCircle,
  Layers,
  Mic,
  RotateCcw,
  SkipForward,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { BeijingPhoneticRecorder } from '@/components/BeijingPhoneticRecorder';
import { SpeakerWaveIcon } from '@/components/SpeakerWaveIcon';
import { useBeijingTTS } from '@/hooks/useBeijingTTS';
import {
  buildSessionReflexDrills,
  shuffleList,
  type DeepQuizQuestion,
  type DeepVocabItem,
  type SrsRating,
  type VocabSrsMap,
} from '@/lib/hsk1SrsEngine';

export type SessionStartStep = 'step1' | 'step2' | 'step2_match';
type SessionStep = 'step1' | 'step2' | 'step3' | 'step4';

interface SrsSessionRunnerProps {
  sessionTitle: string;
  initialWords: DeepVocabItem[];
  initialStep?: SessionStartStep;
  fullPool: DeepVocabItem[];
  srsMap: VocabSrsMap;
  beginnerAssist: boolean;
  autoPlayOnNext: boolean;
  onToggleAutoPlay: () => void;
  hanziOnlyExamMode: boolean;
  onToggleHanziOnly: () => void;
  onRateWord: (hanzi: string, rating: SrsRating) => void;
  onRecordExerciseAttempt: (hanzi: string, isCorrect: boolean) => void;
  onStartCustomSession: (
    words: DeepVocabItem[],
    title: string,
    step?: SessionStartStep
  ) => void;
  onStartNextNewBatch: () => void;
  onBackToOverview: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export function SrsSessionRunner({
  sessionTitle,
  initialWords,
  initialStep = 'step1',
  fullPool,
  srsMap,
  beginnerAssist,
  autoPlayOnNext,
  onToggleAutoPlay,
  hanziOnlyExamMode,
  onToggleHanziOnly,
  onRateWord,
  onRecordExerciseAttempt,
  onStartCustomSession,
  onStartNextNewBatch,
  onBackToOverview,
}: SrsSessionRunnerProps) {
  const {
    isLoading: ttsLoading,
    isPlaying: ttsPlaying,
    activeTag,
    speak,
    stop: stopTTS,
  } = useBeijingTTS();

  const [step, setStep] = useState<SessionStep>(
    initialStep === 'step1' ? 'step1' : 'step2'
  );

  // STEP 1: Flashcard queue
  const [flashQueue, setFlashQueue] = useState<DeepVocabItem[]>(() => [...initialWords]);
  const [flashIndex, setFlashIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [requeuedCounts, setRequeuedCounts] = useState<Record<string, number>>({});
  const [step1MissedSet, setStep1MissedSet] = useState<Set<string>>(() => new Set());
  const [step1RatedCount, setStep1RatedCount] = useState(0);

  // STEP 2: 4-format Reflex Drills
  const drills = useMemo(
    () => buildSessionReflexDrills(initialWords, fullPool),
    [fullPool, initialWords]
  );
  const [step2Phase, setStep2Phase] = useState<'quiz' | 'match'>(
    initialStep === 'step2_match' || drills.questions.length === 0 ? 'match' : 'quiz'
  );
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [quizCorrectCount, setQuizCorrectCount] = useState(0);
  const [quizWrongCount, setQuizWrongCount] = useState(0);
  const [step2MissedMap, setStep2MissedMap] = useState<Record<string, DeepVocabItem>>({});

  // STEP 2 Match state (Tap-to-match 5 pairs, touch-friendly)
  const [matchRoundIndex, setMatchRoundIndex] = useState(0);
  const [leftTiles, setLeftTiles] = useState<DeepVocabItem[]>([]);
  const [rightTiles, setRightTiles] = useState<DeepVocabItem[]>([]);
  const [selectedLeftHanzi, setSelectedLeftHanzi] = useState<string | null>(null);
  const [matchedHanziSet, setMatchedHanziSet] = useState<Set<string>>(() => new Set());
  const [matchPairFeedback, setMatchPairFeedback] = useState<{
    left: string;
    right: string;
    ok: boolean;
  } | null>(null);

  // STEP 3: Optional Speaking target
  const speakingCandidates = useMemo(() => {
    const priority: DeepVocabItem[] = [];
    const used = new Set<string>();
    for (const w of initialWords) {
      if (step1MissedSet.has(w.hanzi) || Boolean(step2MissedMap[w.hanzi])) {
        if (!used.has(w.hanzi)) {
          priority.push(w);
          used.add(w.hanzi);
        }
      }
    }
    for (const w of initialWords) {
      if (!used.has(w.hanzi)) {
        priority.push(w);
        used.add(w.hanzi);
      }
      if (priority.length >= 3) break;
    }
    return priority.slice(0, 3);
  }, [initialWords, step1MissedSet, step2MissedMap]);

  const [speakingIdx, setSpeakingIdx] = useState(0);

  // Sync match round tiles whenever matchRoundIndex or step2Phase changes
  useEffect(() => {
    const roundWords = drills.matchRounds[matchRoundIndex] ?? [];
    setLeftTiles(shuffleList(roundWords));
    setRightTiles(shuffleList(roundWords));
    setSelectedLeftHanzi(null);
    setMatchedHanziSet(new Set());
    setMatchPairFeedback(null);
  }, [drills.matchRounds, matchRoundIndex]);

  useEffect(() => {
    return () => {
      stopTTS();
    };
  }, [stopTTS]);

  // Auto-play audio on new Step 2 question when autoPlayOnNext is ON
  const currentQuizQuestion: DeepQuizQuestion | null =
    step === 'step2' && step2Phase === 'quiz'
      ? drills.questions[quizIndex] ?? null
      : null;

  useEffect(() => {
    if (
      step === 'step2' &&
      step2Phase === 'quiz' &&
      autoPlayOnNext &&
      currentQuizQuestion?.audioText &&
      !selectedOption
    ) {
      const shouldAutoSpeak =
        currentQuizQuestion.kind === 'listen_choice' ||
        currentQuizQuestion.kind === 'cloze_blank';
      if (shouldAutoSpeak) {
        const t = window.setTimeout(() => {
          void speak(currentQuizQuestion.audioText!, {
            tag: `srs-q-${currentQuizQuestion.id}`,
            rate: 1.0,
          });
        }, 160);
        return () => window.clearTimeout(t);
      }
    }
  }, [autoPlayOnNext, currentQuizQuestion, selectedOption, speak, step, step2Phase]);

  const currentFlashCard = flashQueue[flashIndex] ?? null;

  const handleRateFlashcard = useCallback(
    (rating: SrsRating) => {
      if (!currentFlashCard) return;
      stopTTS();
      onRateWord(currentFlashCard.hanzi, rating);
      setStep1RatedCount((c) => c + 1);

      let nextQueue = flashQueue;
      if (rating === 'forgot') {
        setStep1MissedSet((prev) => new Set(prev).add(currentFlashCard.hanzi));
        const count = requeuedCounts[currentFlashCard.hanzi] ?? 0;
        if (count < 1) {
          nextQueue = [...flashQueue, currentFlashCard];
          setFlashQueue(nextQueue);
          setRequeuedCounts((prev) => ({
            ...prev,
            [currentFlashCard.hanzi]: count + 1,
          }));
        }
      }

      setIsFlipped(false);
      if (flashIndex + 1 < nextQueue.length) {
        setFlashIndex((i) => i + 1);
      } else {
        // Done Step 1 -> Advance to Step 2
        setStep('step2');
        setStep2Phase(drills.questions.length > 0 ? 'quiz' : 'match');
      }
    },
    [
      currentFlashCard,
      drills.questions.length,
      flashIndex,
      flashQueue,
      onRateWord,
      requeuedCounts,
      stopTTS,
    ]
  );

  const handleSelectQuizOption = (optionVal: string) => {
    if (!currentQuizQuestion || selectedOption !== null) return;
    setSelectedOption(optionVal);
    const isCorrect = optionVal === currentQuizQuestion.correctValue;
    onRecordExerciseAttempt(currentQuizQuestion.vocabKey, isCorrect);

    if (isCorrect) {
      setQuizCorrectCount((c) => c + 1);
    } else {
      setQuizWrongCount((c) => c + 1);
      setStep2MissedMap((prev) => ({
        ...prev,
        [currentQuizQuestion.vocabKey]: currentQuizQuestion.target,
      }));
    }
  };

  const handleNextQuizQuestion = () => {
    stopTTS();
    setSelectedOption(null);
    if (quizIndex + 1 < drills.questions.length) {
      setQuizIndex((i) => i + 1);
    } else if (drills.matchRounds.length > 0) {
      setStep2Phase('match');
      setMatchRoundIndex(0);
    } else {
      setStep('step3');
    }
  };

  const handleTapRightTile = (rightItem: DeepVocabItem) => {
    if (!selectedLeftHanzi || matchedHanziSet.has(rightItem.hanzi) || matchPairFeedback) {
      return;
    }

    const leftHanzi = selectedLeftHanzi;
    const isMatch = leftHanzi === rightItem.hanzi;
    const targetWord =
      leftTiles.find((w) => w.hanzi === leftHanzi) ?? rightItem;

    if (isMatch) {
      onRecordExerciseAttempt(leftHanzi, true);
      setQuizCorrectCount((c) => c + 1);
      const nextMatched = new Set(matchedHanziSet);
      nextMatched.add(leftHanzi);
      setMatchedHanziSet(nextMatched);
      setSelectedLeftHanzi(null);
      setMatchPairFeedback({ left: leftHanzi, right: rightItem.hanzi, ok: true });

      if (autoPlayOnNext) {
        void speak(leftHanzi, { tag: `match-${leftHanzi}`, rate: 1.0 });
      }

      window.setTimeout(() => {
        setMatchPairFeedback(null);
        if (nextMatched.size >= leftTiles.length) {
          if (matchRoundIndex + 1 < drills.matchRounds.length) {
            setMatchRoundIndex((r) => r + 1);
          } else {
            setStep('step3');
          }
        }
      }, 420);
    } else {
      onRecordExerciseAttempt(leftHanzi, false);
      setQuizWrongCount((c) => c + 1);
      setStep2MissedMap((prev) => ({
        ...prev,
        [targetWord.hanzi]: targetWord,
      }));
      setMatchPairFeedback({ left: leftHanzi, right: rightItem.hanzi, ok: false });
      window.setTimeout(() => {
        setMatchPairFeedback(null);
        setSelectedLeftHanzi(null);
      }, 600);
    }
  };

  const allMissedWords = useMemo(() => {
    const list: DeepVocabItem[] = [];
    const seen = new Set<string>();
    for (const w of initialWords) {
      if (step1MissedSet.has(w.hanzi) || Boolean(step2MissedMap[w.hanzi])) {
        if (!seen.has(w.hanzi)) {
          seen.add(w.hanzi);
          list.push(w);
        }
      }
    }
    return list;
  }, [initialWords, step1MissedSet, step2MissedMap]);

  if (initialWords.length === 0) {
    return (
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center">
        <p className="font-display text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5]">
          Không có từ nào cần học trong chặng này
        </p>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Hãy chuyển sang Kho Bài Tập &amp; Luyện Chuyên Sâu hoặc đổi phạm vi lọc để tiếp tục.
        </p>
        <button
          type="button"
          onClick={onBackToOverview}
          className="mt-4 min-h-[44px] rounded-xl bg-[#0F294A] px-5 py-2 text-xs font-semibold text-white cursor-pointer"
        >
          Quay lại bảng việc hôm nay
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Session Header & 4-Step Breadcrumb */}
      <div className="flex flex-col gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            {sessionTitle} · {initialWords.length} từ trọng tâm
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'step1', label: '1. Nạp nhanh' },
                { id: 'step2', label: '2. Phản xạ 4 dạng' },
                { id: 'step3', label: '3. Luyện nói' },
                { id: 'step4', label: '4. Tổng kết' },
              ] as const
            ).map((s) => {
              const active = step === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    stopTTS();
                    setStep(s.id);
                  }}
                  className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#0F294A] text-white'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[#0F294A] dark:hover:text-[#FAF8F5]'
                  }`}
                >
                  {s.label}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            stopTTS();
            onBackToOverview();
          }}
          className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 self-start rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-ink)] hover:border-[#D4AF37] cursor-pointer sm:self-center"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Bảng việc hôm nay</span>
        </button>
      </div>

      {/* ================================================================= */}
      {/* STEP 1: SMART FLASHCARD WITH RADICAL HOOK & 4 SRS SELF-RATINGS    */}
      {/* ================================================================= */}
      {step === 'step1' && currentFlashCard && (
        <section aria-label="Bước 1: Nạp nhanh bằng thẻ học thông minh" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
            <span className="font-mono-tabular font-semibold">
              Thẻ {flashIndex + 1} / {flashQueue.length}
              {step1RatedCount > 0 ? ` · Đã đánh giá ${step1RatedCount} lượt` : ''}
            </span>
            <span>
              Cấp độ ghi nhớ hiện tại:{' '}
              <strong className="font-mono-tabular text-[#0F294A] dark:text-[#D4AF37]">
                Stage {srsMap[currentFlashCard.hanzi]?.stage ?? 0}/5
              </strong>
            </span>
          </div>

          <div className="mx-auto max-w-2xl rounded-2xl border border-[#D4AF37]/65 bg-[var(--bg-surface)] p-5 sm:p-7">
            {/* Audio Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
              <span className="text-xs font-medium text-[var(--text-muted)]">
                Từ #{currentFlashCard.order}
                {beginnerAssist && currentFlashCard.hanViet
                  ? ` · Hán Việt: ${currentFlashCard.hanViet}`
                  : ''}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void speak(currentFlashCard.hanzi, {
                      tag: `fc-word-1x-${currentFlashCard.hanzi}`,
                      rate: 1.0,
                    })
                  }
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0F294A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0A1D36] cursor-pointer"
                >
                  <SpeakerWaveIcon
                    active={ttsPlaying && activeTag === `fc-word-1x-${currentFlashCard.hanzi}`}
                    loading={ttsLoading && activeTag === `fc-word-1x-${currentFlashCard.hanzi}`}
                    className="h-3.5 w-3.5 text-[#D4AF37]"
                  />
                  <span>Nghe 1.0x</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void speak(currentFlashCard.hanzi, {
                      tag: `fc-word-075x-${currentFlashCard.hanzi}`,
                      rate: 0.75,
                    })
                  }
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4AF37]/70 bg-[#FAF8F5] px-3 py-1.5 text-xs font-semibold text-[#0F294A] hover:bg-[#F3EDE0] dark:bg-[#20242D] dark:text-[#FAF8F5] cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5 text-[#D4AF37]" />
                  <span>Chậm 0.75x</span>
                </button>
              </div>
            </div>

            {/* Card Face (Tap to Flip) */}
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
              className="mt-5 flex min-h-[210px] flex-col items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[#FAF8F5] p-5 text-center transition-colors hover:border-[#D4AF37] dark:bg-[#171A21] cursor-pointer"
            >
              <p className="font-hanzi text-5xl font-bold tracking-wide text-[#0F294A] dark:text-[#FAF8F5] sm:text-6xl">
                {currentFlashCard.hanzi}
              </p>

              {(beginnerAssist || isFlipped) ? (
                <p
                  className={`mt-3 font-semibold text-[#B45309] dark:text-[#D4AF37] ${
                    beginnerAssist ? 'text-xl sm:text-2xl' : 'text-lg'
                  }`}
                >
                  {currentFlashCard.pinyin}
                </p>
              ) : (
                <p className="mt-3 text-xs font-medium text-[var(--text-muted)]">
                  Đang ở chế độ Thử thách nhớ chữ — chạm thẻ để lật xem Pinyin &amp; Nghĩa
                </p>
              )}

              {isFlipped ? (
                <div className="mt-5 w-full space-y-3 border-t border-[var(--border-hairline)] pt-4 text-left">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-base font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-lg">
                      {currentFlashCard.meaning}
                    </p>
                    {currentFlashCard.hanViet && (
                      <span className="text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
                        Hán Việt: {currentFlashCard.hanViet}
                      </span>
                    )}
                  </div>

                  {/* Radical Hook (1 clean line) */}
                  <div className="rounded-lg bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs text-[#0F294A] dark:text-[#FAF8F5]">
                    <span className="font-bold text-[#0D9488] dark:text-[#5EEAD4]">
                      Móc nhớ bộ thủ:{' '}
                    </span>
                    <span>{currentFlashCard.radicalHook}</span>
                  </div>

                  {/* Short Example Sentence */}
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="flex flex-col gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="font-hanzi text-sm font-semibold text-[#0F294A] dark:text-[#FAF8F5]">
                        {currentFlashCard.exampleHanzi}
                      </p>
                      <p className="text-xs text-[#B45309] dark:text-[#D4AF37]">
                        {currentFlashCard.examplePinyin}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {currentFlashCard.exampleMeaning}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void speak(currentFlashCard.exampleHanzi, {
                          tag: `fc-ex-${currentFlashCard.hanzi}`,
                          rate: 0.9,
                        })
                      }
                      className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-[#D4AF37]/60 bg-[var(--bg-canvas)] px-3 py-1 text-xs font-semibold text-[#0F294A] dark:text-[#D4AF37] cursor-pointer"
                    >
                      <SpeakerWaveIcon
                        active={ttsPlaying && activeTag === `fc-ex-${currentFlashCard.hanzi}`}
                        loading={ttsLoading && activeTag === `fc-ex-${currentFlashCard.hanzi}`}
                        className="h-3.5 w-3.5 text-[#D4AF37]"
                      />
                      <span>Nghe ví dụ</span>
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsFlipped(true);
                  }}
                  className="mt-5 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-[var(--bg-surface)] px-4 py-1.5 text-xs font-semibold text-[#0F294A] dark:text-[#D4AF37] cursor-pointer"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Lật thẻ xem nghĩa, bộ thủ &amp; ví dụ</span>
                </button>
              )}
            </div>

            {/* 4 SRS Rating Buttons */}
            <div className="mt-5 space-y-2">
              <p className="text-center text-xs font-medium text-[var(--text-muted)]">
                Tự đánh giá mức độ nhớ để hệ thống xếp lịch ôn thông minh:
              </p>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <button
                  type="button"
                  onClick={() => handleRateFlashcard('forgot')}
                  className="flex min-h-[54px] flex-col items-center justify-center rounded-xl border border-[#D97706] bg-[#FFFBEB] px-3 py-2 text-center transition-colors hover:bg-[#FEF3C7] dark:bg-[#2A2212] cursor-pointer"
                >
                  <span className="text-xs font-bold text-[#B45309] dark:text-[#FCD34D]">
                    Quên
                  </span>
                  <span className="text-[11px] text-[#92400E] dark:text-[#FDE68A]">
                    Ôn ngay cuối hàng
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleRateFlashcard('hard')}
                  className="flex min-h-[54px] flex-col items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-center transition-colors hover:border-[#D4AF37] cursor-pointer"
                >
                  <span className="text-xs font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                    Khó
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    Hẹn 1 ngày
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleRateFlashcard('good')}
                  className="flex min-h-[54px] flex-col items-center justify-center rounded-xl border border-[#D4AF37] bg-[#FAF8F5] px-3 py-2 text-center transition-colors hover:bg-[#F3EDE0] dark:bg-[#20242D] cursor-pointer"
                >
                  <span className="text-xs font-bold text-[#0F294A] dark:text-[#D4AF37]">
                    Tạm nhớ
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    Hẹn 3 ngày
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleRateFlashcard('easy')}
                  className="flex min-h-[54px] flex-col items-center justify-center rounded-xl border border-[#0D9488] bg-[#F0FDFA] px-3 py-2 text-center transition-colors hover:bg-[#CCFBF1] dark:bg-[#0D9488]/20 cursor-pointer"
                >
                  <span className="text-xs font-bold text-[#0D9488] dark:text-[#5EEAD4]">
                    Rất thuộc
                  </span>
                  <span className="text-[11px] text-[#0F766E] dark:text-[#99F6E4]">
                    7 / 14 / 30 ngày
                  </span>
                </button>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                stopTTS();
                setStep('step2');
                setStep2Phase(drills.questions.length > 0 ? 'quiz' : 'match');
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-[#0F294A] hover:underline dark:text-[#D4AF37] cursor-pointer"
            >
              <span>Chuyển thẳng sang Bước 2 (Bài tập phản xạ)</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      )}

      {/* ================================================================= */}
      {/* STEP 2: 4-FORMAT INSTANT REFLEX DRILLS (NO AI API CALL)           */}
      {/* ================================================================= */}
      {step === 'step2' && (
        <section aria-label="Bước 2: Bài tập phản xạ tức thì" className="space-y-4">
          {/* Quick Practice Toggles */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <button
                type="button"
                role="switch"
                aria-checked={autoPlayOnNext}
                onClick={onToggleAutoPlay}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1 font-semibold transition-colors cursor-pointer ${
                  autoPlayOnNext
                    ? 'border-[#0D9488] bg-[#F0FDFA] text-[#0D9488] dark:bg-[#0D9488]/20 dark:text-[#5EEAD4]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)]'
                }`}
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span>Tự phát âm khi sang câu mới: {autoPlayOnNext ? 'Bật' : 'Tắt'}</span>
              </button>

              <button
                type="button"
                role="switch"
                aria-checked={hanziOnlyExamMode}
                onClick={onToggleHanziOnly}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1 font-semibold transition-colors cursor-pointer ${
                  hanziOnlyExamMode
                    ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)]'
                }`}
              >
                {hanziOnlyExamMode ? <EyeOff className="h-3.5 w-3.5 text-[#D4AF37]" /> : <Eye className="h-3.5 w-3.5" />}
                <span>Chỉ hiện chữ Hán (Luyện thi thật): {hanziOnlyExamMode ? 'Bật' : 'Tắt'}</span>
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs font-mono-tabular text-[var(--text-muted)]">
              <span>Đúng: <strong className="text-[#0D9488]">{quizCorrectCount}</strong></span>
              <span>·</span>
              <span>Nhầm: <strong className="text-[#D97706]">{quizWrongCount}</strong></span>
            </div>
          </div>

          {/* Phase A: Choice Drills (1. Listen->Hanzi, 2. Hanzi->Tone-trap Pinyin, 3. Cloze) */}
          {step2Phase === 'quiz' && currentQuizQuestion ? (
            <div className="mx-auto max-w-2xl rounded-2xl border border-[#D4AF37]/60 bg-[var(--bg-surface)] p-5 sm:p-7 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
                  {currentQuizQuestion.kind === 'listen_choice'
                    ? 'Dạng 1 · Nghe Bắc Kinh → Chọn chữ & nghĩa'
                    : currentQuizQuestion.kind === 'hanzi_pinyin'
                    ? 'Dạng 2 · Nhìn chữ Hán → Phân biệt đúng thanh điệu'
                    : 'Dạng 3 · Điền từ vào chỗ trống'}
                </span>
                <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
                  Câu {quizIndex + 1} / {drills.questions.length}
                </span>
              </div>

              <div className="space-y-3">
                <h3 className="text-base font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                  {currentQuizQuestion.prompt}
                </h3>

                {currentQuizQuestion.promptSub && (
                  <div className="rounded-xl bg-[#FAF8F5] px-4 py-4 text-center dark:bg-[#171A21]">
                    <p
                      className={`font-hanzi font-bold text-[#0F294A] dark:text-[#FAF8F5] ${
                        currentQuizQuestion.kind === 'hanzi_pinyin' ? 'text-4xl sm:text-5xl' : 'text-xl sm:text-2xl'
                      }`}
                    >
                      {currentQuizQuestion.promptSub}
                    </p>
                    {currentQuizQuestion.kind === 'cloze_blank' &&
                      !hanziOnlyExamMode &&
                      beginnerAssist && (
                        <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                          Gợi ý nghĩa câu: {currentQuizQuestion.target.exampleMeaning}
                        </p>
                      )}
                  </div>
                )}

                {currentQuizQuestion.audioText && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void speak(currentQuizQuestion.audioText!, {
                          tag: `q-1x-${currentQuizQuestion.id}`,
                          rate: 1.0,
                        })
                      }
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A1D36] cursor-pointer"
                    >
                      <SpeakerWaveIcon
                        active={ttsPlaying && activeTag === `q-1x-${currentQuizQuestion.id}`}
                        loading={ttsLoading && activeTag === `q-1x-${currentQuizQuestion.id}`}
                        className="h-4 w-4 text-[#D4AF37]"
                      />
                      <span>Nghe chuẩn 1.0x</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        void speak(currentQuizQuestion.audioText!, {
                          tag: `q-075x-${currentQuizQuestion.id}`,
                          rate: 0.75,
                        })
                      }
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#D4AF37]/70 bg-[#FAF8F5] px-4 py-2 text-xs font-semibold text-[#0F294A] dark:bg-[#20242D] dark:text-[#FAF8F5] cursor-pointer"
                    >
                      <Volume2 className="h-3.5 w-3.5 text-[#D4AF37]" />
                      <span>Nghe chậm 0.75x</span>
                    </button>
                  </div>
                )}
              </div>

              {/* 4 Answer Options */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {currentQuizQuestion.options.map((opt, idx) => {
                  const isAnswered = selectedOption !== null;
                  const isChosen = selectedOption === opt.value;
                  const isCorrectOpt = opt.value === currentQuizQuestion.correctValue;

                  let cardCls =
                    'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]';
                  if (isAnswered) {
                    if (isCorrectOpt) {
                      cardCls =
                        'border-[#0D9488] bg-[#F0FDFA] text-[#0D9488] dark:bg-[#0D9488]/20 dark:text-[#5EEAD4]';
                    } else if (isChosen) {
                      cardCls =
                        'border-[#D97706] bg-[#FFFBEB] text-[#B45309] dark:bg-[#2A2212] dark:text-[#FCD34D]';
                    } else {
                      cardCls =
                        'border-[var(--border-hairline)] bg-[var(--bg-canvas)] opacity-60';
                    }
                  }

                  const hideSubLabel =
                    hanziOnlyExamMode && currentQuizQuestion.kind === 'cloze_blank';

                  return (
                    <button
                      key={`${opt.value}-${idx}`}
                      type="button"
                      disabled={isAnswered}
                      onClick={() => handleSelectQuizOption(opt.value)}
                      className={`flex min-h-[58px] items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors cursor-pointer disabled:cursor-default ${cardCls}`}
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-current/25 text-xs font-bold">
                        {OPTION_LETTERS[idx] ?? idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p
                          className={`${
                            currentQuizQuestion.kind === 'hanzi_pinyin'
                              ? 'text-base font-bold'
                              : 'font-hanzi text-lg font-bold'
                          }`}
                        >
                          {opt.label}
                        </p>
                        {opt.subLabel && !hideSubLabel && (
                          <p className="truncate text-xs opacity-85">{opt.subLabel}</p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Instant 1-line Explanation & Replay */}
              {selectedOption !== null && (
                <div
                  className={`rounded-xl border p-4 space-y-3 ${
                    selectedOption === currentQuizQuestion.correctValue
                      ? 'border-[#0D9488]/50 bg-[#F0FDFA] dark:bg-[#0D9488]/15'
                      : 'border-[#D97706]/55 bg-[#FFFBEB] dark:bg-[#2A2212]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p
                      className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                        selectedOption === currentQuizQuestion.correctValue
                          ? 'text-[#0D9488] dark:text-[#5EEAD4]'
                          : 'text-[#B45309] dark:text-[#FCD34D]'
                      }`}
                    >
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>
                        {selectedOption === currentQuizQuestion.correctValue
                          ? 'Chính xác!'
                          : 'Chưa chuẩn — xem lại ngay để nhớ lâu:'}
                      </span>
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        void speak(currentQuizQuestion.target.hanzi, {
                          tag: `q-replay-${currentQuizQuestion.id}`,
                          rate: 0.75,
                        })
                      }
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-current/25 bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[#0F294A] dark:text-[#FAF8F5] cursor-pointer"
                    >
                      <Volume2 className="h-3.5 w-3.5 text-[#D4AF37]" />
                      <span>Nghe lại từ mẫu</span>
                    </button>
                  </div>

                  <p className="text-xs leading-relaxed text-[var(--text-ink)]">
                    {currentQuizQuestion.explanation}
                  </p>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleNextQuizQuestion}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#0F294A] px-5 py-2 text-xs font-bold text-white hover:bg-[#0A1D36] cursor-pointer"
                    >
                      <span>
                        {quizIndex + 1 < drills.questions.length
                          ? 'Câu tiếp theo'
                          : drills.matchRounds.length > 0
                          ? 'Sang Ghép cặp siêu tốc'
                          : 'Sang Bước 3 · Luyện nói'}
                      </span>
                      <ArrowRight className="h-4 w-4 text-[#D4AF37]" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Phase B: Touch-Friendly 5x5 Speed Pair Matching */
            <div className="mx-auto max-w-3xl rounded-2xl border border-[#D4AF37]/60 bg-[var(--bg-surface)] p-5 sm:p-7 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
                    Dạng 4 · Ghép cặp siêu tốc ({leftTiles.length} cặp)
                  </p>
                  <h3 className="text-base font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                    Chạm 1 ô Chữ Hán bên trái rồi chạm ô Nghĩa tương ứng bên phải
                  </h3>
                </div>
                <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
                  Lượt {matchRoundIndex + 1} / {Math.max(1, drills.matchRounds.length)}
                </span>
              </div>

              {leftTiles.length === 0 ? (
                <div className="text-center py-6 space-y-3">
                  <p className="text-sm text-[var(--text-muted)]">
                    Chặng này ít hơn 3 từ — chuyển thẳng sang bước Luyện nói!
                  </p>
                  <button
                    type="button"
                    onClick={() => setStep('step3')}
                    className="min-h-[44px] rounded-xl bg-[#0F294A] px-5 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    Sang Bước 3 →
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                  {/* Left Column: Hanzi */}
                  <div className="space-y-2.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Chữ Hán
                    </p>
                    {leftTiles.map((item) => {
                      const isMatched = matchedHanziSet.has(item.hanzi);
                      const isSelected = selectedLeftHanzi === item.hanzi;
                      const isError =
                        matchPairFeedback &&
                        !matchPairFeedback.ok &&
                        matchPairFeedback.left === item.hanzi;

                      let cls =
                        'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[#0F294A] dark:text-[#FAF8F5] hover:border-[#D4AF37]';
                      if (isMatched) {
                        cls =
                          'border-[#0D9488] bg-[#F0FDFA] text-[#0D9488] dark:bg-[#0D9488]/20 dark:text-[#5EEAD4]';
                      } else if (isError) {
                        cls =
                          'border-[#D97706] bg-[#FFFBEB] text-[#B45309] dark:bg-[#2A2212] dark:text-[#FCD34D]';
                      } else if (isSelected) {
                        cls = 'border-[#D4AF37] bg-[#0F294A] text-white';
                      }

                      return (
                        <button
                          key={`left-${item.hanzi}`}
                          type="button"
                          disabled={isMatched}
                          onClick={() => {
                            if (matchPairFeedback) return;
                            setSelectedLeftHanzi(item.hanzi);
                            if (autoPlayOnNext) {
                              void speak(item.hanzi, {
                                tag: `tap-l-${item.hanzi}`,
                                rate: 1.0,
                              });
                            }
                          }}
                          className={`flex min-h-[58px] w-full flex-col items-center justify-center rounded-xl border px-3 py-2 transition-colors cursor-pointer disabled:cursor-default ${cls}`}
                        >
                          <span className="font-hanzi text-xl font-bold">{item.hanzi}</span>
                          {!hanziOnlyExamMode && beginnerAssist && (
                            <span className="text-[11px] opacity-80">{item.pinyin}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Right Column: Vietnamese Meaning */}
                  <div className="space-y-2.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Nghĩa tiếng Việt
                    </p>
                    {rightTiles.map((item) => {
                      const isMatched = matchedHanziSet.has(item.hanzi);
                      const isError =
                        matchPairFeedback &&
                        !matchPairFeedback.ok &&
                        matchPairFeedback.right === item.hanzi;

                      let cls =
                        'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]';
                      if (isMatched) {
                        cls =
                          'border-[#0D9488] bg-[#F0FDFA] text-[#0D9488] dark:bg-[#0D9488]/20 dark:text-[#5EEAD4]';
                      } else if (isError) {
                        cls =
                          'border-[#D97706] bg-[#FFFBEB] text-[#B45309] dark:bg-[#2A2212] dark:text-[#FCD34D]';
                      }

                      return (
                        <button
                          key={`right-${item.hanzi}`}
                          type="button"
                          disabled={isMatched || !selectedLeftHanzi}
                          onClick={() => handleTapRightTile(item)}
                          className={`flex min-h-[58px] w-full items-center justify-center rounded-xl border px-3 py-2 text-center text-xs font-semibold transition-colors cursor-pointer disabled:cursor-default sm:text-sm ${cls}`}
                        >
                          <span>{item.meaning}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setStep('step3')}
                  className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-[#0F294A] hover:underline dark:text-[#D4AF37] cursor-pointer"
                >
                  <span>Sang Bước 3 · Luyện nói</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* ================================================================= */}
      {/* STEP 3: OPTIONAL SPEAKING CONSOLIDATION (EXISTING AI GRADER)      */}
      {/* ================================================================= */}
      {step === 'step3' && (
        <section aria-label="Bước 3: Luyện nói chốt nhớ" className="mx-auto max-w-2xl space-y-4">
          <div className="rounded-2xl border border-[#D4AF37]/60 bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
                  Bước 3 · Luyện nói chốt nhớ (Tùy chọn)
                </p>
                <h3 className="text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                  Đọc to {speakingCandidates.length} từ trọng tâm để khắc sâu phản xạ miệng
                </h3>
              </div>

              <button
                type="button"
                onClick={() => {
                  stopTTS();
                  setStep('step4');
                }}
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 self-start rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-muted)] hover:border-[#D4AF37] hover:text-[#0F294A] cursor-pointer sm:self-center"
              >
                <SkipForward className="h-3.5 w-3.5" />
                <span>Bỏ qua (đang ở nơi ồn)</span>
              </button>
            </div>

            {speakingCandidates.length > 0 && (
              <>
                <div className="flex flex-wrap gap-2">
                  {speakingCandidates.map((word, idx) => {
                    const active = idx === speakingIdx;
                    return (
                      <button
                        key={word.hanzi}
                        type="button"
                        onClick={() => setSpeakingIdx(idx)}
                        className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]'
                        }`}
                      >
                        <Mic className="h-3.5 w-3.5 text-[#D4AF37]" />
                        <span className="font-hanzi text-base">{word.hanzi}</span>
                        <span className="opacity-80">({word.pinyin})</span>
                      </button>
                    );
                  })}
                </div>

                {speakingCandidates[speakingIdx] && (
                  <BeijingPhoneticRecorder
                    key={speakingCandidates[speakingIdx].hanzi}
                    targetSentence={speakingCandidates[speakingIdx].hanzi}
                    targetPinyin={speakingCandidates[speakingIdx].pinyin}
                    meaning={speakingCandidates[speakingIdx].meaning}
                  />
                )}
              </>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => {
                  stopTTS();
                  setStep('step4');
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-2 text-xs font-bold text-[#0F294A] hover:bg-[#E5C158] cursor-pointer"
              >
                <span>Hoàn tất &amp; Xem Tổng kết chặng</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* ================================================================= */}
      {/* STEP 4: SESSION SUMMARY & INSTANT MISSED-WORD REVIEW              */}
      {/* ================================================================= */}
      {step === 'step4' && (
        <section aria-label="Bước 4: Tổng kết chặng" className="mx-auto max-w-2xl space-y-4">
          <div className="rounded-2xl border border-[#D4AF37]/70 bg-[var(--bg-surface)] p-6 sm:p-8 space-y-6">
            <div className="flex items-start gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#0F294A] text-[#D4AF37]">
                <Award className="h-6 w-6" />
              </span>
              <div>
                <p className="text-xs font-semibold text-[#0D9488] dark:text-[#5EEAD4]">
                  Hoàn thành phiên ghi nhớ sâu
                </p>
                <h3 className="font-display mt-0.5 text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                  Tổng kết: {sessionTitle}
                </h3>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Lịch ôn tập ngắt quãng (SRS) đã được lưu tự động cho toàn bộ từ trong chặng này.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 text-center">
                <p className="text-[11px] text-[var(--text-muted)]">Số từ đã học</p>
                <p className="mt-1 font-mono-tabular text-2xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                  {initialWords.length}
                </p>
              </div>
              <div className="rounded-xl border border-[#0D9488]/40 bg-[#F0FDFA] p-3.5 text-center dark:bg-[#0D9488]/15">
                <p className="text-[11px] text-[#0D9488] dark:text-[#5EEAD4]">Phản xạ đúng</p>
                <p className="mt-1 font-mono-tabular text-2xl font-bold text-[#0D9488] dark:text-[#5EEAD4]">
                  {quizCorrectCount}
                </p>
              </div>
              <div className="rounded-xl border border-[#D97706]/40 bg-[#FFFBEB] p-3.5 text-center dark:bg-[#2A2212]">
                <p className="text-[11px] text-[#B45309] dark:text-[#FCD34D]">Cần lưu ý</p>
                <p className="mt-1 font-mono-tabular text-2xl font-bold text-[#B45309] dark:text-[#FCD34D]">
                  {allMissedWords.length}
                </p>
              </div>
            </div>

            {allMissedWords.length > 0 ? (
              <div className="space-y-2.5">
                <p className="text-xs font-bold text-[#B45309] dark:text-[#D4AF37]">
                  Danh sách {allMissedWords.length} từ vừa nhầm hoặc đánh dấu Quên:
                </p>
                <div className="divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                  {allMissedWords.map((w) => (
                    <div
                      key={`sum-${w.hanzi}`}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                          <span className="font-hanzi text-lg mr-2">{w.hanzi}</span>
                          <span className="text-[#B45309] dark:text-[#D4AF37]">{w.pinyin}</span>
                          <span className="mx-1.5 text-[var(--text-muted)]">·</span>
                          <span>{w.meaning}</span>
                        </p>
                        <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                          {w.radicalHook}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          void speak(w.hanzi, { tag: `sum-${w.hanzi}`, rate: 0.75 })
                        }
                        className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-[#D4AF37]/60 bg-[var(--bg-surface)] px-3 py-1 text-xs font-semibold text-[#0F294A] dark:text-[#D4AF37] cursor-pointer"
                      >
                        <Volume2 className="h-3.5 w-3.5 text-[#D4AF37]" />
                        <span>Nghe 0.75x</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-[#0D9488]/45 bg-[#F0FDFA] p-4 text-xs font-medium text-[#0D9488] dark:bg-[#0D9488]/15 dark:text-[#5EEAD4]">
                Tuyệt vời! Bạn đã vượt qua chặng này mà không nhầm từ nào.
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex flex-wrap items-center gap-2.5">
                {allMissedWords.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      onStartCustomSession(
                        allMissedWords,
                        `Ôn lại ${allMissedWords.length} từ vừa nhầm`,
                        'step1'
                      )
                    }
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-2.5 text-xs font-bold text-[#0F294A] hover:bg-[#E5C158] cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>Ôn lại {allMissedWords.length} từ vừa nhầm</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onStartNextNewBatch}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#0F294A] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#0A1D36] cursor-pointer"
                >
                  <Sparkles className="h-4 w-4 text-[#D4AF37]" />
                  <span>Học chặng 10 từ tiếp theo</span>
                </button>
              </div>

              <button
                type="button"
                onClick={onBackToOverview}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-semibold text-[var(--text-ink)] hover:border-[#D4AF37] cursor-pointer"
              >
                <Layers className="h-3.5 w-3.5" />
                <span>Về bảng việc hôm nay</span>
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
