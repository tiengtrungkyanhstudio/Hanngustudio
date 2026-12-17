'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import {
  ArrowRight,
  Award,
  BookOpen,
  Camera,
  ClipboardCheck,
  FileAudio,
  Layers,
  MessageSquare,
  Mic,
  Search,
  Sparkles,
  Video,
} from 'lucide-react';
import {
  DEFAULT_HERO_IMAGES,
  HSK_LEVELS,
  extractYouTubeVideoId,
  formatHskLabel,
  normalizeHskLevel,
  normalizeVocabList,
  resolveActiveHeroImages,
  type Lesson,
} from '@/lib/types';
import { MarkdownRenderer } from '@/components/MarkdownRenderer';
import { VocabTable } from '@/components/VocabTable';
import { PlaybackSpeedControl } from '@/components/PlaybackSpeedControl';
import { useAuth } from '@/components/AuthProvider';
import { useSiteSettings } from '@/components/SiteSettingsProvider';

const PracticeArena = dynamic(
  () => import('@/components/PracticeArena').then((mod) => mod.PracticeArena),
  { ssr: false }
);

const YouTubeEmbed = dynamic(
  () => import('@/components/YouTubeEmbed').then((mod) => mod.YouTubeEmbed),
  { ssr: false }
);

const LAST_HERO_IMAGE_STORAGE_KEY = 'hanngu_last_hero_image_v1';

interface CoreToolCard {
  href: string;
  trackKey: string;
  title: string;
  meta: string;
  description: string;
  ctaLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const CORE_TOOL_CARDS: readonly CoreToolCard[] = [
  {
    href: '/ar-luyen-viet',
    trackKey: '/ar-luyen-viet',
    title: 'AR Luyện Viết Chữ Hán',
    meta: 'Camera AR · Ô ly & Bảng giấy',
    description:
      'Chiếu mẫu chữ Hán và thứ tự nét chuẩn trực tiếp xuống mặt giấy hoặc đồ nét ngay trên màn hình.',
    ctaLabel: 'Mở AR Luyện Viết',
    icon: Camera,
  },
  {
    href: '/luyen-phat-am',
    trackKey: '/luyen-phat-am',
    title: 'AI Luyện Nói & Giao Tiếp Thực Tế',
    meta: 'Sửa ngữ pháp · Chấm thanh điệu · 5 chủ đề',
    description:
      'Chuẩn hóa ngữ pháp HSK, chấm điểm phát âm từng chữ và luyện hội thoại thực tế (Sân bay, Nhà hàng, Mua sắm, Công sở, Du lịch).',
    ctaLabel: 'Mở Phòng Luyện Nói',
    icon: Mic,
  },
  {
    href: '/flashcard',
    trackKey: '/flashcard',
    title: 'Flashcard Từ Vựng',
    meta: 'Thẻ lật 3D · 4 tốc độ đọc',
    description:
      'Luyện ghi nhớ từ vựng HSK kèm Pinyin, âm Hán Việt, câu ví dụ và đánh dấu từ đã thuộc.',
    ctaLabel: 'Học Flashcard',
    icon: Layers,
  },
  {
    href: '/luyen-tap',
    trackKey: '/luyen-tap',
    title: 'Luyện Tập & Thi Thử HSK',
    meta: 'Đề HSK 1–4 · Thang 300 điểm',
    description:
      'Làm bài tập tương tác chấm điểm tức thì hoặc thi thử tính giờ có giải thích chi tiết từng câu.',
    ctaLabel: 'Vào Phòng Thi',
    icon: ClipboardCheck,
  },
  {
    href: '/video-bai-giang',
    trackKey: '/video-bai-giang',
    title: 'Video Bài Giảng',
    meta: 'Nhập môn – HSK 4 · Chọn lọc',
    description:
      'Xem trực tiếp bài giảng thanh điệu, quy tắc viết nét và tình huống giao tiếp HSK phân cấp.',
    ctaLabel: 'Xem Video',
    icon: Video,
  },
  {
    href: '/cong-dong',
    trackKey: '/cong-dong',
    title: 'Cộng Đồng & Đánh Giá',
    meta: 'Hỏi đáp · Chia sẻ tài liệu',
    description:
      'Trao đổi kinh nghiệm ôn thi HSK cùng học viên và xem đánh giá thực tế từ cộng đồng.',
    ctaLabel: 'Tham gia Cộng đồng',
    icon: MessageSquare,
  },
] as const;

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
  const { settings } = useSiteSettings();
  const [selectedHsk, setSelectedHsk] = useState<number | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeLessonId, setActiveLessonId] = useState<string | null>(
    initialLessons[0]?.id ?? null
  );

  const heroPool = useMemo(
    () => resolveActiveHeroImages(settings.hero_images),
    [settings.hero_images]
  );

  const [activeBannerSrc, setActiveBannerSrc] = useState<string>(
    () => heroPool[0] ?? DEFAULT_HERO_IMAGES[0]
  );
  const activeBannerRef = useRef<string>(activeBannerSrc);
  const [bannerReady, setBannerReady] = useState(true);
  const [failedBannerUrl, setFailedBannerUrl] = useState<string | null>(null);

  useEffect(() => {
    if (heroPool.length === 0) return;
    let lastUrl: string | null = null;
    try {
      lastUrl = window.sessionStorage.getItem(LAST_HERO_IMAGE_STORAGE_KEY);
    } catch {
      lastUrl = null;
    }

    const candidates =
      heroPool.length > 1 && lastUrl
        ? heroPool.filter((url) => url !== lastUrl)
        : heroPool;
    const poolToPick = candidates.length > 0 ? candidates : heroPool;
    const picked =
      poolToPick[Math.floor(Math.random() * poolToPick.length)] ?? heroPool[0];

    try {
      window.sessionStorage.setItem(LAST_HERO_IMAGE_STORAGE_KEY, picked);
    } catch {
      // Ignore storage errors in restricted contexts
    }

    setFailedBannerUrl(null);
    if (picked === activeBannerRef.current) {
      setBannerReady(true);
      return;
    }

    activeBannerRef.current = picked;
    setBannerReady(false);
    setActiveBannerSrc(picked);
    const raf = window.requestAnimationFrame(() => {
      setBannerReady(true);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [heroPool]);

  const showBannerImg = Boolean(activeBannerSrc && failedBannerUrl !== activeBannerSrc);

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
      {/* Streamlined Hero Card with Gold-bordered cover & embedded Beijing Voice Controls */}
      <section className="mb-8 grid grid-cols-1 items-stretch overflow-hidden rounded-2xl border border-[#D4AF37]/55 bg-[var(--bg-surface)] shadow-2xs lg:grid-cols-12">
        <div className="flex flex-col justify-between gap-5 p-5 sm:p-7 lg:col-span-7">
          <div>
            <p className="text-xs font-semibold tracking-wide text-[#B45309] dark:text-[#D4AF37]">
              Chương trình Hán ngữ tiêu chuẩn HSK 3.0 (Cấp 1 – Cấp 9)
            </p>
            <h1 className="font-display mt-2 text-balance text-2xl font-bold tracking-tight text-[var(--text-ink)] sm:text-4xl">
              {settings.hero_slogan}
            </h1>
            <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-[var(--text-muted)] sm:text-[15px]">
              Khám phá giáo trình phân cấp theo 9 cấp độ chuẩn HSK 3.0, luyện đọc chữ Hán kèm
              Pinyin và truy cập kho tài liệu PDF, MP3 dành riêng cho học viên.
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/nhap-mon"
                data-track-type="button"
                data-track-key="/nhap-mon"
                data-track-label="Nhập môn từ con số 0"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#D4AF37] px-5 py-2.5 text-sm font-bold text-[#0F294A] shadow-xs transition-colors hover:bg-[#E5C158]"
              >
                <Sparkles className="h-4 w-4 text-[#0F294A]" />
                <span>Nhập môn từ con số 0 (Xóa mù Pinyin)</span>
              </Link>
              <a
                href="#danh-sach-bai-hoc"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4AF37]/60 bg-[#0F294A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0A1D36]"
              >
                <span>Xem bài học công khai</span>
                <ArrowRight className="h-4 w-4 text-[#D4AF37]" />
              </a>
              <Link
                href="/tai-lieu"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4AF37]/50 bg-[var(--bg-canvas)] px-5 py-2.5 text-sm font-semibold text-[var(--text-ink)] transition-colors hover:bg-[var(--bg-subtle)]"
              >
                <FileAudio className="h-4 w-4 text-[#B45309] dark:text-[#D4AF37]" />
                <span>Kho tài liệu học viên</span>
              </Link>
              <Link
                href="/luyen-phat-am#giao-tiep-thuc-te"
                data-track-type="button"
                data-track-key="/luyen-phat-am#giao-tiep-thuc-te"
                data-track-label="Giao tiếp thực tế (5 chủ đề)"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4AF37]/70 bg-[#FAF8F5] px-4 py-2.5 text-sm font-semibold text-[#0F294A] transition-colors hover:bg-[var(--bg-subtle)] dark:bg-[#20242D] dark:text-[#FAF8F5]"
              >
                <Mic className="h-4 w-4 text-[#D4AF37]" />
                <span>Giao tiếp thực tế (5 chủ đề)</span>
              </Link>
            </div>

            <div className="space-y-1.5 border-t border-[var(--border-hairline)] pt-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Giọng đọc Bắc Kinh toàn trang
              </p>
              <PlaybackSpeedControl compact />
            </div>
          </div>
        </div>

        <div className="p-3 sm:p-4 lg:col-span-5 lg:flex lg:items-stretch">
          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border-2 border-[#D4AF37]/75 bg-[var(--bg-subtle)] sm:aspect-[16/9] lg:aspect-auto lg:min-h-[260px] lg:h-full">
            {showBannerImg ? (
              <img
                src={activeBannerSrc}
                alt={`Ảnh bìa ${settings.site_name}`}
                decoding="async"
                referrerPolicy="no-referrer"
                onLoad={() => setBannerReady(true)}
                onError={() => setFailedBannerUrl(activeBannerSrc)}
                className={`h-full w-full object-cover transition-opacity duration-500 ${
                  bannerReady ? 'opacity-100' : 'opacity-0'
                }`}
              />
            ) : (
              <div className="flex h-full min-h-[210px] flex-col items-center justify-center p-6 text-center">
                <span className="font-hanzi text-5xl font-semibold text-[var(--text-ink)]">汉语</span>
                <span className="mt-2 text-xs text-[var(--text-muted)]">Lộ trình HSK 3.0 (Cấp 1 – 9)</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Unified 6-Card Core Learning Tools Grid */}
      <section aria-label="Công cụ học tập cốt lõi" className="mb-8 space-y-3">
        <div>
          <h2 className="font-display text-lg font-bold text-[var(--text-ink)] sm:text-xl">
            Công cụ học tập &amp; luyện thi HSK
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Chọn nhanh công cụ luyện viết AR, luyện nói AI, Flashcard, thi thử HSK, Video và Cộng đồng
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CORE_TOOL_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.href}
                href={card.href}
                data-track-type="button"
                data-track-key={card.trackKey}
                data-track-label={card.title}
                className="group flex flex-col justify-between gap-4 rounded-2xl border border-[#D4AF37]/65 bg-[var(--bg-surface)] p-5 shadow-2xs transition-colors hover:border-[#D4AF37] hover:bg-[var(--bg-subtle)]/40"
              >
                <div className="flex items-start gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37] bg-[#0F294A] text-white shadow-xs">
                    <Icon className="h-5 w-5 text-[#D4AF37]" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-[#B45309] dark:text-[#D4AF37]">
                      {card.meta}
                    </p>
                    <h3 className="font-display mt-0.5 text-base font-bold text-[var(--text-ink)] sm:text-lg">
                      {card.title}
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-[var(--text-muted)]">
                      {card.description}
                    </p>
                  </div>
                </div>

                <div className="flex justify-end">
                  <span className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4AF37]/80 bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white transition-colors group-hover:bg-[#0A1D36] whitespace-nowrap">
                    <span>{card.ctaLabel}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#D4AF37]" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Refined HSK 1 (3.0) Interactive E-book & Practice Room Spotlight Banner */}
      <section
        aria-label="Lộ Trình HSK 1 Chuẩn 3.0 Trọn Bộ"
        className="mb-8 overflow-hidden rounded-2xl border-2 border-[#D4AF37]/80 bg-[#0F294A] p-5 text-[#FAF8F5] shadow-sm sm:p-6"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3.5 sm:items-center">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37] bg-white/10 text-[#D4AF37]">
              <Award className="h-6 w-6" />
            </span>
            <div className="space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
                Học liệu số mới · Chuẩn khung HSK 3.0
              </p>
              <h2 className="font-display text-lg font-bold leading-snug text-white sm:text-xl">
                Lộ Trình HSK 1 (Chuẩn 3.0) Trọn Bộ — Cẩm Nang E-book Biết Nói &amp; Phòng Luyện Thi Thực Chiến
              </h2>
              <p className="text-xs leading-relaxed text-[#FAF8F5]/85 sm:text-sm">
                300 từ vựng theo 8 chủ đề &amp; 25 cấu trúc ngữ pháp kèm giọng Bắc Kinh 0.75x/1.0x, chế độ tự kiểm tra trí nhớ và 4 chuyên đề thi thử chấm điểm tức thì.
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <Link
              href="/tai-lieu"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#D4AF37] px-5 py-2.5 text-xs font-bold text-[#0F294A] transition-colors hover:bg-[#E5C158] whitespace-nowrap sm:text-sm"
            >
              <span>Khám phá &amp; Học thử miễn phí</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Supabase configuration notice if env vars are missing */}
      {!supabaseConfigured && (
        <div
          role="status"
          className="mb-8 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-5 text-sm text-[var(--text-ink)]"
        >
          <p className="font-semibold">Chưa cấu hình kết nối Supabase</p>
          <p className="mt-1 text-[var(--text-muted)]">
            Hãy thiết lập hai biến môi trường{' '}
            <code className="font-mono text-xs text-[var(--accent-seal)]">NEXT_PUBLIC_SUPABASE_URL</code> và{' '}
            <code className="font-mono text-xs text-[var(--accent-seal)]">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{' '}
            để tải danh sách bài học từ bảng <code className="font-mono text-xs">lessons</code>,
            tài khoản <code className="font-mono text-xs">profiles</code> và kho tài liệu{' '}
            <code className="font-mono text-xs">documents</code>.
          </p>
        </div>
      )}

      {loadError && (
        <div
          role="alert"
          className="mb-8 rounded-xl border border-[#B45309]/35 bg-[#FFFBEB] p-5 text-sm text-[#9A3412] dark:border-[#D4AF37]/45 dark:bg-[#78350F]/25 dark:text-[#FCD34D]"
        >
          <p className="font-semibold">Không thể tải dữ liệu bài học</p>
          <p className="mt-1 opacity-90">{loadError}</p>
        </div>
      )}

      {/* Filter & Search Toolbar */}
      <section id="danh-sach-bai-hoc" className="mb-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold text-[var(--text-ink)]">
              Bài học đã xuất bản
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Hiển thị {filteredLessons.length} trên tổng số {initialLessons.length} bài học công khai · Cấp 7–9 thuộc nhóm Cao cấp
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm bài học, chữ Hán, Pinyin..."
              aria-label="Tìm kiếm bài học"
              className="min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] pl-9 pr-3 text-base text-[var(--text-ink)] placeholder:text-[var(--text-muted)]/70"
            />
          </div>
        </div>

        {/* HSK 3.0 Level Segmented Filter (Cấp 1 – 9) */}
        <div
          role="group"
          aria-label="Lọc theo cấp độ HSK 3.0 từ Cấp 1 đến Cấp 9"
          className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1.5"
        >
          <button
            type="button"
            onClick={() => setSelectedHsk('all')}
            className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
                    className="mx-1 hidden h-5 w-px bg-[var(--border-hairline)] sm:inline-block"
                  />
                )}
                {lvl === 7 && (
                  <span className="px-1.5 text-[11px] font-medium text-[var(--text-muted)] whitespace-nowrap shrink-0">
                    Cao cấp:
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedHsk(lvl)}
                  title={lvl >= 7 ? `HSK ${lvl} (Cao cấp)` : `HSK ${lvl}`}
                  className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-seal)] text-white shadow-xs'
                      : 'text-[var(--text-muted)] hover:bg-[var(--bg-surface)]/70 hover:text-[var(--text-ink)]'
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
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center">
          <BookOpen className="mx-auto h-8 w-8 text-[var(--text-muted)]" />
          <h3 className="font-display mt-3 text-lg font-semibold text-[var(--text-ink)]">
            Chưa tìm thấy bài học phù hợp
          </h3>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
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
              className="mt-4 min-h-[44px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] cursor-pointer"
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
                  className={`group rounded-xl border bg-[var(--bg-surface)] p-5 transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[var(--accent-seal)] ring-1 ring-[var(--accent-gold)]/55'
                      : 'border-[var(--border-hairline)] hover:border-[var(--accent-gold)]/60'
                  }`}
                >
                  {/* Unboxed inline metadata */}
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                    <span className="font-semibold text-[var(--accent-seal)]">
                      {formatHskLabel(lesson.hsk_level)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{vocabCount} từ vựng</span>
                    {extractYouTubeVideoId(lesson.youtube_url) ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-medium text-[var(--text-ink)]">
                          <Video className="h-3 w-3 text-[var(--accent-seal)]" />
                          <span>Video</span>
                        </span>
                      </>
                    ) : (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Công khai</span>
                      </>
                    )}
                  </div>

                  <h3 className="font-display mt-2 text-lg font-semibold leading-snug text-[var(--text-ink)]">
                    <Link
                      href={`/bai-hoc/${lesson.slug}`}
                      data-track-type="lesson"
                      data-track-key={`/bai-hoc/${lesson.slug}`}
                      data-track-label={`Bài học: ${lesson.title}`}
                      className="hover:text-[var(--accent-seal)] transition-colors"
                    >
                      {lesson.title}
                    </Link>
                  </h3>

                  {lesson.summary && (
                    <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-[var(--text-muted)]">
                      {lesson.summary}
                    </p>
                  )}

                  <div className="mt-4 flex items-center justify-between border-t border-[var(--border-hairline)] pt-3">
                    <Link
                      href={`/bai-hoc/${lesson.slug}`}
                      data-track-type="lesson"
                      data-track-key={`/bai-hoc/${lesson.slug}`}
                      data-track-label={`Bài học: ${lesson.title}`}
                      className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-[var(--accent-seal)] hover:text-[var(--accent-seal-hover)]"
                    >
                      <span>Mở bài học đầy đủ</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <span className="hidden text-xs text-[var(--text-muted)] sm:inline">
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
              className="split-view-sticky hidden space-y-5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 min-[600px]:block"
            >
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                    <span className="font-semibold text-[var(--accent-seal)]">
                      {formatHskLabel(activeLesson.hsk_level)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{activeVocab.length} từ vựng</span>
                  </div>
                  <h2 className="font-display mt-1.5 text-2xl font-bold text-[var(--text-ink)]">
                    {activeLesson.title}
                  </h2>
                  {activeLesson.summary && (
                    <p className="mt-1.5 text-sm text-[var(--text-muted)]">{activeLesson.summary}</p>
                  )}
                </div>

                <Link
                  href={`/bai-hoc/${activeLesson.slug}`}
                  data-track-type="lesson"
                  data-track-key={`/bai-hoc/${activeLesson.slug}`}
                  data-track-label={`Bài học: ${activeLesson.title}`}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[var(--accent-seal)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-seal-hover)] whitespace-nowrap shrink-0"
                >
                  <span>Đọc toàn bài</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {activeLesson.youtube_url && (
                <YouTubeEmbed url={activeLesson.youtube_url} title={activeLesson.title} />
              )}

              <div>
                <h3 className="mb-2 text-xs font-semibold tracking-wide text-[var(--text-muted)]">
                  Nội dung tóm tắt
                </h3>
                <div className="max-h-60 overflow-y-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                  <MarkdownRenderer content={activeLesson.content_markdown} />
                </div>
              </div>

              <VocabTable vocabList={activeVocab.slice(0, 8)} compact />

              {activeVocab.length > 8 && (
                <div className="text-right">
                  <Link
                    href={`/bai-hoc/${activeLesson.slug}`}
                    className="text-xs font-semibold text-[var(--accent-seal)] hover:underline"
                  >
                    Xem toàn bộ {activeVocab.length} từ vựng →
                  </Link>
                </div>
              )}

              <PracticeArena key={activeLesson.id} vocabList={activeVocab} compact />

              <div className="flex items-center justify-between gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                <div>
                  <p className="text-sm font-semibold text-[var(--text-ink)]">
                    Kho tài liệu PDF & Audio MP3
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    {user
                      ? 'Bạn đã đăng nhập và có thể tải toàn bộ giáo trình.'
                      : 'Đăng nhập tài khoản học viên để mở khóa file PDF và MP3.'}
                  </p>
                </div>
                <Link
                  href={user ? '/tai-lieu' : '/dang-nhap'}
                  className="inline-flex min-h-[40px] items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] whitespace-nowrap shrink-0"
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
