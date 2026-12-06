import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, FileAudio } from 'lucide-react';
import { createServerSupabaseClient } from '@/lib/supabase';
import { fetchServerSiteSettings } from '@/lib/siteSettings';
import {
  formatHskLabel,
  getSiteUrl,
  normalizeVocabList,
  type Lesson,
} from '@/lib/types';
import { MarkdownRenderer } from '@/components/MarkdownRenderer';
import { VocabTable } from '@/components/VocabTable';
import { PracticeArena } from '@/components/PracticeArena';
import { YouTubeEmbed } from '@/components/YouTubeEmbed';

export const dynamic = 'force-dynamic';

interface LessonPageProps {
  params: Promise<{ slug: string }>;
}

const BASE_LESSON_COLUMNS =
  'id, slug, title, hsk_level, summary, content_markdown, vocab_list, is_published';
const FULL_LESSON_COLUMNS = `${BASE_LESSON_COLUMNS}, youtube_url`;

function isMissingYoutubeColError(
  err: { code?: string | null; message?: string | null; details?: string | null } | null | undefined
): boolean {
  if (!err) return false;
  const text = `${err.message ?? ''} ${err.details ?? ''}`.toLowerCase();
  if (err.code === '42703' || err.code === 'PGRST204') {
    return !text || text.includes('youtube_url');
  }
  return text.includes('youtube_url');
}

async function getPublishedLessonBySlug(slug: string): Promise<Lesson | null> {
  const supabase = createServerSupabaseClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('lessons')
    .select(FULL_LESSON_COLUMNS)
    .eq('slug', slug)
    .eq('is_published', true)
    .maybeSingle();

  if (error && isMissingYoutubeColError(error)) {
    const fallbackRes = await supabase
      .from('lessons')
      .select(BASE_LESSON_COLUMNS)
      .eq('slug', slug)
      .eq('is_published', true)
      .maybeSingle();
    if (fallbackRes.error || !fallbackRes.data) return null;
    return fallbackRes.data as Lesson;
  }

  if (error || !data) return null;
  return data as Lesson;
}

export async function generateMetadata({ params }: LessonPageProps): Promise<Metadata> {
  const { slug } = await params;
  const [lesson, siteSettings] = await Promise.all([
    getPublishedLessonBySlug(slug),
    fetchServerSiteSettings(),
  ]);
  const siteUrl = getSiteUrl();
  const brandName = siteSettings.site_name || 'Hán Ngữ Studio';

  if (!lesson) {
    return {
      title: 'Không tìm thấy bài học',
      description: 'Bài học tiếng Trung bạn đang tìm kiếm hiện không khả dụng.',
    };
  }

  const hskLabel = formatHskLabel(lesson.hsk_level);
  const vocabCount = normalizeVocabList(lesson.vocab_list).length;
  const pageTitle = `${lesson.title} (${hskLabel})`;
  const description =
    lesson.summary?.trim() ||
    `Học bài giảng ${lesson.title} trình độ ${hskLabel} với ${vocabCount} từ vựng chữ Hán kèm Pinyin và giải nghĩa tiếng Việt.`;
  const canonicalUrl = `${siteUrl}/bai-hoc/${lesson.slug}`;

  return {
    title: pageTitle,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: 'article',
      locale: 'vi_VN',
      url: canonicalUrl,
      siteName: brandName,
      title: pageTitle,
      description,
    },
    twitter: {
      card: 'summary_large_image',
      title: pageTitle,
      description,
    },
  };
}

export default async function LessonDetailPage({ params }: LessonPageProps) {
  const { slug } = await params;
  const lesson = await getPublishedLessonBySlug(slug);

  if (!lesson) {
    notFound();
  }

  const vocabList = normalizeVocabList(lesson.vocab_list);
  const hskLabel = formatHskLabel(lesson.hsk_level);
  const siteUrl = getSiteUrl();
  const canonicalUrl = `${siteUrl}/bai-hoc/${lesson.slug}`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'LearningResource',
    name: lesson.title,
    description: lesson.summary || `Bài giảng tiếng Trung ${hskLabel}`,
    educationalLevel: hskLabel,
    inLanguage: ['vi', 'zh-CN'],
    url: canonicalUrl,
    isAccessibleForFree: true,
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Breadcrumb */}
      <nav aria-label="Đường dẫn bài học" className="mb-5 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 font-medium text-[var(--text-ink)] hover:text-[var(--accent-seal)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Danh sách bài học</span>
        </Link>
        <span aria-hidden="true">/</span>
        <span>{hskLabel}</span>
        <span aria-hidden="true">/</span>
        <span className="truncate font-medium text-[var(--text-ink)]">{lesson.title}</span>
      </nav>

      {/* Lesson Header */}
      <header className="mb-6 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
          <span className="font-semibold text-[var(--accent-seal)]">{hskLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">{vocabList.length} từ vựng</span>
          <span aria-hidden="true">·</span>
          <span>Bài giảng công khai</span>
        </div>

        <h1 className="font-display mt-2 text-balance text-2xl font-bold tracking-tight text-[var(--text-ink)] sm:text-4xl">
          {lesson.title}
        </h1>

        {lesson.summary && (
          <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-[var(--text-muted)]">
            {lesson.summary}
          </p>
        )}
      </header>

      {/* Responsive 1-Column Portrait / 2-Column Split View on Landscape & 7.6" Foldable */}
      <div className="split-view-grid">
        {/* Left Column: YouTube Video Player (if set) + Markdown Lecture Content */}
        <article className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
          {lesson.youtube_url && (
            <YouTubeEmbed
              url={lesson.youtube_url}
              title={lesson.title}
              className="mb-6"
            />
          )}
          <h2 className="font-display mb-4 border-b border-[var(--border-hairline)] pb-3 text-lg font-semibold text-[var(--text-ink)]">
            Nội dung bài giảng
          </h2>
          <MarkdownRenderer content={lesson.content_markdown} />
        </article>

        {/* Right Column: Sticky Vocabulary Table, Interactive Practice & Study Materials Link */}
        <aside className="split-view-sticky space-y-5">
          <VocabTable vocabList={vocabList} />
          <PracticeArena vocabList={vocabList} />

          <div className="flex flex-col gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-[var(--text-ink)]">
                Luyện nghe MP3 & Giáo trình PDF
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Đăng nhập tài khoản học viên để tải tài liệu bổ trợ từ kho lưu trữ.
              </p>
            </div>
            <Link
              href="/tai-lieu"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[var(--accent-seal)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-seal-hover)] whitespace-nowrap shrink-0"
            >
              <FileAudio className="h-4 w-4" />
              <span>Mở kho tài liệu</span>
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
