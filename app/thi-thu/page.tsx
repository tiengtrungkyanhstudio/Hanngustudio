'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  RotateCcw,
  Send,
  Volume2,
  X,
} from 'lucide-react';
import { getBrowserSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import {
  HSK_LEVELS,
  formatHskOptionLabel,
  normalizeHskLevel,
  normalizeVocabList,
  sanitizeMediaUrl,
  type VocabItem,
} from '@/lib/types';
import { playVocabAudio } from '@/lib/vocabAudio';
import { useSiteSettings } from '@/components/SiteSettingsProvider';
import { PlaybackSpeedControl } from '@/components/PlaybackSpeedControl';

type ExamStage = 'setup' | 'exam' | 'result';
type QuestionCountOption = 15 | 30 | 50;
type ExamPart = 1 | 2 | 3;

interface ExamQuestion {
  index: number;
  part: ExamPart;
  item: VocabItem;
  part2Variant?: 'meaning' | 'hanzi';
  options?: string[];
  correctAnswer: string;
}

const QUESTION_COUNTS: QuestionCountOption[] = [15, 30, 50];

const PART_INFO: Record<ExamPart, { title: string; subtitle: string }> = {
  1: {
    title: 'Phần 1 · Nghe hiểu',
    subtitle: 'Nghe phát âm tiếng Trung và chọn nghĩa tiếng Việt đúng',
  },
  2: {
    title: 'Phần 2 · Đọc hiểu',
    subtitle: 'Đọc chữ Hán / Pinyin và chọn đáp án tương ứng',
  },
  3: {
    title: 'Phần 3 · Viết / Gõ chữ',
    subtitle: 'Nghe phát âm và xem nghĩa tiếng Việt để gõ chính xác chữ Hán',
  },
};

function shuffleArray<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function formatTimer(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function drawWordsForExam(pool: VocabItem[], count: number): VocabItem[] {
  const result: VocabItem[] = [];
  while (result.length < count) {
    const batch = shuffleArray(pool);
    for (const item of batch) {
      result.push(item);
      if (result.length >= count) break;
    }
  }
  return result;
}

function buildExamQuestions(pool: VocabItem[], totalCount: QuestionCountOption): ExamQuestion[] {
  const part1Count = Math.round(totalCount * 0.4);
  const part2Count = Math.round(totalCount * 0.35);
  const part3Count = totalCount - part1Count - part2Count;

  const drawn = drawWordsForExam(pool, totalCount);
  const allMeanings = Array.from(
    new Set(pool.map((v) => v.meaning.trim()).filter(Boolean))
  );
  const allHanzi = Array.from(
    new Set(pool.map((v) => v.hanzi.trim()).filter(Boolean))
  );

  const questions: ExamQuestion[] = [];

  for (let i = 0; i < part1Count; i += 1) {
    const item = drawn[i];
    const correct = item.meaning.trim() || item.pinyin || item.hanzi;
    const distractors = shuffleArray(allMeanings.filter((m) => m !== correct)).slice(0, 3);
    const options = shuffleArray([correct, ...distractors]);
    questions.push({
      index: questions.length,
      part: 1,
      item,
      options,
      correctAnswer: correct,
    });
  }

  for (let i = part1Count; i < part1Count + part2Count; i += 1) {
    const item = drawn[i];
    const variant: 'meaning' | 'hanzi' = Math.random() < 0.5 ? 'meaning' : 'hanzi';
    if (variant === 'meaning') {
      const correct = item.meaning.trim() || item.pinyin;
      const distractors = shuffleArray(allMeanings.filter((m) => m !== correct)).slice(0, 3);
      const options = shuffleArray([correct, ...distractors]);
      questions.push({
        index: questions.length,
        part: 2,
        part2Variant: 'meaning',
        item,
        options,
        correctAnswer: correct,
      });
    } else {
      const correct = item.hanzi.trim();
      const distractors = shuffleArray(allHanzi.filter((h) => h !== correct)).slice(0, 3);
      const options = shuffleArray([correct, ...distractors]);
      questions.push({
        index: questions.length,
        part: 2,
        part2Variant: 'hanzi',
        item,
        options,
        correctAnswer: correct,
      });
    }
  }

  for (let i = part1Count + part2Count; i < part1Count + part2Count + part3Count; i += 1) {
    const item = drawn[i];
    questions.push({
      index: questions.length,
      part: 3,
      item,
      correctAnswer: item.hanzi.trim(),
    });
  }

  return questions;
}

export default function MockExamPage() {
  const configured = isSupabaseConfigured();
  const { playbackSpeed } = useSiteSettings();
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [stage, setStage] = useState<ExamStage>('setup');
  const [selectedHsk, setSelectedHsk] = useState<number>(1);
  const [questionCount, setQuestionCount] = useState<QuestionCountOption>(15);
  const [loadingExam, setLoadingExam] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [vocabPool, setVocabPool] = useState<VocabItem[]>([]);
  const [lessonCountFound, setLessonCountFound] = useState(0);
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const [submittedAtElapsed, setSubmittedAtElapsed] = useState(0);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const handleSubmitExam = useCallback(() => {
    if (stage !== 'exam') return;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    const totalDuration = questionCount * 60;
    setSubmittedAtElapsed(Math.max(0, totalDuration - secondsLeft));
    setStage('result');
  }, [stage, questionCount, secondsLeft]);

  useEffect(() => {
    if (stage !== 'exam') return;

    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [stage]);

  useEffect(() => {
    if (stage === 'exam' && secondsLeft === 0) {
      handleSubmitExam();
    }
  }, [stage, secondsLeft, handleSubmitExam]);

  const startExamWithPool = (pool: VocabItem[]) => {
    const generated = buildExamQuestions(pool, questionCount);
    setQuestions(generated);
    setAnswers({});
    setCurrentIdx(0);
    setSecondsLeft(questionCount * 60);
    setSubmittedAtElapsed(0);
    setStage('exam');
  };

  const handleStartExam = async () => {
    setLoadError(null);

    if (!configured) {
      setLoadError(
        'Chưa cấu hình biến môi trường NEXT_PUBLIC_SUPABASE_URL và NEXT_PUBLIC_SUPABASE_ANON_KEY.'
      );
      return;
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setLoadError('Không thể khởi tạo kết nối Supabase.');
      return;
    }

    setLoadingExam(true);
    try {
      const { data, error } = await supabase
        .from('lessons')
        .select('id, title, hsk_level, vocab_list, is_published')
        .eq('is_published', true);

      if (error) {
        setLoadError(error.message);
        return;
      }

      const matchingLessons = (data ?? []).filter(
        (lesson) => normalizeHskLevel(lesson.hsk_level) === selectedHsk
      );

      const dedupedMap = new Map<string, VocabItem>();
      for (const lesson of matchingLessons) {
        const items = normalizeVocabList(lesson.vocab_list);
        for (const item of items) {
          const key = item.hanzi.trim();
          if (key && !dedupedMap.has(key)) {
            dedupedMap.set(key, item);
          }
        }
      }

      const pool = Array.from(dedupedMap.values());
      if (pool.length === 0) {
        setLoadError(
          `Chưa có từ vựng nào trong các bài học đã xuất bản của cấp độ HSK ${selectedHsk}. Hãy chọn cấp độ khác hoặc thêm bài học ở trang Quản trị.`
        );
        return;
      }

      setLessonCountFound(matchingLessons.length);
      setVocabPool(pool);
      startExamWithPool(pool);
    } finally {
      setLoadingExam(false);
    }
  };

  const handleGenerateNewExam = () => {
    void handleStartExam();
  };

  const evaluation = useMemo(() => {
    if (questions.length === 0) {
      return {
        correctCount: 0,
        score100: 0,
        passed: false,
        wrongQuestions: [] as Array<{ question: ExamQuestion; userAnswer: string }>,
        byPart: {
          1: { correct: 0, total: 0 },
          2: { correct: 0, total: 0 },
          3: { correct: 0, total: 0 },
        },
      };
    }

    let correctCount = 0;
    const wrongQuestions: Array<{ question: ExamQuestion; userAnswer: string }> = [];
    const byPart: Record<ExamPart, { correct: number; total: number }> = {
      1: { correct: 0, total: 0 },
      2: { correct: 0, total: 0 },
      3: { correct: 0, total: 0 },
    };

    for (const q of questions) {
      byPart[q.part].total += 1;
      const rawAns = answers[q.index] ?? '';
      const isCorrect =
        q.part === 3
          ? rawAns.replace(/\s+/g, '').trim() === q.correctAnswer.replace(/\s+/g, '').trim()
          : rawAns === q.correctAnswer;

      if (isCorrect) {
        correctCount += 1;
        byPart[q.part].correct += 1;
      } else {
        wrongQuestions.push({
          question: q,
          userAnswer: rawAns.trim(),
        });
      }
    }

    const score100 = Math.round((correctCount / questions.length) * 100);
    return {
      correctCount,
      score100,
      passed: score100 >= 60,
      wrongQuestions,
      byPart,
    };
  }, [questions, answers]);

  const currentQuestion = questions[currentIdx];
  const answeredCount = useMemo(
    () =>
      questions.filter((q) => Boolean((answers[q.index] ?? '').trim())).length,
    [questions, answers]
  );

  const neutralCtaClass =
    'border border-[var(--accent-gold)]/45 bg-[var(--accent-seal)] text-white hover:bg-[var(--accent-seal-hover)]';

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      {/* STAGE 1: SETUP SCREEN */}
      {stage === 'setup' && (
        <div className="mx-auto max-w-3xl">
          <header className="mb-6 border-b border-[var(--border-hairline)] pb-5">
            <p className="text-xs font-medium text-[var(--text-muted)]">
              Kiểm tra năng lực chuẩn HSK 3.0 (Cấp 1 – Cấp 9)
            </p>
            <h1 className="font-display mt-1.5 text-3xl font-bold text-[var(--text-ink)]">
              Thi thử HSK trực tuyến
            </h1>
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              Hệ thống tự động gom toàn bộ từ vựng từ các bài học đã xuất bản của cấp độ bạn chọn
              và rút ngẫu nhiên một đề thi hoàn chỉnh gồm 3 phần: Nghe hiểu (40%), Đọc hiểu (35%)
              và Viết / Gõ chữ (25%).
            </p>
          </header>

          {loadError && (
            <div
              role="alert"
              className="mb-6 rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] p-4 text-sm text-[#991B1B] dark:border-[#EF4444]/40 dark:bg-[#991B1B]/20 dark:text-[#FCA5A5]"
            >
              {loadError}
            </div>
          )}

          <div className="space-y-6 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-8">
            {/* Select HSK Level */}
            <div>
              <label className="block text-sm font-semibold text-[var(--text-ink)]">
                1. Chọn cấp độ thi (HSK 1 – HSK 9)
              </label>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Cấp 1–6 thuộc Sơ/Trung cấp · Cấp 7–9 thuộc nhóm Cao cấp
              </p>
              <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
                {HSK_LEVELS.map((lvl) => {
                  const active = selectedHsk === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setSelectedHsk(lvl)}
                      className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'border-[var(--accent-seal)] bg-[var(--accent-seal)] text-white'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]'
                      }`}
                    >
                      {formatHskOptionLabel(lvl)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Select Question Count */}
            <div className="border-t border-[var(--border-hairline)] pt-6">
              <label className="block text-sm font-semibold text-[var(--text-ink)]">
                2. Chọn số lượng câu hỏi & Thời gian làm bài
              </label>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {QUESTION_COUNTS.map((count) => {
                  const active = questionCount === count;
                  const p1 = Math.round(count * 0.4);
                  const p2 = Math.round(count * 0.35);
                  const p3 = count - p1 - p2;
                  return (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setQuestionCount(count)}
                      className={`flex flex-col items-start rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[var(--accent-seal)] bg-[var(--bg-canvas)] ring-1 ring-[var(--accent-seal)]/30'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-canvas)]'
                      }`}
                    >
                      <span className="font-display text-lg font-bold text-[var(--text-ink)]">
                        {count} câu · {count} phút
                      </span>
                      <span className="mt-1 text-xs text-[var(--text-muted)]">
                        Nghe {p1} · Đọc {p2} · Gõ chữ {p3}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Synced Audio Speed Selection */}
            <div className="border-t border-[var(--border-hairline)] pt-6">
              <p className="mb-2 text-sm font-semibold text-[var(--text-ink)]">
                3. Tốc độ đọc phần nghe (giọng Bắc Kinh chuẩn zh-CN)
              </p>
              <PlaybackSpeedControl />
            </div>

            <div className="border-t border-[var(--border-hairline)] pt-6">
              <button
                type="button"
                disabled={loadingExam}
                onClick={handleStartExam}
                className="min-h-[48px] w-full rounded-xl bg-[var(--accent-seal)] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-seal-hover)] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                {loadingExam
                  ? 'Đang tải kho từ vựng & tạo đề...'
                  : `Bắt đầu thi thử HSK ${selectedHsk} (${questionCount} câu)`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STAGE 2: ACTIVE EXAM */}
      {stage === 'exam' && currentQuestion && (
        <div className="space-y-5">
          {/* Top Exam Status Bar with Countdown Timer & Playback Speed */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 sm:px-5 sm:py-3.5">
            <div>
              <p className="text-xs font-medium text-[var(--text-muted)]">
                Đề thi thử HSK {selectedHsk} · Nguồn {lessonCountFound} bài học ({vocabPool.length} từ)
              </p>
              <p className="font-display text-base font-bold text-[var(--text-ink)]">
                {PART_INFO[currentQuestion.part].title}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <PlaybackSpeedControl compact />

              <div
                aria-live="polite"
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-3 py-1.5 font-mono-tabular text-sm font-semibold ${
                  secondsLeft < 60
                    ? 'border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C] dark:border-[#EF4444] dark:bg-[#991B1B]/20 dark:text-[#FCA5A5]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)]'
                }`}
              >
                <Clock className="h-4 w-4" />
                <span>{formatTimer(secondsLeft)}</span>
                {secondsLeft < 60 && <span className="text-xs">Sắp hết giờ</span>}
              </div>

              <button
                type="button"
                onClick={handleSubmitExam}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[var(--accent-seal)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-seal-hover)] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Nộp bài</span>
              </button>
            </div>
          </div>

          {/* Responsive 1-Column Portrait / 2-Column Split View */}
          <div className="split-view-grid">
            {/* Left / Top Question Workspace */}
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-4">
                <span className="font-mono-tabular text-xs font-semibold text-[var(--accent-seal)]">
                  Câu {currentQuestion.index + 1} / {questions.length}
                </span>
                <span className="text-xs text-[var(--text-muted)]">
                  {PART_INFO[currentQuestion.part].subtitle}
                </span>
              </div>

              {/* PART 1: NGHE HIỂU */}
              {currentQuestion.part === 1 && (
                <div className="mt-5 space-y-5">
                  <div className="flex flex-col items-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5 text-center sm:p-6">
                    <p className="text-xs font-medium text-[var(--text-muted)]">
                      Bấm nút bên dưới để nghe phát âm tiếng Trung (ẩn chữ Hán)
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        playVocabAudio({
                          hanzi: currentQuestion.item.hanzi,
                          audioUrl: currentQuestion.item.audio_url,
                          rate: playbackSpeed,
                          audioRef,
                          onStart: () => setSpeakingKey(`q-${currentQuestion.index}`),
                          onEnd: () => setSpeakingKey(null),
                        })
                      }
                      className={`mt-4 inline-flex min-h-[52px] items-center gap-2.5 rounded-xl px-6 py-3 text-sm font-semibold transition-colors cursor-pointer ${
                        speakingKey === `q-${currentQuestion.index}`
                          ? 'bg-[var(--accent-seal)] text-white'
                          : neutralCtaClass
                      }`}
                    >
                      <Volume2 className="h-5 w-5" />
                      <span>Nghe phát âm câu {currentQuestion.index + 1}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {(currentQuestion.options ?? []).map((opt, idx) => {
                      const selected = answers[currentQuestion.index] === opt;
                      return (
                        <button
                          key={`${opt}-${idx}`}
                          type="button"
                          onClick={() =>
                            setAnswers((prev) => ({
                              ...prev,
                              [currentQuestion.index]: opt,
                            }))
                          }
                          className={`flex min-h-[52px] items-center rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors cursor-pointer ${
                            selected
                              ? 'border-[var(--accent-seal)] bg-[var(--bg-canvas)] text-[var(--accent-seal)] ring-1 ring-[var(--accent-seal)]/30'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-ink)] hover:bg-[var(--bg-canvas)]'
                          }`}
                        >
                          <span className="mr-2.5 font-mono-tabular text-xs font-semibold opacity-70">
                            {String.fromCharCode(65 + idx)}.
                          </span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* PART 2: ĐỌC HIỂU */}
              {currentQuestion.part === 2 && (
                <div className="mt-5 space-y-5">
                  <div className="flex flex-col items-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5 text-center sm:p-6">
                    {currentQuestion.part2Variant === 'meaning' ? (
                      <>
                        <p className="text-xs font-medium text-[var(--text-muted)]">
                          Chọn nghĩa tiếng Việt đúng với từ bên dưới
                        </p>
                        {sanitizeMediaUrl(currentQuestion.item.image_url) && (
                          <img
                            src={sanitizeMediaUrl(currentQuestion.item.image_url)}
                            alt={currentQuestion.item.hanzi}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="mt-3 h-20 w-20 rounded-xl border border-[var(--border-hairline)] object-cover"
                          />
                        )}
                        <p className="font-hanzi mt-3 text-4xl font-semibold text-[var(--text-ink)] sm:text-5xl">
                          {currentQuestion.item.hanzi}
                        </p>
                        {currentQuestion.item.pinyin && (
                          <p className="mt-2 text-base font-medium text-[var(--accent-seal)]">
                            {currentQuestion.item.pinyin}
                          </p>
                        )}
                      </>
                    ) : (
                      <>
                        <p className="text-xs font-medium text-[var(--text-muted)]">
                          Chọn chữ Hán đúng với nghĩa và Pinyin bên dưới
                        </p>
                        <p className="mt-3 text-xl font-bold text-[var(--text-ink)]">
                          {currentQuestion.item.meaning}
                        </p>
                        {currentQuestion.item.pinyin && (
                          <p className="mt-1.5 text-base font-medium text-[var(--accent-seal)]">
                            {currentQuestion.item.pinyin}
                          </p>
                        )}
                      </>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {(currentQuestion.options ?? []).map((opt, idx) => {
                      const selected = answers[currentQuestion.index] === opt;
                      return (
                        <button
                          key={`${opt}-${idx}`}
                          type="button"
                          onClick={() =>
                            setAnswers((prev) => ({
                              ...prev,
                              [currentQuestion.index]: opt,
                            }))
                          }
                          className={`flex min-h-[52px] items-center rounded-xl border px-4 py-3 text-left transition-colors cursor-pointer ${
                            currentQuestion.part2Variant === 'hanzi'
                              ? 'font-hanzi text-xl font-semibold'
                              : 'text-sm font-medium'
                          } ${
                            selected
                              ? 'border-[var(--accent-seal)] bg-[var(--bg-canvas)] text-[var(--accent-seal)] ring-1 ring-[var(--accent-seal)]/30'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-ink)] hover:bg-[var(--bg-canvas)]'
                          }`}
                        >
                          <span className="mr-2.5 font-sans font-mono-tabular text-xs font-semibold opacity-70">
                            {String.fromCharCode(65 + idx)}.
                          </span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* PART 3: VIẾT / GÕ CHỮ */}
              {currentQuestion.part === 3 && (
                <div className="mt-5 space-y-5">
                  <div className="flex flex-col items-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5 text-center sm:p-6">
                    <p className="text-xs font-medium text-[var(--text-muted)]">
                      Nghe phát âm và nhìn nghĩa tiếng Việt để gõ chữ Hán chính xác
                    </p>
                    <p className="mt-2 text-xl font-bold text-[var(--text-ink)]">
                      {currentQuestion.item.meaning}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        playVocabAudio({
                          hanzi: currentQuestion.item.hanzi,
                          audioUrl: currentQuestion.item.audio_url,
                          rate: playbackSpeed,
                          audioRef,
                          onStart: () => setSpeakingKey(`q-${currentQuestion.index}`),
                          onEnd: () => setSpeakingKey(null),
                        })
                      }
                      className={`mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                        speakingKey === `q-${currentQuestion.index}`
                          ? 'bg-[var(--accent-seal)] text-white'
                          : neutralCtaClass
                      }`}
                    >
                      <Volume2 className="h-4 w-4" />
                      <span>Nghe phát âm</span>
                    </button>
                  </div>

                  <div>
                    <label
                      htmlFor="exam-hanzi-input"
                      className="block text-xs font-semibold text-[var(--text-ink)]"
                    >
                      Nhập chữ Hán của bạn
                    </label>
                    <input
                      id="exam-hanzi-input"
                      type="text"
                      value={answers[currentQuestion.index] ?? ''}
                      onChange={(e) =>
                        setAnswers((prev) => ({
                          ...prev,
                          [currentQuestion.index]: e.target.value,
                        }))
                      }
                      placeholder="Gõ chữ Hán vào đây..."
                      autoCapitalize="off"
                      autoCorrect="off"
                      spellCheck={false}
                      className="mt-2 min-h-[52px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 font-hanzi text-xl text-[var(--text-ink)]"
                    />
                  </div>
                </div>
              )}

              {/* Question Prev / Next Controls */}
              <div className="mt-6 flex items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-5">
                <button
                  type="button"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((prev) => Math.max(0, prev - 1))}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Câu trước</span>
                </button>

                {currentIdx < questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setCurrentIdx((prev) => Math.min(questions.length - 1, prev + 1))
                    }
                    className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer ${neutralCtaClass}`}
                  >
                    <span>Câu tiếp theo</span>
                    <ChevronRight className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSubmitExam}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[var(--accent-seal)] px-5 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-seal-hover)] cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Hoàn thành & Nộp bài</span>
                  </button>
                )}
              </div>
            </div>

            {/* Right / Bottom Question Navigator Grid */}
            <aside className="split-view-sticky space-y-5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
              <div className="border-b border-[var(--border-hairline)] pb-3">
                <h2 className="font-display text-base font-bold text-[var(--text-ink)]">
                  Bảng câu hỏi ({answeredCount}/{questions.length} đã trả lời)
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Chạm vào số câu để chuyển nhanh giữa 3 phần thi
                </p>
              </div>

              {([1, 2, 3] as ExamPart[]).map((part) => {
                const partQuestions = questions.filter((q) => q.part === part);
                if (partQuestions.length === 0) return null;
                return (
                  <div key={part}>
                    <p className="mb-2 text-xs font-semibold text-[var(--text-muted)]">
                      {PART_INFO[part].title} ({partQuestions.length} câu)
                    </p>
                    <div className="grid grid-cols-5 gap-2">
                      {partQuestions.map((q) => {
                        const isCurrent = q.index === currentIdx;
                        const isDone = Boolean((answers[q.index] ?? '').trim());
                        return (
                          <button
                            key={q.index}
                            type="button"
                            onClick={() => setCurrentIdx(q.index)}
                            className={`min-h-[40px] rounded-lg border font-mono-tabular text-xs font-semibold transition-colors cursor-pointer ${
                              isCurrent
                                ? 'border-[var(--accent-seal)] bg-[var(--accent-seal)] text-white'
                                : isDone
                                ? 'border-[#0F766E]/40 bg-[#F0FDFA] text-[#0F766E] dark:border-[#2DD4BF]/40 dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]'
                            }`}
                          >
                            {q.index + 1}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              <button
                type="button"
                onClick={handleSubmitExam}
                className="min-h-[44px] w-full rounded-xl bg-[var(--accent-seal)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-seal-hover)] cursor-pointer"
              >
                Nộp bài & Chấm điểm
              </button>
            </aside>
          </div>
        </div>
      )}

      {/* STAGE 3: RESULT & WRONG ANSWERS REVIEW */}
      {stage === 'result' && (
        <div className="space-y-6">
          {/* Score Card */}
          <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-semibold">
                  {evaluation.passed ? (
                    <span className="inline-flex items-center gap-1.5 text-[var(--accent-jade)]">
                      <Check className="h-4 w-4" />
                      Đạt chuẩn (≥ 60/100 điểm)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-[var(--accent-seal)]">
                      <X className="h-4 w-4" />
                      Chưa đạt (Cần từ 60/100 điểm)
                    </span>
                  )}
                  <span aria-hidden="true" className="text-[var(--text-muted)]">
                    ·
                  </span>
                  <span className="text-[var(--text-muted)]">
                    HSK {selectedHsk} · Thời gian làm: {formatTimer(submittedAtElapsed)}
                  </span>
                </div>

                <h1 className="font-display font-mono-tabular mt-2 text-4xl font-bold text-[var(--text-ink)] sm:text-5xl">
                  {evaluation.score100} / 100 điểm
                </h1>
                <p className="mt-1.5 text-sm text-[var(--text-muted)]">
                  Trả lời đúng{' '}
                  <strong className="font-mono-tabular text-[var(--text-ink)]">
                    {evaluation.correctCount} / {questions.length}
                  </strong>{' '}
                  câu hỏi
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleGenerateNewExam}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--accent-seal)] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-seal-hover)] cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Thi đề mới khác</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStage('setup')}
                  className="inline-flex min-h-[44px] items-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  Đổi cấp độ / số câu
                </button>
              </div>
            </div>

            {/* 3-Part Score Breakdown */}
            <div className="mt-6 grid grid-cols-1 gap-3 border-t border-[var(--border-hairline)] pt-6 sm:grid-cols-3">
              {([1, 2, 3] as ExamPart[]).map((part) => {
                const stat = evaluation.byPart[part];
                return (
                  <div
                    key={part}
                    className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4"
                  >
                    <p className="text-xs font-semibold text-[var(--text-muted)]">
                      {PART_INFO[part].title}
                    </p>
                    <p className="font-display font-mono-tabular mt-1 text-2xl font-bold text-[var(--text-ink)]">
                      {stat.correct} / {stat.total}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Wrong Questions Review */}
          <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
              <div>
                <h2 className="font-display text-xl font-bold text-[var(--text-ink)]">
                  Chi tiết các câu làm sai ({evaluation.wrongQuestions.length})
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Xem lại đáp án chuẩn và nghe lại phát âm từng từ để ghi nhớ chính xác
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <PlaybackSpeedControl compact />
                <Link
                  href="/"
                  className="text-xs font-semibold text-[var(--accent-seal)] hover:underline whitespace-nowrap"
                >
                  Ôn lại danh sách bài học →
                </Link>
              </div>
            </div>

            {evaluation.wrongQuestions.length === 0 ? (
              <div className="py-8 text-center text-sm font-medium text-[var(--accent-jade)]">
                Tuyệt vời! Bạn không làm sai câu nào trong đề thi này.
              </div>
            ) : (
              <ul className="divide-y divide-[var(--border-hairline)]">
                {evaluation.wrongQuestions.map(({ question, userAnswer }) => (
                  <li
                    key={question.index}
                    className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                        <span className="font-mono-tabular font-semibold text-[var(--text-ink)]">
                          Câu {question.index + 1}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{PART_INFO[question.part].title}</span>
                      </div>

                      <div className="flex flex-wrap items-baseline gap-2.5">
                        <span className="font-hanzi text-2xl font-semibold text-[var(--text-ink)]">
                          {question.item.hanzi}
                        </span>
                        <span className="text-sm font-medium text-[var(--accent-seal)]">
                          {question.item.pinyin}
                        </span>
                        <span className="text-sm text-[var(--text-ink)]">
                          — {question.item.meaning}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-xs">
                        <span className="text-[#B91C1C] dark:text-[#FCA5A5]">
                          Bạn chọn/nhập:{' '}
                          <strong className="font-semibold">
                            {userAnswer || 'Chưa trả lời'}
                          </strong>
                        </span>
                        <span aria-hidden="true" className="text-[var(--text-muted)]">
                          ·
                        </span>
                        <span className="text-[var(--accent-jade)]">
                          Đáp án đúng:{' '}
                          <strong className="font-semibold">{question.correctAnswer}</strong>
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        playVocabAudio({
                          hanzi: question.item.hanzi,
                          audioUrl: question.item.audio_url,
                          rate: playbackSpeed,
                          audioRef,
                          onStart: () => setSpeakingKey(`rev-${question.index}`),
                          onEnd: () => setSpeakingKey(null),
                        })
                      }
                      aria-label={`Nghe lại phát âm ${question.item.hanzi}`}
                      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        speakingKey === `rev-${question.index}`
                          ? 'border-[var(--accent-seal)] bg-[var(--accent-seal)] text-white'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]'
                      }`}
                    >
                      <Volume2 className="h-4 w-4" />
                      <span>Nghe lại</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
