'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  EyeOff,
  Flame,
  Lock,
  Puzzle,
  RotateCcw,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { ListeningTranscriptFeedback } from '@/components/ListeningTranscriptFeedback';
import { SpeakerWaveIcon } from '@/components/SpeakerWaveIcon';
import { useBeijingTTS } from '@/hooks/useBeijingTTS';
import {
  buildMixedHsk1ReflexExam,
  isWordMasteredDeep,
  type DeepVocabItem,
  type MixedReflexQuestion,
  type VocabSrsMap,
} from '@/lib/hsk1SrsEngine';
import { HSK1_VOCAB_300_TOPICS } from '@/lib/hsk1Vocab300Data';
import type { HskQuestionRecord } from '@/lib/types';
import type { SessionStartStep } from '@/components/deep-memory/SrsSessionRunner';

interface DeepPracticeBankProps {
  fullPool: DeepVocabItem[];
  srsMap: VocabSrsMap;
  forgetWords: DeepVocabItem[];
  hskBankQuestions: HskQuestionRecord[];
  hasFullVip: boolean;
  beginnerAssist: boolean;
  autoPlayOnNext: boolean;
  onToggleAutoPlay: () => void;
  hanziOnlyExamMode: boolean;
  onToggleHanziOnly: () => void;
  onRecordExerciseAttempt: (hanzi: string, isCorrect: boolean) => void;
  onLaunchSession: (
    words: DeepVocabItem[],
    title: string,
    step: SessionStartStep
  ) => void;
  onOpenVipUpgrade: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export function DeepPracticeBank({
  fullPool,
  srsMap,
  forgetWords,
  hskBankQuestions,
  hasFullVip,
  beginnerAssist,
  autoPlayOnNext,
  onToggleAutoPlay,
  hanziOnlyExamMode,
  onToggleHanziOnly,
  onRecordExerciseAttempt,
  onLaunchSession,
  onOpenVipUpgrade,
}: DeepPracticeBankProps) {
  const {
    isLoading: ttsLoading,
    isPlaying: ttsPlaying,
    activeTag,
    speak,
    stop: stopTTS,
  } = useBeijingTTS();

  // Mixed Reflex Exam Builder state
  const [selectedCount, setSelectedCount] = useState<10 | 20 | 30>(10);
  const [examQuestions, setExamQuestions] = useState<MixedReflexQuestion[] | null>(null);
  const [examIdx, setExamIdx] = useState(0);
  const [examAnswers, setExamAnswers] = useState<Record<string, string>>({});
  const [examCompleted, setExamCompleted] = useState(false);
  const [showAllForget, setShowAllForget] = useState(false);

  useEffect(() => {
    return () => {
      stopTTS();
    };
  }, [stopTTS]);

  const activeExamQuestion =
    examQuestions && !examCompleted ? examQuestions[examIdx] ?? null : null;
  const activeChosen = activeExamQuestion ? examAnswers[activeExamQuestion.id] ?? null : null;

  useEffect(() => {
    if (
      activeExamQuestion &&
      autoPlayOnNext &&
      activeExamQuestion.audioText &&
      activeChosen === null &&
      // Do not spoil "Nhìn chữ -> Chọn Pinyin" tone discrimination questions with auto-audio
      activeExamQuestion.kindLabel !== 'Nhìn chữ → Chọn Pinyin'
    ) {
      const t = window.setTimeout(() => {
        void speak(activeExamQuestion.audioText!, {
          tag: `mix-exam-${activeExamQuestion.id}`,
          rate: 1.0,
        });
      }, 150);
      return () => window.clearTimeout(t);
    }
  }, [activeChosen, activeExamQuestion, autoPlayOnNext, speak]);

  const startMixedExam = (count: 10 | 20 | 30) => {
    stopTTS();
    const unlockedVocab = fullPool.filter((w) => hasFullVip || w.isFreePreview);
    const unlockedHskQuestions = hasFullVip
      ? hskBankQuestions
      : hskBankQuestions.slice(0, 5);
    const built = buildMixedHsk1ReflexExam(count, unlockedVocab, unlockedHskQuestions);
    setExamQuestions(built);
    setExamIdx(0);
    setExamAnswers({});
    setExamCompleted(false);
  };

  const retryWrongExamQuestions = () => {
    if (!examQuestions) return;
    const wrongOnes = examQuestions.filter(
      (q) => examAnswers[q.id] !== q.correctValue
    );
    if (wrongOnes.length === 0) return;
    stopTTS();
    setExamQuestions(wrongOnes);
    setExamIdx(0);
    setExamAnswers({});
    setExamCompleted(false);
  };

  const handleSelectExamAnswer = (optionVal: string) => {
    if (!activeExamQuestion || activeChosen !== null) return;
    setExamAnswers((prev) => ({
      ...prev,
      [activeExamQuestion.id]: optionVal,
    }));
    const isCorrect = optionVal === activeExamQuestion.correctValue;
    if (activeExamQuestion.vocabKey) {
      onRecordExerciseAttempt(activeExamQuestion.vocabKey, isCorrect);
    }
  };

  const handleTopicAction = (
    topicId: (typeof HSK1_VOCAB_300_TOPICS)[number]['id'],
    topicTitle: string,
    step: SessionStartStep
  ) => {
    const topicWords = fullPool.filter((w) => w.topicId === topicId);
    const unlocked = topicWords.filter((w) => hasFullVip || w.isFreePreview);
    if (unlocked.length === 0) {
      onOpenVipUpgrade();
      return;
    }

    // Prioritize unlearned or due words in that topic, capped at 10
    const prioritized = [...unlocked].sort((a, b) => {
      const sa = srsMap[a.hanzi]?.stage ?? -1;
      const sb = srsMap[b.hanzi]?.stage ?? -1;
      return sa - sb;
    });

    const batch = step === 'step2_match' ? prioritized.slice(0, 10) : prioritized.slice(0, 10);
    onLaunchSession(batch, `Chủ đề: ${topicTitle}`, step);
  };

  const examScoreStats = React.useMemo(() => {
    if (!examQuestions) return { correct: 0, total: 0, wrongCount: 0 };
    let correct = 0;
    let wrongCount = 0;
    for (const q of examQuestions) {
      if (examAnswers[q.id] === q.correctValue) correct += 1;
      else if (examAnswers[q.id]) wrongCount += 1;
    }
    return { correct, total: examQuestions.length, wrongCount };
  }, [examAnswers, examQuestions]);

  return (
    <div className="space-y-8">
      {/* ================================================================= */}
      {/* A. LUYỆN THEO 8 CHỦ ĐỀ TỪ VỰNG HSK 1 (3.0)                        */}
      {/* ================================================================= */}
      <section aria-label="Luyện theo 8 chủ đề từ vựng HSK 1" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-xl">
              1. Luyện theo 8 Chủ đề từ vựng HSK 1 (3.0)
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Mỗi chủ đề chọn gọn 10 từ tiếp theo để học, làm bài tập hoặc ghép cặp siêu tốc.
            </p>
          </div>
          {!hasFullVip && (
            <button
              type="button"
              onClick={onOpenVipUpgrade}
              className="text-xs font-semibold text-[#B45309] underline-offset-4 hover:underline dark:text-[#D4AF37] cursor-pointer"
            >
              Mở khóa đủ 8 chủ đề VIP →
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {HSK1_VOCAB_300_TOPICS.map((topic) => {
            const topicWords = fullPool.filter((w) => w.topicId === topic.id);
            const unlockedWords = topicWords.filter((w) => hasFullVip || w.isFreePreview);
            const masteredCount = topicWords.filter((w) =>
              isWordMasteredDeep(srsMap[w.hanzi])
            ).length;
            const totalCount = topicWords.length;
            const pct = totalCount > 0 ? Math.round((masteredCount / totalCount) * 100) : 0;
            const isLockedForFree = unlockedWords.length === 0;

            return (
              <article
                key={topic.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 transition-colors hover:border-[#D4AF37]/70"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-[var(--text-muted)]">
                    <span className="font-mono-tabular font-semibold text-[#B45309] dark:text-[#D4AF37]">
                      Chủ đề {String(topic.order).padStart(2, '0')}
                    </span>
                    {isLockedForFree ? (
                      <span className="inline-flex items-center gap-1 text-[#B45309] dark:text-[#D4AF37]">
                        <Lock className="h-3 w-3" />
                        <span>Gói VIP</span>
                      </span>
                    ) : !hasFullVip ? (
                      <span className="text-[#0D9488] dark:text-[#5EEAD4]">
                        Mở thử {unlockedWords.length} từ
                      </span>
                    ) : (
                      <span className="font-mono-tabular">{totalCount} từ</span>
                    )}
                  </div>

                  <h3 className="font-display text-sm font-bold leading-snug text-[#0F294A] dark:text-[#FAF8F5]">
                    {topic.title}
                  </h3>

                  <div className="space-y-1 pt-1">
                    <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                      <span>Thuộc sâu</span>
                      <span className="font-mono-tabular font-semibold text-[#0D9488] dark:text-[#5EEAD4]">
                        {masteredCount} / {totalCount} từ
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                      <div
                        className="h-full rounded-full bg-[#0D9488] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {isLockedForFree ? (
                  <button
                    type="button"
                    onClick={onOpenVipUpgrade}
                    className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#D4AF37]/70 bg-[#FAF8F5] px-3 py-1.5 text-xs font-semibold text-[#0F294A] hover:bg-[#F3EDE0] dark:bg-[#20242D] dark:text-[#D4AF37] cursor-pointer"
                  >
                    <Lock className="h-3.5 w-3.5 text-[#D4AF37]" />
                    <span>Mở khóa chủ đề VIP</span>
                  </button>
                ) : (
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleTopicAction(topic.id, topic.title, 'step1')}
                      className="min-h-[38px] rounded-lg bg-[#0F294A] px-2 py-1 text-[11px] font-semibold text-white hover:bg-[#0A1D36] whitespace-nowrap cursor-pointer"
                    >
                      Học 10 từ
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTopicAction(topic.id, topic.title, 'step2')}
                      className="min-h-[38px] rounded-lg border border-[#D4AF37]/70 bg-[#FAF8F5] px-2 py-1 text-[11px] font-semibold text-[#0F294A] hover:bg-[#F3EDE0] dark:bg-[#20242D] dark:text-[#FAF8F5] whitespace-nowrap cursor-pointer"
                    >
                      Bài tập
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleTopicAction(topic.id, topic.title, 'step2_match')
                      }
                      className="min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1 text-[11px] font-semibold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#D4AF37] whitespace-nowrap cursor-pointer"
                    >
                      Ghép cặp
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* ================================================================= */}
      {/* B. NGĂN "SỔ TỪ HAY QUÊN" (GỠ SAU 2 LẦN ĐÚNG LIÊN TIẾP)            */}
      {/* ================================================================= */}
      <section
        aria-label="Ngăn Sổ Từ Hay Quên"
        className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
              <Flame className="h-3.5 w-3.5" />
              <span>2. Sổ Từ Hay Quên (Tự động theo dõi lỗi sai)</span>
            </p>
            <h2 className="font-display mt-0.5 text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5]">
              {forgetWords.length > 0
                ? `${forgetWords.length} từ cần khắc phục ngay`
                : 'Sổ Từ Hay Quên đang trống sạch'}
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Liệt kê các từ có số lần sai ≥ 2 hoặc đang ở Stage 0; chỉ tự động gỡ khi bạn trả lời
              đúng 2 lần liên tiếp trong bài tập.
            </p>
          </div>

          {forgetWords.length > 0 && (
            <button
              type="button"
              onClick={() =>
                onLaunchSession(
                  forgetWords.slice(0, 10),
                  `Ôn Sổ Từ Hay Quên (${Math.min(10, forgetWords.length)} từ)`,
                  'step2'
                )
              }
              className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl bg-[#D4AF37] px-4 py-2 text-xs font-bold text-[#0F294A] hover:bg-[#E5C158] whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Luyện gỡ {Math.min(10, forgetWords.length)} từ ngay</span>
            </button>
          )}
        </div>

        {forgetWords.length === 0 ? (
          <div className="rounded-xl border border-[#0D9488]/35 bg-[#F0FDFA] p-4 text-xs text-[#0D9488] dark:bg-[#0D9488]/15 dark:text-[#5EEAD4]">
            Hiện chưa có từ nào bị vướng lặp lại. Khi học chặng mới hoặc làm bài tập, các từ bấm
            &ldquo;Quên&rdquo; hoặc làm sai ≥ 2 lần sẽ tự xuất hiện tại đây để bạn gỡ dứt điểm.
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {(showAllForget ? forgetWords : forgetWords.slice(0, 12)).map((w) => {
                const rec = srsMap[w.hanzi];
                const streak = rec?.consecutiveExerciseCorrect ?? 0;
                return (
                  <div
                    key={`forget-${w.hanzi}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#D97706]/45 bg-[#FAF8F5] px-3.5 py-3 dark:bg-[#171A21]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-2">
                        <span className="font-hanzi text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                          {w.hanzi}
                        </span>
                        <span className="text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
                          {w.pinyin}
                        </span>
                      </div>
                      <p className="truncate text-xs text-[var(--text-muted)]">{w.meaning}</p>
                      <p className="mt-1 font-mono-tabular text-[11px] text-[#B45309] dark:text-[#FCD34D]">
                        Sai {rec?.wrongCount ?? 0} lần · Chuỗi đúng {Math.min(2, streak)}/2 để gỡ
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        void speak(w.hanzi, { tag: `fg-${w.hanzi}`, rate: 0.75 })
                      }
                      aria-label={`Nghe ${w.hanzi}`}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#D4AF37]/60 bg-[var(--bg-surface)] text-[#0F294A] dark:text-[#D4AF37] cursor-pointer"
                    >
                      <SpeakerWaveIcon
                        active={ttsPlaying && activeTag === `fg-${w.hanzi}`}
                        loading={ttsLoading && activeTag === `fg-${w.hanzi}`}
                        className="h-4 w-4 text-[#D4AF37]"
                      />
                    </button>
                  </div>
                );
              })}
            </div>

            {forgetWords.length > 12 && (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowAllForget((prev) => !prev)}
                  className="min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-1.5 text-xs font-semibold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer"
                >
                  {showAllForget
                    ? 'Thu gọn danh sách'
                    : `Xem thêm ${forgetWords.length - 12} từ còn lại trong Sổ`}
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* ================================================================= */}
      {/* C. BÀI KIỂM TRA PHẢN XẠ HSK 1 TỰ CHỌN (10 / 20 / 30 CÂU)          */}
      {/* ================================================================= */}
      <section
        aria-label="Bài Kiểm Tra Phản Xạ HSK 1 Tự Chọn"
        className="rounded-2xl border border-[#D4AF37]/60 bg-[var(--bg-surface)] p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
              <ClipboardCheck className="h-3.5 w-3.5" />
              <span>3. Bài Kiểm Tra Phản Xạ HSK 1 Tự Chọn</span>
            </p>
            <h2 className="font-display mt-0.5 text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5]">
              Trộn ngẫu nhiên 4 dạng phản xạ + câu hỏi Nghe &amp; Ngữ pháp HSK 1
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {([10, 20, 30] as const).map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={() => setSelectedCount(cnt)}
                className={`min-h-[38px] rounded-lg px-3.5 py-1.5 font-mono-tabular text-xs font-bold transition-colors cursor-pointer ${
                  selectedCount === cnt
                    ? 'bg-[#0F294A] text-white'
                    : 'border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]'
                }`}
              >
                {cnt} câu
              </button>
            ))}

            <button
              type="button"
              onClick={() => startMixedExam(selectedCount)}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-2 text-xs font-bold text-[#0F294A] hover:bg-[#E5C158] cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              <span>{examQuestions ? `Tạo đề mới (${selectedCount} câu)` : `Bắt đầu làm ${selectedCount} câu`}</span>
            </button>
          </div>
        </div>

        {/* Toggle Switch Bar */}
        <div className="flex flex-wrap items-center gap-3 border-t border-[var(--border-hairline)] pt-4 text-xs">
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
            <span>Tự động phát âm khi sang câu mới: {autoPlayOnNext ? 'Bật' : 'Tắt'}</span>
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

        {/* Exam Active Runner */}
        {examQuestions && !examCompleted && activeExamQuestion && (
          <div className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[#FAF8F5] p-4 dark:bg-[#171A21] sm:p-6">
            {/* Progress Bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#B45309] dark:text-[#D4AF37]">
                  {activeExamQuestion.kindLabel}
                </span>
                <span className="font-mono-tabular text-[var(--text-muted)]">
                  Câu {examIdx + 1} / {examQuestions.length} · Đúng {examScoreStats.correct}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                <div
                  className="h-full rounded-full bg-[#0D9488] transition-all"
                  style={{
                    width: `${Math.round(((examIdx + 1) / examQuestions.length) * 100)}%`,
                  }}
                />
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-base font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                {activeExamQuestion.prompt}
              </p>

              {(activeExamQuestion.hanziDisplay || activeExamQuestion.promptSub) && (
                <div className="rounded-xl bg-[var(--bg-surface)] px-4 py-4 text-center">
                  <p className="font-hanzi text-3xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                    {activeExamQuestion.hanziDisplay || activeExamQuestion.promptSub}
                  </p>
                  {!hanziOnlyExamMode &&
                    beginnerAssist &&
                    activeExamQuestion.target &&
                    !activeExamQuestion.hanziDisplay && (
                      <p className="mt-1 text-xs text-[var(--text-muted)]">
                        {activeExamQuestion.target.exampleMeaning}
                      </p>
                    )}
                </div>
              )}

              {activeExamQuestion.audioText && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void speak(activeExamQuestion.audioText!, {
                        tag: `mix-1x-${activeExamQuestion.id}`,
                        rate: 1.0,
                      })
                    }
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0F294A] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                  >
                    <SpeakerWaveIcon
                      active={ttsPlaying && activeTag === `mix-1x-${activeExamQuestion.id}`}
                      loading={ttsLoading && activeTag === `mix-1x-${activeExamQuestion.id}`}
                      className="h-3.5 w-3.5 text-[#D4AF37]"
                    />
                    <span>Nghe 1.0x</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void speak(activeExamQuestion.audioText!, {
                        tag: `mix-075x-${activeExamQuestion.id}`,
                        rate: 0.75,
                      })
                    }
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D4AF37]/70 bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-semibold text-[#0F294A] dark:text-[#FAF8F5] cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5 text-[#D4AF37]" />
                    <span>Chậm 0.75x</span>
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {activeExamQuestion.options.map((opt, idx) => {
                const answered = activeChosen !== null;
                const chosen = activeChosen === opt.value;
                const isRight = opt.value === activeExamQuestion.correctValue;

                let cls =
                  'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-ink)] hover:border-[#D4AF37]';
                if (answered) {
                  if (isRight) {
                    cls =
                      'border-[#0D9488] bg-[#F0FDFA] text-[#0D9488] dark:bg-[#0D9488]/20 dark:text-[#5EEAD4]';
                  } else if (chosen) {
                    cls =
                      'border-[#D97706] bg-[#FFFBEB] text-[#B45309] dark:bg-[#2A2212] dark:text-[#FCD34D]';
                  } else {
                    cls = 'border-[var(--border-hairline)] bg-[var(--bg-surface)] opacity-60';
                  }
                }

                return (
                  <button
                    key={`${opt.value}-${idx}`}
                    type="button"
                    disabled={answered}
                    onClick={() => handleSelectExamAnswer(opt.value)}
                    className={`flex min-h-[54px] items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors cursor-pointer disabled:cursor-default ${cls}`}
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-current/25 text-xs font-bold">
                      {OPTION_LETTERS[idx] ?? idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold sm:text-base">{opt.label}</p>
                      {opt.subLabel && !hanziOnlyExamMode && (
                        <p className="truncate text-xs opacity-80">{opt.subLabel}</p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {activeChosen !== null && (
              <div
                className={`rounded-xl border p-4 space-y-2.5 ${
                  activeChosen === activeExamQuestion.correctValue
                    ? 'border-[#0D9488]/50 bg-[#F0FDFA] dark:bg-[#0D9488]/15'
                    : 'border-[#D97706]/55 bg-[#FFFBEB] dark:bg-[#2A2212]'
                }`}
              >
                <p
                  className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                    activeChosen === activeExamQuestion.correctValue
                      ? 'text-[#0D9488] dark:text-[#5EEAD4]'
                      : 'text-[#B45309] dark:text-[#FCD34D]'
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    {activeChosen === activeExamQuestion.correctValue
                      ? 'Chính xác!'
                      : 'Chưa đúng — xem giải thích:'}
                  </span>
                </p>
                <p className="text-xs leading-relaxed text-[var(--text-ink)]">
                  {activeExamQuestion.explanation}
                </p>
                {activeExamQuestion.source === 'hsk_bank' &&
                  activeExamQuestion.questionType === 'listening' &&
                  activeExamQuestion.audioText && (
                    <ListeningTranscriptFeedback
                      questionId={`deep-bank-${activeExamQuestion.id}`}
                      audioText={activeExamQuestion.audioText}
                      audioPinyin={activeExamQuestion.audioPinyin}
                      audioMeaning={activeExamQuestion.audioMeaning}
                      explanation={activeExamQuestion.explanation}
                      speak={speak}
                      ttsLoading={ttsLoading}
                      ttsPlaying={ttsPlaying}
                      ttsTag={activeTag}
                    />
                  )}
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      stopTTS();
                      if (examIdx + 1 < examQuestions.length) {
                        setExamIdx((i) => i + 1);
                      } else {
                        setExamCompleted(true);
                      }
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#0F294A] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#0A1D36] cursor-pointer"
                  >
                    <span>
                      {examIdx + 1 < examQuestions.length ? 'Câu tiếp theo' : 'Xem kết quả'}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#D4AF37]" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Exam Completed Summary */}
        {examQuestions && examCompleted && (
          <div className="rounded-xl border border-[#D4AF37]/60 bg-[#FAF8F5] p-5 text-center space-y-4 dark:bg-[#171A21]">
            <p className="text-xs font-semibold text-[#0D9488] dark:text-[#5EEAD4]">
              Hoàn thành Bài Kiểm Tra Phản Xạ HSK 1
            </p>
            <p className="font-mono-tabular text-3xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
              {examScoreStats.correct} / {examScoreStats.total} câu đúng
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {examScoreStats.wrongCount > 0 && (
                <button
                  type="button"
                  onClick={retryWrongExamQuestions}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-2 text-xs font-bold text-[#0F294A] hover:bg-[#E5C158] cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Làm lại {examScoreStats.wrongCount} câu sai</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => startMixedExam(selectedCount)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0F294A] px-5 py-2 text-xs font-bold text-white hover:bg-[#0A1D36] cursor-pointer"
              >
                <Sparkles className="h-4 w-4 text-[#D4AF37]" />
                <span>Làm đề mới ({selectedCount} câu)</span>
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
