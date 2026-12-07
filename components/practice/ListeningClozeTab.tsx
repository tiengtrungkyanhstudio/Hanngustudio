'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, HelpCircle, RotateCcw, Shuffle, Square, X } from 'lucide-react';
import type { Lesson, PlaybackSpeed } from '@/lib/types';
import { playVocabAudio } from '@/lib/vocabAudio';
import { useBeijingTTS } from '@/hooks/useBeijingTTS';
import { SpeakerWaveIcon } from '@/components/SpeakerWaveIcon';
import { extractClozeSentences, shuffleArray, type ClozeQuestion } from '@/lib/practiceUtils';

interface ListeningClozeTabProps {
  targetLessons: Lesson[];
  allPublishedLessons: Lesson[];
  playbackSpeed: PlaybackSpeed;
}

type AnswerInputMode = 'choice' | 'type';

export function ListeningClozeTab({
  targetLessons,
  allPublishedLessons,
  playbackSpeed,
}: ListeningClozeTabProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const baseQuestions = useMemo(
    () => extractClozeSentences(targetLessons, allPublishedLessons),
    [targetLessons, allPublishedLessons]
  );

  const [questions, setQuestions] = useState<ClozeQuestion[]>(baseQuestions);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [inputMode, setInputMode] = useState<AnswerInputMode>('choice');
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [typedText, setTypedText] = useState('');
  const [result, setResult] = useState<'correct' | 'wrong' | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [speakingMode, setSpeakingMode] = useState<'normal' | 'slow' | null>(null);
  const { isLoading: ttsLoading, isPlaying: ttsPlaying, isActive: ttsActive, stop: stopSpeech } =
    useBeijingTTS();

  useEffect(() => {
    setQuestions(baseQuestions);
    setCurrentIdx(0);
    setSelectedChoice(null);
    setTypedText('');
    setResult(null);
    setShowHint(false);
    setScore(0);
    setFinished(false);
  }, [baseQuestions]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const handleRestart = () => {
    setQuestions(shuffleArray(baseQuestions));
    setCurrentIdx(0);
    setSelectedChoice(null);
    setTypedText('');
    setResult(null);
    setShowHint(false);
    setScore(0);
    setFinished(false);
  };

  if (questions.length === 0) {
    return (
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-6 text-center text-sm text-[var(--text-muted)]">
        Các bài học đang chọn chưa có câu giao tiếp tiếng Trung trong nội dung bài giảng để tạo bài điền chỗ trống.
      </div>
    );
  }

  const currentQuestion = questions[currentIdx];

  const speakSentence = (rateOverride?: PlaybackSpeed) => {
    if (!currentQuestion) return;
    const rateToUse = rateOverride ?? playbackSpeed;
    const modeTag = rateOverride === 0.5 ? 'slow' : 'normal';
    playVocabAudio({
      hanzi: currentQuestion.fullSentence,
      rate: rateToUse,
      tag: `cloze-${modeTag}`,
      audioRef,
      onStart: () => setSpeakingMode(modeTag),
      onEnd: () => setSpeakingMode(null),
    });
  };

  const handleSelectChoice = (opt: string) => {
    if (!currentQuestion || result !== null) return;
    setSelectedChoice(opt);
    const isRight = opt === currentQuestion.targetHanzi;
    setResult(isRight ? 'correct' : 'wrong');
    if (isRight) setScore((prev) => prev + 1);
    speakSentence();
  };

  const handleSubmitTyped = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentQuestion || result !== null) return;
    const cleanInput = typedText.replace(/\s+/g, '').trim();
    const cleanTarget = currentQuestion.targetHanzi.replace(/\s+/g, '').trim();
    if (!cleanInput) return;
    const isRight = cleanInput === cleanTarget;
    setResult(isRight ? 'correct' : 'wrong');
    if (isRight) setScore((prev) => prev + 1);
    speakSentence();
  };

  const handleNext = () => {
    setSelectedChoice(null);
    setTypedText('');
    setResult(null);
    setShowHint(false);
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
    'border-[#B45309]/35 bg-[#FEF3C7]/70 text-[#92400E] dark:border-[#F59E0B]/40 dark:bg-[#B45309]/20 dark:text-[#FCD34D]';

  if (finished) {
    return (
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-6 text-center sm:p-8">
        <p className="text-xs font-semibold text-[var(--accent-jade)]">
          Hoàn thành luyện nghe câu & điền chỗ trống
        </p>
        <p className="font-display font-mono-tabular mt-2 text-4xl font-bold text-[var(--text-ink)]">
          {score} / {questions.length}
        </p>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          Bạn có thể đảo ngẫu nhiên thứ tự các câu để tiếp tục luyện phản xạ nghe hiểu theo ngữ cảnh.
        </p>
        <button
          type="button"
          onClick={handleRestart}
          className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--accent-seal)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-seal-hover)] cursor-pointer"
        >
          <Shuffle className="h-4 w-4" />
          <span>Trộn bộ câu mới</span>
        </button>
      </div>
    );
  }

  if (!currentQuestion) return null;

  const blankParts = currentQuestion.blankSentence.split('______');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-tabular font-semibold text-[var(--text-ink)]">
            Câu {currentIdx + 1} / {questions.length}
          </span>
          <span aria-hidden="true">·</span>
          <span className="truncate max-w-[220px]">{currentQuestion.lessonTitle}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">
            Đúng: <strong className="text-[var(--text-ink)]">{score}</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Cách trả lời"
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1"
          >
            <button
              type="button"
              onClick={() => setInputMode('choice')}
              className={`min-h-[34px] rounded-md px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                inputMode === 'choice'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-ink)] shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
              }`}
            >
              4 gợi ý
            </button>
            <button
              type="button"
              onClick={() => setInputMode('type')}
              className={`min-h-[34px] rounded-md px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                inputMode === 'type'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-ink)] shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
              }`}
            >
              Tự gõ chữ
            </button>
          </div>

          <button
            type="button"
            onClick={handleRestart}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[var(--accent-seal)]" />
            <span>Trộn lại</span>
          </button>
        </div>
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
        <div
          className="h-full rounded-full bg-[var(--accent-seal)] transition-all duration-200"
          style={{ width: `${((currentIdx + 1) / questions.length) * 100}%` }}
        />
      </div>

      {/* Sentence Prompt + Audio Controls */}
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5 text-center sm:p-6">
        <p className="text-xs font-medium text-[var(--text-muted)]">
          Nghe trọn câu tiếng Trung và điền từ còn thiếu vào chỗ trống
        </p>

        <p className="font-hanzi mt-4 text-2xl font-semibold leading-relaxed text-[var(--text-ink)] sm:text-3xl">
          <span>{blankParts[0]}</span>
          <span className="mx-1.5 inline-block min-w-[72px] border-b-2 border-[var(--accent-seal)] px-2 font-mono-tabular text-lg text-[var(--accent-seal)]">
            {result ? currentQuestion.targetHanzi : '______'}
          </span>
          <span>{blankParts.slice(1).join('______')}</span>
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => speakSentence()}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              speakingMode === 'normal' ? 'bg-[var(--accent-seal)] text-white' : neutralCtaClass
            }`}
          >
            <SpeakerWaveIcon
              active={speakingMode === 'normal' && ttsPlaying}
              loading={speakingMode === 'normal' && ttsLoading}
              className="h-4 w-4 text-[#D4AF37]"
            />
            <span>Nghe cả câu ({playbackSpeed}x)</span>
          </button>

          <button
            type="button"
            onClick={() => speakSentence(0.5)}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              speakingMode === 'slow'
                ? 'border-[var(--accent-seal)] bg-[var(--accent-seal)] text-white'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            <SpeakerWaveIcon
              active={speakingMode === 'slow' && ttsPlaying}
              loading={speakingMode === 'slow' && ttsLoading}
              className="h-4 w-4 text-[#D4AF37]"
            />
            <span>Nghe chậm 0.5x</span>
          </button>

          {ttsActive && (
            <button
              type="button"
              onClick={stopSpeech}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#D4AF37] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[#0F294A] dark:text-[#D4AF37] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              <span>Dừng</span>
            </button>
          )}

          {currentQuestion.sentenceMeaning && (
            <button
              type="button"
              onClick={() => setShowHint((prev) => !prev)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <HelpCircle className="h-3.5 w-3.5 text-[var(--accent-seal)]" />
              <span>{showHint ? 'Ẩn gợi ý nghĩa' : 'Gợi ý nghĩa tiếng Việt'}</span>
            </button>
          )}
        </div>

        {showHint && currentQuestion.sentenceMeaning && (
          <p className="mt-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs text-[var(--text-ink)]">
            Gợi ý: <strong>{currentQuestion.sentenceMeaning}</strong>
          </p>
        )}
      </div>

      {/* Choice or Type Mode */}
      {inputMode === 'choice' ? (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {currentQuestion.options.map((opt, idx) => {
            const isAnswered = result !== null;
            const isCorrectOpt = opt === currentQuestion.targetHanzi;
            const isSelectedOpt = selectedChoice === opt;

            let btnStyle =
              'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-ink)] hover:bg-[var(--bg-canvas)]';
            if (isAnswered) {
              if (isCorrectOpt) {
                btnStyle =
                  'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] dark:border-[#2DD4BF] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]';
              } else if (isSelectedOpt) {
                btnStyle =
                  'border-[#B45309] bg-[#FEF3C7]/70 text-[#92400E] dark:border-[#F59E0B] dark:bg-[#B45309]/20 dark:text-[#FCD34D]';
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
                onClick={() => handleSelectChoice(opt)}
                className={`flex min-h-[54px] items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left font-hanzi text-xl font-semibold transition-colors cursor-pointer disabled:cursor-default ${btnStyle}`}
              >
                <span>{opt}</span>
                {isAnswered && isCorrectOpt && <Check className="h-4 w-4 shrink-0" />}
                {isAnswered && isSelectedOpt && !isCorrectOpt && (
                  <X className="h-4 w-4 shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      ) : (
        <form onSubmit={handleSubmitTyped} className="flex flex-col gap-2.5 sm:flex-row">
          <input
            type="text"
            value={typedText}
            disabled={result !== null}
            onChange={(e) => setTypedText(e.target.value)}
            placeholder="Gõ từ còn thiếu bằng chữ Hán..."
            aria-label="Nhập từ còn thiếu"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            className="min-h-[48px] flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 font-hanzi text-lg text-[var(--text-ink)] disabled:bg-[var(--bg-canvas)]"
          />
          <button
            type="submit"
            disabled={result !== null || !typedText.trim()}
            className="min-h-[48px] rounded-xl bg-[var(--accent-seal)] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-seal-hover)] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Kiểm tra
          </button>
        </form>
      )}

      {result && (
        <div
          role="status"
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs ${
            result === 'correct' ? correctBannerClass : wrongBannerClass
          }`}
        >
          <div className="space-y-0.5">
            <p>
              <strong className="font-semibold">
                {result === 'correct' ? 'Chính xác!' : 'Chưa đúng.'}
              </strong>{' '}
              Câu đầy đủ:{' '}
              <span className="font-hanzi text-sm font-semibold">
                {currentQuestion.fullSentence}
              </span>
            </p>
            <p className="opacity-90">
              Từ cần điền: <span className="font-hanzi font-semibold">{currentQuestion.targetHanzi}</span>
              {currentQuestion.targetPinyin ? ` (${currentQuestion.targetPinyin})` : ''}
              {currentQuestion.targetMeaning ? ` — ${currentQuestion.targetMeaning}` : ''}
            </p>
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
