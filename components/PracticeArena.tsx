'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Shuffle,
  Volume2,
  X,
} from 'lucide-react';
import { sanitizeMediaUrl, type VocabItem } from '@/lib/types';
import { playVocabAudio } from '@/lib/vocabAudio';

interface PracticeArenaProps {
  vocabList: VocabItem[];
  compact?: boolean;
}

type PracticeTab = 'flashcard' | 'quiz' | 'match';

interface QuizQuestion {
  item: VocabItem;
  options: string[];
  correctAnswer: string;
}

interface MatchCard {
  pairId: number;
  item: VocabItem;
}

function shuffleArray<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildQuizQuestions(vocabList: VocabItem[], shouldShuffle: boolean): QuizQuestion[] {
  const ordered = shouldShuffle ? shuffleArray(vocabList) : [...vocabList];
  const allMeanings = Array.from(
    new Set(vocabList.map((v) => v.meaning.trim()).filter(Boolean))
  );

  return ordered.map((item) => {
    const correctAnswer = item.meaning.trim() || item.pinyin || item.hanzi;
    const distractors = allMeanings.filter((m) => m !== correctAnswer);
    const chosenDistractors = (shouldShuffle ? shuffleArray(distractors) : distractors).slice(
      0,
      3
    );
    const rawOptions = [correctAnswer, ...chosenDistractors];
    const options = shouldShuffle ? shuffleArray(rawOptions) : rawOptions;
    return { item, options, correctAnswer };
  });
}

function buildMatchRound(vocabList: VocabItem[], shouldShuffle: boolean) {
  const pool = shouldShuffle ? shuffleArray(vocabList) : [...vocabList];
  const roundItems = pool.slice(0, Math.min(6, pool.length));
  const pairs: MatchCard[] = roundItems.map((item, idx) => ({
    pairId: idx,
    item,
  }));
  return {
    leftCards: shouldShuffle ? shuffleArray(pairs) : pairs,
    rightCards: shouldShuffle ? shuffleArray(pairs) : [...pairs].reverse(),
  };
}

export function PracticeArena({ vocabList, compact = false }: PracticeArenaProps) {
  const [activeTab, setActiveTab] = useState<PracticeTab>('flashcard');
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const quizTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const matchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Flashcard state
  const [cards, setCards] = useState<VocabItem[]>(() => [...vocabList]);
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [speakingCard, setSpeakingCard] = useState(false);
  const [failedFlashImg, setFailedFlashImg] = useState<Record<number, boolean>>({});

  // Quiz state
  const [questions, setQuestions] = useState<QuizQuestion[]>(() =>
    buildQuizQuestions(vocabList, false)
  );
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [quizFinished, setQuizFinished] = useState(false);
  const [failedQuizImg, setFailedQuizImg] = useState<Record<number, boolean>>({});

  // Match state
  const [matchRound, setMatchRound] = useState(() => buildMatchRound(vocabList, false));
  const [selectedLeftId, setSelectedLeftId] = useState<number | null>(null);
  const [selectedRightId, setSelectedRightId] = useState<number | null>(null);
  const [matchedIds, setMatchedIds] = useState<number[]>([]);
  const [mismatchPair, setMismatchPair] = useState<{ left: number; right: number } | null>(
    null
  );

  // Cleanly initialize randomized quiz & match rounds on client after hydration
  useEffect(() => {
    setCards([...vocabList]);
    setCardIndex(0);
    setIsFlipped(false);
    setFailedFlashImg({});

    setQuestions(buildQuizQuestions(vocabList, true));
    setQuizIndex(0);
    setQuizScore(0);
    setSelectedOption(null);
    setQuizFinished(false);
    setFailedQuizImg({});

    setMatchRound(buildMatchRound(vocabList, true));
    setSelectedLeftId(null);
    setSelectedRightId(null);
    setMatchedIds([]);
    setMismatchPair(null);
  }, [vocabList]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (quizTimerRef.current) clearTimeout(quizTimerRef.current);
      if (matchTimerRef.current) clearTimeout(matchTimerRef.current);
    };
  }, []);

  if (vocabList.length === 0) {
    return (
      <section className="rounded-xl border border-[#E5E0D8] bg-white p-6 text-sm text-[#57534E]">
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

  const handleRestartQuiz = () => {
    if (quizTimerRef.current) clearTimeout(quizTimerRef.current);
    setQuestions(buildQuizQuestions(vocabList, true));
    setQuizIndex(0);
    setQuizScore(0);
    setSelectedOption(null);
    setQuizFinished(false);
    setFailedQuizImg({});
  };

  const handleSelectQuizOption = (option: string) => {
    if (selectedOption !== null || quizFinished) return;
    const currentQ = questions[quizIndex];
    if (!currentQ) return;

    setSelectedOption(option);
    if (option === currentQ.correctAnswer) {
      setQuizScore((prev) => prev + 1);
    }

    playVocabAudio({
      hanzi: currentQ.item.hanzi,
      audioUrl: currentQ.item.audio_url,
      audioRef,
    });

    quizTimerRef.current = setTimeout(() => {
      if (quizIndex + 1 >= questions.length) {
        setQuizFinished(true);
      } else {
        setQuizIndex((prev) => prev + 1);
        setSelectedOption(null);
      }
    }, 1100);
  };

  const handleNewMatchRound = () => {
    if (matchTimerRef.current) clearTimeout(matchTimerRef.current);
    setMatchRound(buildMatchRound(vocabList, true));
    setSelectedLeftId(null);
    setSelectedRightId(null);
    setMatchedIds([]);
    setMismatchPair(null);
  };

  const evaluateMatchPair = (leftId: number, rightId: number) => {
    if (leftId === rightId) {
      setMatchedIds((prev) => (prev.includes(leftId) ? prev : [...prev, leftId]));
      setSelectedLeftId(null);
      setSelectedRightId(null);
      return;
    }

    setMismatchPair({ left: leftId, right: rightId });
    matchTimerRef.current = setTimeout(() => {
      setMismatchPair(null);
      setSelectedLeftId(null);
      setSelectedRightId(null);
    }, 500);
  };

  const handleSelectLeftMatch = (pairId: number) => {
    if (mismatchPair || matchedIds.includes(pairId)) return;
    if (selectedLeftId === pairId) {
      setSelectedLeftId(null);
      return;
    }
    setSelectedLeftId(pairId);
    if (selectedRightId !== null) {
      evaluateMatchPair(pairId, selectedRightId);
    }
  };

  const handleSelectRightMatch = (pairId: number) => {
    if (mismatchPair || matchedIds.includes(pairId)) return;
    if (selectedRightId === pairId) {
      setSelectedRightId(null);
      return;
    }
    setSelectedRightId(pairId);
    if (selectedLeftId !== null) {
      evaluateMatchPair(selectedLeftId, pairId);
    }
  };

  const currentCard = cards[cardIndex] ?? cards[0];
  const currentCardImg = currentCard ? sanitizeMediaUrl(currentCard.image_url) : undefined;
  const currentQuestion = questions[quizIndex] ?? questions[0];
  const currentQuestionImg = currentQuestion
    ? sanitizeMediaUrl(currentQuestion.item.image_url)
    : undefined;
  const allMatched =
    matchRound.leftCards.length > 0 && matchedIds.length === matchRound.leftCards.length;

  return (
    <section
      aria-label="Luyện tập tương tác"
      className="rounded-xl border border-[#E5E0D8] bg-white"
    >
      {/* Header & 3 Practice Mode Tabs */}
      <div className="flex flex-col gap-3 border-b border-[#E5E0D8] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div>
          <h2 className="font-display text-base font-semibold text-[#1C1917]">
            Luyện tập tương tác
          </h2>
          <p className="text-xs text-[#57534E]">
            Ôn nhớ {vocabList.length} từ vựng với Flashcard, Trắc nghiệm và Nối từ
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Chế độ luyện tập"
          className="flex items-center gap-1 rounded-lg border border-[#E5E0D8] bg-[#F3F1EC] p-1"
        >
          {(
            [
              { id: 'flashcard', label: 'Flashcard' },
              { id: 'quiz', label: 'Trắc nghiệm' },
              { id: 'match', label: 'Nối từ' },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#B91C1C] text-white shadow-xs'
                    : 'text-[#57534E] hover:bg-white/60 hover:text-[#1C1917]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className={compact ? 'p-4' : 'p-5 sm:p-6'}>
        {/* TAB 1: FLASHCARD */}
        {activeTab === 'flashcard' && currentCard && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3 text-xs text-[#57534E]">
              <span className="font-mono-tabular font-semibold text-[#1C1917]">
                Thẻ {cardIndex + 1} / {cards.length}
              </span>
              <button
                type="button"
                onClick={handleShuffleFlashcards}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] px-3 py-1.5 text-xs font-semibold text-[#1C1917] transition-colors hover:bg-[#F3F1EC] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Shuffle className="h-3.5 w-3.5 text-[#B91C1C]" />
                <span>Trộn ngẫu nhiên & Học lại</span>
              </button>
            </div>

            {/* Progress Bar */}
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F3F1EC]">
              <div
                className="h-full rounded-full bg-[#B91C1C] transition-all duration-200"
                style={{ width: `${((cardIndex + 1) / cards.length) * 100}%` }}
              />
            </div>

            {/* 3D Flip Card */}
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
                className={`preserve-3d relative w-full cursor-pointer transition-transform duration-300 ${
                  compact ? 'min-h-[220px]' : 'min-h-[260px]'
                } ${isFlipped ? 'rotate-y-180' : ''}`}
              >
                {/* Front Face */}
                <div className="backface-hidden absolute inset-0 flex flex-col items-center justify-center rounded-2xl border border-[#E5E0D8] bg-[#FAF9F6] p-6 text-center">
                  {currentCardImg && !failedFlashImg[cardIndex] && (
                    <img
                      src={currentCardImg}
                      alt={`Minh họa ${currentCard.hanzi}`}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedFlashImg((prev) => ({ ...prev, [cardIndex]: true }))
                      }
                      className="mb-3 h-20 w-20 rounded-xl border border-[#E5E0D8] object-cover"
                    />
                  )}

                  <p
                    className={`font-hanzi font-semibold text-[#1C1917] ${
                      compact ? 'text-4xl' : 'text-5xl'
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
                        audioRef,
                        onStart: () => setSpeakingCard(true),
                        onEnd: () => setSpeakingCard(false),
                      });
                    }}
                    aria-label={`Nghe phát âm ${currentCard.hanzi}`}
                    className={`mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      speakingCard
                        ? 'border-[#B91C1C] bg-[#B91C1C] text-white'
                        : 'border-[#E5E0D8] bg-white text-[#1C1917] hover:bg-[#F3F1EC]'
                    }`}
                  >
                    <Volume2 className="h-4 w-4" />
                    <span>Nghe phát âm</span>
                  </button>

                  <p className="mt-3 text-[11px] text-[#57534E]">
                    Chạm vào thẻ để lật xem Pinyin & nghĩa
                  </p>
                </div>

                {/* Back Face */}
                <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col items-center justify-center rounded-2xl border border-[#B91C1C]/30 bg-white p-6 text-center">
                  <p className="text-2xl font-bold text-[#B91C1C]">{currentCard.pinyin}</p>
                  <p className="mt-2 max-w-md text-lg font-medium text-[#1C1917]">
                    {currentCard.meaning}
                  </p>
                  <p className="font-hanzi mt-4 text-lg text-[#57534E]">
                    {currentCard.hanzi}
                  </p>
                  <p className="mt-3 text-[11px] text-[#57534E]">
                    Chạm lại để quay về mặt trước
                  </p>
                </div>
              </div>
            </div>

            {/* Prev / Next Navigation */}
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={cardIndex === 0}
                onClick={() => {
                  setIsFlipped(false);
                  setCardIndex((prev) => Math.max(0, prev - 1));
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#E5E0D8] bg-white px-4 py-2 text-xs font-semibold text-[#1C1917] transition-colors hover:bg-[#F3F1EC] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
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
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#1C1917] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1C1917]/90 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
              >
                <span>Sau</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: TRẮC NGHIỆM */}
        {activeTab === 'quiz' && (
          <div>
            {quizFinished ? (
              <div className="rounded-2xl border border-[#E5E0D8] bg-[#FAF9F6] p-6 text-center">
                <p className="text-xs font-semibold text-[#0F766E]">Hoàn thành bài kiểm tra</p>
                <p className="font-display font-mono-tabular mt-2 text-4xl font-bold text-[#1C1917]">
                  {quizScore} / {questions.length}
                </p>
                <p className="mt-2 text-sm text-[#57534E]">
                  {quizScore === questions.length
                    ? 'Xuất sắc! Bạn đã trả lời đúng toàn bộ từ vựng trong bài.'
                    : 'Hãy tiếp tục luyện tập lại với bộ đề xáo trộn mới để ghi nhớ sâu hơn.'}
                </p>
                <button
                  type="button"
                  onClick={handleRestartQuiz}
                  className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#B91C1C] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#991B1B] cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Làm lại (Đề mới ngẫu nhiên)</span>
                </button>
              </div>
            ) : (
              currentQuestion && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3 text-xs text-[#57534E]">
                    <span className="font-mono-tabular font-semibold text-[#1C1917]">
                      Câu {quizIndex + 1} / {questions.length}
                    </span>
                    <span className="font-mono-tabular">
                      Điểm hiện tại: <strong className="text-[#1C1917]">{quizScore}</strong>
                    </span>
                  </div>

                  <div className="flex flex-col items-center rounded-2xl border border-[#E5E0D8] bg-[#FAF9F6] p-5 text-center">
                    {currentQuestionImg && !failedQuizImg[quizIndex] && (
                      <img
                        src={currentQuestionImg}
                        alt={`Minh họa ${currentQuestion.item.hanzi}`}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedQuizImg((prev) => ({ ...prev, [quizIndex]: true }))
                        }
                        className="mb-3 h-20 w-20 rounded-xl border border-[#E5E0D8] object-cover"
                      />
                    )}
                    <p
                      className={`font-hanzi font-semibold text-[#1C1917] ${
                        compact ? 'text-4xl' : 'text-5xl'
                      }`}
                    >
                      {currentQuestion.item.hanzi}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        playVocabAudio({
                          hanzi: currentQuestion.item.hanzi,
                          audioUrl: currentQuestion.item.audio_url,
                          audioRef,
                        })
                      }
                      aria-label={`Nghe phát âm ${currentQuestion.item.hanzi}`}
                      className="mt-3 inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E5E0D8] bg-white px-3 py-1.5 text-xs font-semibold text-[#1C1917] hover:bg-[#F3F1EC] cursor-pointer"
                    >
                      <Volume2 className="h-4 w-4 text-[#B91C1C]" />
                      <span>Nghe phát âm</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {currentQuestion.options.map((opt, idx) => {
                      const isAnswered = selectedOption !== null;
                      const isCorrectOpt = opt === currentQuestion.correctAnswer;
                      const isSelectedOpt = opt === selectedOption;

                      let btnStyle =
                        'border-[#E5E0D8] bg-white text-[#1C1917] hover:border-[#1C1917]/40 hover:bg-[#FAF9F6]';
                      if (isAnswered) {
                        if (isCorrectOpt) {
                          btnStyle = 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]';
                        } else if (isSelectedOpt) {
                          btnStyle = 'border-[#B91C1C] bg-[#FEF2F2] text-[#991B1B]';
                        } else {
                          btnStyle = 'border-[#E5E0D8] bg-white text-[#57534E] opacity-60';
                        }
                      }

                      return (
                        <button
                          key={`${opt}-${idx}`}
                          type="button"
                          disabled={isAnswered}
                          onClick={() => handleSelectQuizOption(opt)}
                          className={`flex min-h-[48px] items-center justify-between gap-2 rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors cursor-pointer disabled:cursor-default ${btnStyle}`}
                        >
                          <span>
                            <span className="mr-2 font-mono-tabular text-xs font-semibold opacity-70">
                              {String.fromCharCode(65 + idx)}.
                            </span>
                            {opt}
                          </span>
                          {isAnswered && isCorrectOpt && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold shrink-0">
                              <Check className="h-4 w-4" />
                              Đúng
                            </span>
                          )}
                          {isAnswered && isSelectedOpt && !isCorrectOpt && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold shrink-0">
                              <X className="h-4 w-4" />
                              Sai
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )
            )}
          </div>
        )}

        {/* TAB 3: NỐI TỪ */}
        {activeTab === 'match' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E]">
              <span className="font-mono-tabular">
                Đã ghép:{' '}
                <strong className="text-[#1C1917]">
                  {matchedIds.length} / {matchRound.leftCards.length}
                </strong>{' '}
                cặp
              </span>
              <button
                type="button"
                onClick={handleNewMatchRound}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] px-3 py-1.5 text-xs font-semibold text-[#1C1917] transition-colors hover:bg-[#F3F1EC] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Shuffle className="h-3.5 w-3.5 text-[#B91C1C]" />
                <span>Chơi ván mới (Ngẫu nhiên)</span>
              </button>
            </div>

            {allMatched && (
              <div
                role="status"
                className="flex flex-col items-center justify-between gap-3 rounded-xl border border-[#0F766E]/30 bg-[#F0FDFA] p-4 text-center sm:flex-row sm:text-left"
              >
                <div>
                  <p className="text-sm font-semibold text-[#0F766E]">
                    Chúc mừng! Bạn đã nối chính xác toàn bộ {matchRound.leftCards.length} cặp từ.
                  </p>
                  <p className="mt-0.5 text-xs text-[#0F766E]/80">
                    Bấm chơi ván mới để luyện thêm bộ từ ngẫu nhiên khác trong bài.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleNewMatchRound}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F766E]/90 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  <span>Chơi ván mới (Ngẫu nhiên)</span>
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              {/* Left Column: Hanzi + Speaker */}
              <div className="space-y-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#57534E]">
                  Chữ Hán
                </p>
                {matchRound.leftCards.map((card) => {
                  const isMatched = matchedIds.includes(card.pairId);
                  const isError = mismatchPair?.left === card.pairId;
                  const isSelected = selectedLeftId === card.pairId;

                  let style =
                    'border-[#E5E0D8] bg-white text-[#1C1917] hover:border-[#1C1917]/40';
                  if (isMatched) {
                    style = 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] cursor-default';
                  } else if (isError) {
                    style = 'border-[#B91C1C] bg-[#FEF2F2] text-[#991B1B]';
                  } else if (isSelected) {
                    style = 'border-[#B91C1C] bg-[#FAF9F6] ring-1 ring-[#B91C1C]/30';
                  }

                  return (
                    <div
                      key={`left-${card.pairId}`}
                      role="button"
                      tabIndex={isMatched ? -1 : 0}
                      aria-disabled={isMatched}
                      onClick={() => handleSelectLeftMatch(card.pairId)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectLeftMatch(card.pairId);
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
                            audioRef,
                          });
                        }}
                        aria-label={`Nghe phát âm ${card.item.hanzi}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#57534E] hover:bg-[#F3F1EC] hover:text-[#B91C1C] shrink-0 cursor-pointer"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Right Column: Vietnamese Meaning */}
              <div className="space-y-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#57534E]">
                  Nghĩa tiếng Việt
                </p>
                {matchRound.rightCards.map((card) => {
                  const isMatched = matchedIds.includes(card.pairId);
                  const isError = mismatchPair?.right === card.pairId;
                  const isSelected = selectedRightId === card.pairId;

                  let style =
                    'border-[#E5E0D8] bg-white text-[#1C1917] hover:border-[#1C1917]/40';
                  if (isMatched) {
                    style = 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] cursor-default';
                  } else if (isError) {
                    style = 'border-[#B91C1C] bg-[#FEF2F2] text-[#991B1B]';
                  } else if (isSelected) {
                    style = 'border-[#B91C1C] bg-[#FAF9F6] ring-1 ring-[#B91C1C]/30';
                  }

                  return (
                    <button
                      key={`right-${card.pairId}`}
                      type="button"
                      disabled={isMatched}
                      onClick={() => handleSelectRightMatch(card.pairId)}
                      className={`flex min-h-[52px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium sm:text-sm transition-colors cursor-pointer ${style}`}
                    >
                      <span>{card.item.meaning || card.item.pinyin}</span>
                      {isMatched && <Check className="h-4 w-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
