'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { BookOpen, Layers, ListChecks, PenTool, Sparkles, Volume2 } from 'lucide-react';
import {
  HSK_LEVELS,
  formatHskLabel,
  formatHskOptionLabel,
  normalizeHskLevel,
  normalizeVocabList,
  type Lesson,
  type VocabItem,
} from '@/lib/types';
import { formatShortLessonTitle } from '@/lib/practiceUtils';
import { useSiteSettings } from '@/components/SiteSettingsProvider';
import { PlaybackSpeedControl } from '@/components/PlaybackSpeedControl';
import { FlashcardTab } from '@/components/practice/FlashcardTab';
import { QuizTab } from '@/components/practice/QuizTab';
import { WordMatchTab } from '@/components/practice/WordMatchTab';
import { ListeningClozeTab } from '@/components/practice/ListeningClozeTab';
import { RuleCardsTab } from '@/components/practice/RuleCardsTab';

interface PracticeHubProps {
  initialLessons: Lesson[];
  supabaseConfigured: boolean;
  loadError: string | null;
}

type PracticeHubTab = 'flashcard' | 'quiz' | 'match' | 'cloze' | 'rules';

export function PracticeHub({
  initialLessons,
  supabaseConfigured,
  loadError,
}: PracticeHubProps) {
  const { playbackSpeed } = useSiteSettings();
  const [selectedHsk, setSelectedHsk] = useState<number | 'all'>('all');
  const [selectedLessonId, setSelectedLessonId] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<PracticeHubTab>('flashcard');

  const levelCounts = useMemo(() => {
    const counts = new Map<number, number>();
    for (const lvl of HSK_LEVELS) counts.set(lvl, 0);
    for (const lesson of initialLessons) {
      const lvl = normalizeHskLevel(lesson.hsk_level);
      if (lvl && counts.has(lvl)) {
        counts.set(lvl, (counts.get(lvl) ?? 0) + 1);
      }
    }
    return counts;
  }, [initialLessons]);

  const lessonsInHsk = useMemo(() => {
    if (selectedHsk === 'all') return initialLessons;
    return initialLessons.filter((l) => normalizeHskLevel(l.hsk_level) === selectedHsk);
  }, [initialLessons, selectedHsk]);

  const activeLesson = useMemo(() => {
    if (selectedLessonId === 'all') return null;
    return lessonsInHsk.find((l) => l.id === selectedLessonId) ?? null;
  }, [lessonsInHsk, selectedLessonId]);

  const targetLessons = useMemo(
    () => (activeLesson ? [activeLesson] : lessonsInHsk),
    [activeLesson, lessonsInHsk]
  );

  const activeVocabList = useMemo<VocabItem[]>(() => {
    const deduped = new Map<string, VocabItem>();
    for (const lesson of targetLessons) {
      for (const item of normalizeVocabList(lesson.vocab_list)) {
        const key = `${item.hanzi}::${item.meaning}`;
        if (!deduped.has(key)) {
          deduped.set(key, item);
        }
      }
    }
    return Array.from(deduped.values());
  }, [targetLessons]);

  const allPoolVocab = useMemo<VocabItem[]>(() => {
    const deduped = new Map<string, VocabItem>();
    for (const lesson of initialLessons) {
      for (const item of normalizeVocabList(lesson.vocab_list)) {
        const key = `${item.hanzi}::${item.meaning}`;
        if (!deduped.has(key)) {
          deduped.set(key, item);
        }
      }
    }
    return Array.from(deduped.values());
  }, [initialLessons]);

  const flashcardLessonLabel = activeLesson
    ? formatShortLessonTitle(activeLesson.title)
    : selectedHsk === 'all'
    ? 'Tất cả bài'
    : `Tất cả HSK ${selectedHsk}`;

  const handleChangeHsk = (nextHsk: number | 'all') => {
    setSelectedHsk(nextHsk);
    setSelectedLessonId('all');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <header className="mb-6 border-b border-[var(--border-hairline)] pb-5">
        <p className="text-xs font-medium text-[var(--text-muted)]">
          Luyện tập tương tác HSK 3.0 (Cấp 1 – Cấp 9) · Giọng phổ thông Bắc Kinh (zh-CN)
        </p>
        <div className="mt-1.5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-display text-balance text-2xl font-bold tracking-tight text-[var(--text-ink)] sm:text-3xl">
              Trung tâm Bài Tập & Ôn luyện
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Chọn cấp độ HSK và bài học để luyện Flashcard, Trắc nghiệm, Ghép từ, Nghe điền câu và
              Ghi nhớ quy tắc.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <Link
              href="/luyen-tap-nddv"
              className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-[#D4AF37] bg-[#0F294A] px-4 py-2 text-xs font-bold text-[#FAF8F5] hover:bg-[#0A1D36] whitespace-nowrap shrink-0"
            >
              Luyện chuẩn NDĐV (HSK 1–3) →
            </Link>
            <Link
              href="/thi-thu"
              className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] whitespace-nowrap shrink-0"
            >
              Chuyển sang Thi thử →
            </Link>
          </div>
        </div>
      </header>

      {!supabaseConfigured && (
        <div
          role="status"
          className="mb-6 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 text-sm text-[var(--text-ink)]"
        >
          Chưa cấu hình biến môi trường Supabase để tải danh sách bài học.
        </div>
      )}

      {loadError && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] p-4 text-sm text-[#991B1B] dark:border-[#EF4444]/40 dark:bg-[#991B1B]/20 dark:text-[#FCA5A5]"
        >
          Không thể tải dữ liệu bài học: {loadError}
        </div>
      )}

      {/* Workspace Filter Bar: HSK 1-9 + Lesson Selector + Playback Speed */}
      <section
        aria-label="Bộ lọc bài tập"
        className="mb-6 space-y-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5"
      >
        <div
          role="group"
          aria-label="Chọn cấp độ HSK"
          className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1.5"
        >
          <button
            type="button"
            onClick={() => handleChangeHsk('all')}
            className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedHsk === 'all'
                ? 'bg-[var(--bg-surface)] text-[var(--text-ink)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
            }`}
          >
            Tất cả <span className="font-mono-tabular opacity-75">({initialLessons.length})</span>
          </button>

          {HSK_LEVELS.map((lvl) => {
            const count = levelCounts.get(lvl) ?? 0;
            const active = selectedHsk === lvl;
            return (
              <React.Fragment key={lvl}>
                {lvl === 7 && (
                  <span
                    aria-hidden="true"
                    className="mx-0.5 hidden h-5 w-px bg-[var(--border-hairline)] sm:inline-block"
                  />
                )}
                {lvl === 7 && (
                  <span className="px-1 text-[11px] font-medium text-[var(--text-muted)] whitespace-nowrap shrink-0">
                    Cao cấp:
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => handleChangeHsk(lvl)}
                  title={formatHskOptionLabel(lvl)}
                  className={`min-h-[38px] rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-seal)] text-white shadow-xs'
                      : 'text-[var(--text-muted)] hover:bg-[var(--bg-surface)]/70 hover:text-[var(--text-ink)]'
                  }`}
                >
                  HSK {lvl} <span className="font-mono-tabular opacity-80">({count})</span>
                </button>
              </React.Fragment>
            );
          })}
        </div>

        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-1 flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
            <label
              htmlFor="practice-lesson-select"
              className="text-xs font-semibold text-[var(--text-ink)] whitespace-nowrap shrink-0"
            >
              Chọn bài học:
            </label>
            <select
              id="practice-lesson-select"
              value={selectedLessonId}
              onChange={(e) => setSelectedLessonId(e.target.value)}
              className="min-h-[44px] w-full max-w-md rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-base text-[var(--text-ink)]"
            >
              <option value="all">
                {selectedHsk === 'all'
                  ? `Tất cả bài học (${lessonsInHsk.length} bài)`
                  : `Tất cả bài HSK ${selectedHsk} (${lessonsInHsk.length} bài)`}
              </option>
              {lessonsInHsk.map((lesson) => (
                <option key={lesson.id} value={lesson.id}>
                  [{formatHskLabel(lesson.hsk_level)}] {lesson.title} (
                  {normalizeVocabList(lesson.vocab_list).length} từ)
                </option>
              ))}
            </select>
            <span className="font-mono-tabular text-xs text-[var(--text-muted)] whitespace-nowrap">
              {activeVocabList.length} từ vựng sẵn sàng
            </span>
          </div>

          <PlaybackSpeedControl compact />
        </div>
      </section>

      {/* 5 Exercise Tabs */}
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div
          role="tablist"
          aria-label="5 chế độ bài tập"
          className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 p-2 sm:p-2.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'flashcard'}
            onClick={() => setActiveTab('flashcard')}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'flashcard'
                ? 'bg-[var(--accent-seal)] text-white shadow-xs'
                : 'text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-ink)]'
            }`}
          >
            <Layers className="h-3.5 w-3.5 shrink-0" />
            <span className="max-w-[180px] truncate">Flashcard ({flashcardLessonLabel})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'quiz'}
            onClick={() => setActiveTab('quiz')}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'quiz'
                ? 'bg-[var(--accent-seal)] text-white shadow-xs'
                : 'text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-ink)]'
            }`}
          >
            <ListChecks className="h-3.5 w-3.5 shrink-0" />
            <span>Trắc nghiệm</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'match'}
            onClick={() => setActiveTab('match')}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'match'
                ? 'bg-[var(--accent-seal)] text-white shadow-xs'
                : 'text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-ink)]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>Ghép từ</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'cloze'}
            onClick={() => setActiveTab('cloze')}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'cloze'
                ? 'bg-[var(--accent-seal)] text-white shadow-xs'
                : 'text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-ink)]'
            }`}
          >
            <Volume2 className="h-3.5 w-3.5 shrink-0" />
            <span>Nghe câu & Điền chỗ trống</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'rules'}
            onClick={() => setActiveTab('rules')}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'rules'
                ? 'bg-[var(--accent-seal)] text-white shadow-xs'
                : 'text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-ink)]'
            }`}
          >
            <PenTool className="h-3.5 w-3.5 shrink-0" />
            <span>Ghi nhớ quy tắc</span>
          </button>
        </div>

        <div className="p-4 sm:p-6">
          {initialLessons.length === 0 && activeTab !== 'rules' ? (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-8 text-center">
              <BookOpen className="mx-auto h-8 w-8 text-[var(--text-muted)]" />
              <p className="mt-3 text-sm font-semibold text-[var(--text-ink)]">
                Chưa có bài học nào được xuất bản
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Bạn vẫn có thể luyện tập ngay ở tab &ldquo;Ghi nhớ quy tắc&rdquo; hoặc thêm bài học tại trang Quản trị.
              </p>
            </div>
          ) : (
            <>
              {activeTab === 'flashcard' && (
                <FlashcardTab
                  vocabList={activeVocabList}
                  lessonLabel={flashcardLessonLabel}
                  playbackSpeed={playbackSpeed}
                />
              )}
              {activeTab === 'quiz' && (
                <QuizTab
                  vocabList={activeVocabList}
                  allPoolVocab={allPoolVocab}
                  playbackSpeed={playbackSpeed}
                />
              )}
              {activeTab === 'match' && (
                <WordMatchTab
                  vocabList={activeVocabList}
                  playbackSpeed={playbackSpeed}
                />
              )}
              {activeTab === 'cloze' && (
                <ListeningClozeTab
                  targetLessons={targetLessons}
                  allPublishedLessons={initialLessons}
                  playbackSpeed={playbackSpeed}
                />
              )}
              {activeTab === 'rules' && (
                <RuleCardsTab
                  targetLessons={targetLessons}
                  allPublishedLessons={initialLessons}
                  playbackSpeed={playbackSpeed}
                />
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}
