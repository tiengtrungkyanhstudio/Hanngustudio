'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, FileAudio, Search } from 'lucide-react';
import {
  HSK_LEVELS,
  formatHskLabel,
  normalizeHskLevel,
  normalizeVocabList,
  type Lesson,
} from '@/lib/types';
import { MarkdownRenderer } from '@/components/MarkdownRenderer';
import { VocabTable } from '@/components/VocabTable';
import { PracticeArena } from '@/components/PracticeArena';
import { useAuth } from '@/components/AuthProvider';

interface LessonExplorerProps {
  initialLessons: Lesson[];
  supabaseConfigured: boolean;
  loadError: string | null;
}

export function LessonExplorer({
  initialLessons,
  supabaseConfigured,
  loadError,
}: LessonExplorerProps) {
  const { user } = useAuth();
  const [selectedHsk, setSelectedHsk] = useState<number | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeLessonId, setActiveLessonId] = useState<string | null>(
    initialLessons[0]?.id ?? null
  );
  const [heroImgFailed, setHeroImgFailed] = useState(false);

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

  const filteredLessons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return initialLessons.filter((lesson) => {
      const lvl = normalizeHskLevel(lesson.hsk_level);
      if (selectedHsk !== 'all' && lvl !== selectedHsk) {
        return false;
      }
      if (!q) return true;
      const vocab = normalizeVocabList(lesson.vocab_list);
      const inVocab = vocab.some(
        (v) =>
          v.hanzi.toLowerCase().includes(q) ||
          v.pinyin.toLowerCase().includes(q) ||
          v.meaning.toLowerCase().includes(q)
      );
      return (
        lesson.title.toLowerCase().includes(q) ||
        (lesson.summary ?? '').toLowerCase().includes(q) ||
        inVocab
      );
    });
  }, [initialLessons, selectedHsk, searchQuery]);

  const activeLesson = useMemo(() => {
    if (filteredLessons.length === 0) return null;
    return (
      filteredLessons.find((l) => l.id === activeLessonId) ?? filteredLessons[0]
    );
  }, [filteredLessons, activeLessonId]);

  const activeVocab = useMemo(
    () => (activeLesson ? normalizeVocabList(activeLesson.vocab_list) : []),
    [activeLesson]
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      {/* Hero Section */}
      <section className="mb-8 grid grid-cols-1 items-stretch overflow-hidden rounded-2xl border border-[#E5E0D8] bg-white lg:grid-cols-12">
        <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-7">
          <div>
            <p className="text-xs font-medium tracking-wide text-[#57534E]">
              Chương trình Hán ngữ tiêu chuẩn HSK 3.0 (Cấp 1 – Cấp 9)
            </p>
            <h1 className="font-display mt-3 text-balance text-3xl font-bold tracking-tight text-[#1C1917] sm:text-4xl">
              Học tiếng Trung bài bản với bài giảng chuẩn mực và từ vựng Hán tự
            </h1>
            <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-[#57534E]">
              Khám phá giáo trình phân cấp theo 9 cấp độ chuẩn HSK 3.0, luyện đọc chữ Hán kèm
              Pinyin và truy cập kho tài liệu PDF, MP3 dành riêng cho học viên.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <a
              href="#danh-sach-bai-hoc"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#B91C1C] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#991B1B]"
            >
              <span>Xem bài học công khai</span>
              <ArrowRight className="h-4 w-4" />
            </a>
            <Link
              href="/tai-lieu"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] px-5 py-2.5 text-sm font-semibold text-[#1C1917] transition-colors hover:bg-[#F3F1EC]"
            >
              <FileAudio className="h-4 w-4 text-[#B91C1C]" />
              <span>Kho tài liệu học viên</span>
            </Link>
          </div>
        </div>

        <div className="relative min-h-[200px] border-t border-[#E5E0D8] bg-[#F3F1EC] lg:col-span-5 lg:border-l lg:border-t-0">
          {!heroImgFailed ? (
            <img
              src="/images/chinese-study-desk.jpg"
              alt="Bàn học thư pháp tiếng Trung với sổ luyện viết, mực tàu và tách trà sứ trắng"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full min-h-[220px] flex-col items-center justify-center p-6 text-center">
              <span className="font-hanzi text-5xl font-semibold text-[#1C1917]">汉语</span>
              <span className="mt-2 text-xs text-[#57534E]">Lộ trình HSK 3.0 (Cấp 1 – 9)</span>
            </div>
          )}
        </div>
      </section>

      {/* Supabase configuration notice if env vars are missing */}
      {!supabaseConfigured && (
        <div
          role="status"
          className="mb-8 rounded-xl border border-[#E5E0D8] bg-[#F3F1EC] p-5 text-sm text-[#1C1917]"
        >
          <p className="font-semibold">Chưa cấu hình kết nối Supabase</p>
          <p className="mt-1 text-[#57534E]">
            Hãy thiết lập hai biến môi trường{' '}
            <code className="font-mono text-xs text-[#991B1B]">NEXT_PUBLIC_SUPABASE_URL</code> và{' '}
            <code className="font-mono text-xs text-[#991B1B]">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{' '}
            để tải danh sách bài học từ bảng <code className="font-mono text-xs">lessons</code>,
            tài khoản <code className="font-mono text-xs">profiles</code> và kho tài liệu{' '}
            <code className="font-mono text-xs">documents</code>.
          </p>
        </div>
      )}

      {loadError && (
        <div
          role="alert"
          className="mb-8 rounded-xl border border-[#B91C1C]/30 bg-white p-5 text-sm text-[#991B1B]"
        >
          <p className="font-semibold">Không thể tải dữ liệu bài học</p>
          <p className="mt-1 text-[#57534E]">{loadError}</p>
        </div>
      )}

      {/* Filter & Search Toolbar */}
      <section id="danh-sach-bai-hoc" className="mb-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#1C1917]">
              Bài học đã xuất bản
            </h2>
            <p className="mt-0.5 text-xs text-[#57534E]">
              Hiển thị {filteredLessons.length} trên tổng số {initialLessons.length} bài học công khai · Cấp 7–9 thuộc nhóm Cao cấp
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#57534E]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm bài học, chữ Hán, Pinyin..."
              aria-label="Tìm kiếm bài học"
              className="min-h-[44px] w-full rounded-lg border border-[#E5E0D8] bg-white pl-9 pr-3 text-sm text-[#1C1917] placeholder:text-[#57534E]/70"
            />
          </div>
        </div>

        {/* HSK 3.0 Level Segmented Filter (Cấp 1 – 9) */}
        <div
          role="group"
          aria-label="Lọc theo cấp độ HSK 3.0 từ Cấp 1 đến Cấp 9"
          className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#E5E0D8] bg-[#F3F1EC] p-1.5"
        >
          <button
            type="button"
            onClick={() => setSelectedHsk('all')}
            className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedHsk === 'all'
                ? 'bg-white text-[#1C1917] shadow-xs'
                : 'text-[#57534E] hover:text-[#1C1917]'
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
                    className="mx-1 hidden h-5 w-px bg-[#E5E0D8] sm:inline-block"
                  />
                )}
                {lvl === 7 && (
                  <span className="px-1.5 text-[11px] font-medium text-[#57534E] whitespace-nowrap shrink-0">
                    Cao cấp:
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedHsk(lvl)}
                  title={lvl >= 7 ? `HSK ${lvl} (Cao cấp)` : `HSK ${lvl}`}
                  className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#B91C1C] text-white shadow-xs'
                      : 'text-[#57534E] hover:bg-white/60 hover:text-[#1C1917]'
                  }`}
                >
                  HSK {lvl}{' '}
                  <span className="font-mono-tabular opacity-80">({count})</span>
                </button>
              </React.Fragment>
            );
          })}
        </div>
      </section>

      {/* Responsive 1-Column Portrait / 2-Column Split View on Landscape & 7.6" Foldable */}
      {filteredLessons.length === 0 ? (
        <div className="rounded-2xl border border-[#E5E0D8] bg-white p-10 text-center">
          <BookOpen className="mx-auto h-8 w-8 text-[#57534E]" />
          <h3 className="font-display mt-3 text-lg font-semibold text-[#1C1917]">
            Chưa tìm thấy bài học phù hợp
          </h3>
          <p className="mt-1 text-sm text-[#57534E]">
            {initialLessons.length === 0
              ? 'Chưa có bài học nào được xuất bản (is_published = true) trong cơ sở dữ liệu.'
              : 'Thử chọn cấp độ HSK khác hoặc xóa từ khóa tìm kiếm.'}
          </p>
          {(selectedHsk !== 'all' || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setSelectedHsk('all');
                setSearchQuery('');
              }}
              className="mt-4 min-h-[44px] rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] px-4 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#F3F1EC] cursor-pointer"
            >
              Đặt lại bộ lọc
            </button>
          )}
        </div>
      ) : (
        <div className="split-view-grid">
          {/* Left Column: Lessons List */}
          <div className="space-y-3">
            {filteredLessons.map((lesson) => {
              const vocabCount = normalizeVocabList(lesson.vocab_list).length;
              const isSelected = activeLesson?.id === lesson.id;
              return (
                <article
                  key={lesson.id}
                  onClick={() => setActiveLessonId(lesson.id)}
                  className={`group rounded-xl border bg-white p-5 transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#B91C1C] ring-1 ring-[#B91C1C]/20'
                      : 'border-[#E5E0D8] hover:border-[#1C1917]/30'
                  }`}
                >
                  {/* Unboxed inline metadata */}
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
                    <span className="font-semibold text-[#B91C1C]">
                      {formatHskLabel(lesson.hsk_level)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{vocabCount} từ vựng</span>
                    <span aria-hidden="true">·</span>
                    <span>Công khai</span>
                  </div>

                  <h3 className="font-display mt-2 text-lg font-semibold leading-snug text-[#1C1917]">
                    <Link
                      href={`/bai-hoc/${lesson.slug}`}
                      className="hover:text-[#B91C1C] transition-colors"
                    >
                      {lesson.title}
                    </Link>
                  </h3>

                  {lesson.summary && (
                    <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-[#57534E]">
                      {lesson.summary}
                    </p>
                  )}

                  <div className="mt-4 flex items-center justify-between border-t border-[#E5E0D8] pt-3">
                    <Link
                      href={`/bai-hoc/${lesson.slug}`}
                      className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-[#B91C1C] hover:text-[#991B1B]"
                    >
                      <span>Mở bài học đầy đủ</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <span className="hidden text-xs text-[#57534E] sm:inline">
                      {isSelected ? 'Đang xem trước' : 'Bấm để xem nhanh'}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Right Column: Split-View Quick Study Pane (Sticky on Landscape / 7.6" Foldable / Desktop) */}
          {activeLesson && (
            <aside
              aria-label="Khung học nhanh Split View"
              className="split-view-sticky hidden space-y-5 rounded-2xl border border-[#E5E0D8] bg-white p-6 min-[600px]:block"
            >
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5E0D8] pb-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#57534E]">
                    <span className="font-semibold text-[#B91C1C]">
                      {formatHskLabel(activeLesson.hsk_level)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{activeVocab.length} từ vựng</span>
                  </div>
                  <h2 className="font-display mt-1.5 text-2xl font-bold text-[#1C1917]">
                    {activeLesson.title}
                  </h2>
                  {activeLesson.summary && (
                    <p className="mt-1.5 text-sm text-[#57534E]">{activeLesson.summary}</p>
                  )}
                </div>

                <Link
                  href={`/bai-hoc/${activeLesson.slug}`}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#B91C1C] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#991B1B] whitespace-nowrap shrink-0"
                >
                  <span>Đọc toàn bài</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div>
                <h3 className="mb-2 text-xs font-semibold tracking-wide text-[#57534E]">
                  Nội dung tóm tắt
                </h3>
                <div className="max-h-60 overflow-y-auto rounded-xl border border-[#E5E0D8] bg-[#FAF9F6] p-4">
                  <MarkdownRenderer content={activeLesson.content_markdown} />
                </div>
              </div>

              <VocabTable vocabList={activeVocab.slice(0, 8)} compact />

              {activeVocab.length > 8 && (
                <div className="text-right">
                  <Link
                    href={`/bai-hoc/${activeLesson.slug}`}
                    className="text-xs font-semibold text-[#B91C1C] hover:underline"
                  >
                    Xem toàn bộ {activeVocab.length} từ vựng →
                  </Link>
                </div>
              )}

              <PracticeArena key={activeLesson.id} vocabList={activeVocab} compact />

              <div className="flex items-center justify-between gap-4 rounded-xl border border-[#E5E0D8] bg-[#FAF9F6] p-4">
                <div>
                  <p className="text-sm font-semibold text-[#1C1917]">
                    Kho tài liệu PDF & Audio MP3
                  </p>
                  <p className="mt-0.5 text-xs text-[#57534E]">
                    {user
                      ? 'Bạn đã đăng nhập và có thể tải toàn bộ giáo trình.'
                      : 'Đăng nhập tài khoản học viên để mở khóa file PDF và MP3.'}
                  </p>
                </div>
                <Link
                  href={user ? '/tai-lieu' : '/dang-nhap'}
                  className="inline-flex min-h-[40px] items-center rounded-lg border border-[#E5E0D8] bg-white px-3.5 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#F3F1EC] whitespace-nowrap shrink-0"
                >
                  {user ? 'Mở kho tài liệu' : 'Đăng nhập'}
                </Link>
              </div>
            </aside>
          )}
        </div>
      )}
    </div>
  );
}
