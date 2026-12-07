'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, RotateCcw, Shuffle, Volume2, X } from 'lucide-react';
import { sanitizeMediaUrl, type PlaybackSpeed, type VocabItem } from '@/lib/types';
import { playVocabAudio } from '@/lib/vocabAudio';
import { shuffleArray } from '@/lib/practiceUtils';

interface QuizTabProps {
  vocabList: VocabItem[];
  allPoolVocab: VocabItem[];
  playbackSpeed: PlaybackSpeed;
}

type QuizVariant = 'audio_to_meaning' | 'hanzi_to_pinyin' | 'meaning_to_hanzi';

interface QuizQuestion {
  id: string;
  variant: QuizVariant;
  item: VocabItem;
  options: string[];
  correctAnswer: string;
}

const VARIANT_LABEL: Record<QuizVariant, string> = {
  audio_to_meaning: 'Nghe âm thanh chọn nghĩa',
  hanzi_to_pinyin: 'Nhìn chữ Hán chọn Pinyin',
  meaning_to_hanzi: 'Đọc nghĩa chọn chữ Hán',
};

function buildQuizQuestions(vocabList: VocabItem[], poolVocab: VocabItem[]): QuizQuestion[] {
  if (vocabList.length === 0) return [];
  const sourcePool = poolVocab.length >= 4 ? poolVocab : vocabList;
  const shuffledItems = shuffleArray(vocabList);

  const allMeanings = Array.from(
    new Set(sourcePool.map((v) => v.meaning.trim()).filter(Boolean))
  );
  const allPinyins = Array.from(
    new Set(sourcePool.map((v) => v.pinyin.trim()).filter(Boolean))
  );
  const allHanzis = Array.from(
    new Set(sourcePool.map((v) => v.hanzi.trim()).filter(Boolean))
  );

  return shuffledItems.map((item, idx) => {
    const candidates: QuizVariant[] = ['audio_to_meaning', 'meaning_to_hanzi'];
    if (item.pinyin.trim() && allPinyins.length >= 2) {
      candidates.push('hanzi_to_pinyin');
    }
    const chosenVariant = candidates[Math.floor(Math.random() * candidates.length)];

    let correctAnswer = '';
    let optionPool: string[] = [];

    if (chosenVariant === 'audio_to_meaning') {
      correctAnswer = item.meaning.trim() || item.pinyin.trim() || item.hanzi.trim();
      optionPool = allMeanings;
    } else if (chosenVariant === 'hanzi_to_pinyin') {
      correctAnswer = item.pinyin.trim();
      optionPool = allPinyins;
    } else {
      correctAnswer = item.hanzi.trim();
      optionPool = allHanzis;
    }

    const distractors = shuffleArray(
      optionPool.filter((val) => val && val !== correctAnswer)
    ).slice(0, 3);
    const options = shuffleArray([correctAnswer, ...distractors]);

    return {
      id: `quiz-${idx}-${item.hanzi}-${chosenVariant}`,
      variant: chosenVariant,
      item,
      options,
      correctAnswer,
    };
  });
}

export function QuizTab({ vocabList, allPoolVocab, playbackSpeed }: QuizTabProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>(() =>
    buildQuizQuestions(vocabList, allPoolVocab)
  );
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [failedImg, setFailedImg] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setQuestions(buildQuizQuestions(vocabList, allPoolVocab));
    setCurrentIdx(0);
    setSelectedOpt(null);
    setScore(0);
    setFinished(false);
    setFailedImg({});
  }, [vocabList, allPoolVocab]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  if (vocabList.length === 0) {
    return (
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-6 text-center text-sm text-[var(--text-muted)]">
        Phạm vi đang chọn chưa có từ vựng để tạo bài trắc nghiệm.
      </div>
    );
  }

  const handleRestartRound = () => {
    setQuestions(buildQuizQuestions(vocabList, allPoolVocab));
    setCurrentIdx(0);
    setSelectedOpt(null);
    setScore(0);
    setFinished(false);
    setFailedImg({});
  };

  const currentQuestion = questions[currentIdx];

  const handleSelectOption = (option: string) => {
    if (!currentQuestion || selectedOpt !== null) return;
    setSelectedOpt(option);
    if (option === currentQuestion.correctAnswer) {
      setScore((prev) => prev + 1);
    }

    playVocabAudio({
      hanzi: currentQuestion.item.hanzi,
      audioUrl: currentQuestion.item.audio_url,
      rate: playbackSpeed,
      audioRef,
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
    });
  };

  const handleNext = () => {
    setSelectedOpt(null);
    if (currentIdx + 1 >= questions.length) {
      setFinished(true);
    } else {
      setCurrentIdx((prev) => prev + 1);
    }
  };

  const neutralCtaClass =
    'border border-[var(--accent-gold)]/45 bg-[var(--accent-seal)] text-white hover:bg-[var(--accent-seal-hover)]';
  const correctBannerClass =
    'border-[#0F766E]/30 bg-[#F0FDFA] text-[#0F766E] dark:border-[#2DD4BF]/35 dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]';
  const wrongBannerClass =
    'border-[#B91C1C]/30 bg-[#FEF2F2] text-[#991B1B] dark:border-[#EF4444]/35 dark:bg-[#991B1B]/20 dark:text-[#FCA5A5]';

  if (finished) {
    const pct = Math.round((score / Math.max(1, questions.length)) * 100);
    return (
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-6 text-center sm:p-8">
        <p className="text-xs font-semibold text-[var(--accent-jade)]">Hoàn thành lượt trắc nghiệm</p>
        <p className="font-display font-mono-tabular mt-2 text-4xl font-bold text-[var(--text-ink)]">
          {score} / {questions.length} ({pct}%)
        </p>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          Hệ thống đã xáo trộn ngẫu nhiên bằng thuật toán Fisher-Yates cho cả câu hỏi và đáp án.
        </p>
        <button
          type="button"
          onClick={handleRestartRound}
          className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--accent-seal)] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-seal-hover)] cursor-pointer"
        >
          <Shuffle className="h-4 w-4" />
          <span>Làm lượt mới (Xáo trộn lại)</span>
        </button>
      </div>
    );
  }

  if (!currentQuestion) return null;

  const isAnswered = selectedOpt !== null;
  const isCorrect = selectedOpt === currentQuestion.correctAnswer;
  const imgUrl = sanitizeMediaUrl(currentQuestion.item.image_url);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-tabular font-semibold text-[var(--text-ink)]">
            Câu {currentIdx + 1} / {questions.length}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-semibold text-[var(--accent-seal)]">
            {VARIANT_LABEL[currentQuestion.variant]}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">
            Đúng: <strong className="text-[var(--text-ink)]">{score}</strong>
          </span>
        </div>

        <button
          type="button"
          onClick={handleRestartRound}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5 text-[var(--accent-seal)]" />
          <span>Xáo trộn lượt mới</span>
        </button>
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
        <div
          className="h-full rounded-full bg-[var(--accent-seal)] transition-all duration-200"
          style={{ width: `${((currentIdx + 1) / questions.length) * 100}%` }}
        />
      </div>

      {/* Prompt Stage */}
      <div className="flex flex-col items-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5 text-center sm:p-6">
        <p className="text-xs font-medium text-[var(--text-muted)]">
          {VARIANT_LABEL[currentQuestion.variant]}
        </p>

        {currentQuestion.variant === 'audio_to_meaning' && (
          <button
            type="button"
            onClick={() =>
              playVocabAudio({
                hanzi: currentQuestion.item.hanzi,
                audioUrl: currentQuestion.item.audio_url,
                rate: playbackSpeed,
                audioRef,
                onStart: () => setSpeaking(true),
                onEnd: () => setSpeaking(false),
              })
            }
            className={`mt-4 inline-flex min-h-[52px] items-center gap-2.5 rounded-xl px-6 py-3 text-sm font-semibold transition-colors cursor-pointer ${
              speaking ? 'bg-[var(--accent-seal)] text-white' : neutralCtaClass
            }`}
          >
            <Volume2 className="h-5 w-5" />
            <span>Nghe phát âm tiếng Trung</span>
          </button>
        )}

        {currentQuestion.variant === 'hanzi_to_pinyin' && (
          <>
            {imgUrl && !failedImg[currentQuestion.id] && (
              <img
                src={imgUrl}
                alt={`Minh họa ${currentQuestion.item.hanzi}`}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() =>
                  setFailedImg((prev) => ({ ...prev, [currentQuestion.id]: true }))
                }
                className="mt-3 h-16 w-16 rounded-xl border border-[var(--border-hairline)] object-cover sm:h-20 sm:w-20"
              />
            )}
            <p className="font-hanzi mt-3 text-4xl font-semibold text-[var(--text-ink)] sm:text-5xl">
              {currentQuestion.item.hanzi}
            </p>
            <p className="mt-1.5 text-xs text-[var(--text-muted)]">
              Nghĩa: {currentQuestion.item.meaning}
            </p>
          </>
        )}

        {currentQuestion.variant === 'meaning_to_hanzi' && (
          <p className="mt-3 text-xl font-bold text-[var(--text-ink)] sm:text-2xl">
            {currentQuestion.item.meaning || currentQuestion.item.pinyin}
          </p>
        )}
      </div>

      {/* 4 Shuffled Options */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {currentQuestion.options.map((opt, idx) => {
          const isCorrectOpt = opt === currentQuestion.correctAnswer;
          const isSelectedOpt = selectedOpt === opt;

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
              onClick={() => handleSelectOption(opt)}
              className={`flex min-h-[52px] items-center justify-between gap-2 rounded-xl border px-4 py-3 text-left transition-colors cursor-pointer disabled:cursor-default ${
                currentQuestion.variant === 'meaning_to_hanzi'
                  ? 'font-hanzi text-xl font-semibold'
                  : 'text-sm font-medium'
              } ${btnStyle}`}
            >
              <span>
                <span className="mr-2 font-sans font-mono-tabular text-xs font-semibold opacity-70">
                  {String.fromCharCode(65 + idx)}.
                </span>
                {opt}
              </span>
              {isAnswered && isCorrectOpt && <Check className="h-4 w-4 shrink-0" />}
              {isAnswered && isSelectedOpt && !isCorrectOpt && (
                <X className="h-4 w-4 shrink-0" />
              )}
            </button>
          );
        })}
      </div>

      {isAnswered && (
        <div
          role="status"
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs ${
            isCorrect ? correctBannerClass : wrongBannerClass
          }`}
        >
          <div>
            <strong className="font-semibold">{isCorrect ? 'Chính xác!' : 'Chưa đúng.'}</strong>{' '}
            Đáp án chuẩn:{' '}
            <span className="font-hanzi text-sm font-semibold">
              {currentQuestion.item.hanzi}
            </span>{' '}
            {currentQuestion.item.pinyin ? `(${currentQuestion.item.pinyin})` : ''} –{' '}
            {currentQuestion.item.meaning}
          </div>
          <button
            type="button"
            onClick={handleNext}
            className={`min-h-[40px] rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${neutralCtaClass}`}
          >
            {currentIdx + 1 >= questions.length ? 'Xem tổng kết' : 'Câu tiếp theo →'}
          </button>
        </div>
      )}
    </div>
  );
}
