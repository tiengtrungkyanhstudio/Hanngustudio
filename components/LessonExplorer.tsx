'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import {
  ArrowRight,
  Award,
  BookMarked,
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
  icon: React.ComponentType<{ className?: string }>;
}

const CORE_TOOL_CARDS: readonly CoreToolCard[] = [
  {
    href: '/nhap-mon',
    trackKey: '/nhap-mon',
    title: 'Học Từ Số 0 (Miễn phí)',
    meta: 'Pinyin · 29 Bài tập sửa liền · 40 Câu',
    description:
      'Xóa mù 21 thanh mẫu, 36 vận mẫu, 4 thanh điệu và luyện phản xạ 40 câu giao tiếp thực tế.',
    icon: Sparkles,
  },
  {
    href: '/tra-cuu',
    trackKey: '/tra-cuu',
    title: 'Tra Cứu & 214 Bộ Thủ',
    meta: 'Tìm không dấu · Tách bộ thủ tức thì',
    description:
      'Gõ Pinyin không dấu, Chữ Hán hoặc nghĩa tiếng Việt để xem từ, ví dụ và phân tách bộ thủ.',
    icon: Search,
  },
  {
    href: '/ghi-nho-hsk1',
    trackKey: '/ghi-nho-hsk1',
    title: 'Ghi Nhớ Sâu HSK 1',
    meta: 'SRS 10 từ/phiên · 4 dạng bài tập',
    description:
      'Học chặng 10 từ, móc nhớ bộ thủ, sổ từ hay quên và bài tập phản xạ tức thì.',
    icon: Layers,
  },
  {
    href: '/luyen-tap',
    trackKey: '/luyen-tap',
    title: 'Luyện Tập, Flashcard & AR',
    meta: 'Đề HSK · Flashcard 3D · Viết AR · AI',
    description:
      'Làm đề thi thử, lật thẻ ghi nhớ, luyện viết chữ Hán qua camera AR và chấm phát âm AI.',
    icon: ClipboardCheck,
  },
  {
    href: '/tai-lieu',
    trackKey: '/tai-lieu',
    title: 'Cẩm Nang & Tài Liệu VIP',
    meta: '300 Từ · 25 Ngữ pháp · 75 Câu HSK 1',
    description:
      'Trọn bộ HSK 1 (3.0) kèm lộ trình nghề nghiệp cá nhân hóa, sổ tay lỗi sai và file PDF/MP3.',
    icon: Award,
  },
  {
    href: '/tai-lieu-cua-toi',
    trackKey: '/tai-lieu-cua-toi',
    title: 'Tài Liệu Ôn Từ Vựng Cá Nhân',
    meta: 'HSK 1 + Biến tấu HSK 1+ · In PDF',
    description:
      'Sổ từ vựng riêng theo bối cảnh nghề nghiệp, tạo mới bằng Gemini AI, chấm SRS và xuất A4.',
    icon: BookMarked,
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
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:px-6 sm:py-10">
      {/* Hero tối giản, nhiều khoảng thở */}
      <section className="grid grid-cols-1 items-stretch overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] lg:grid-cols-12">
        <div className="flex flex-col justify-between gap-6 p-6 sm:p-8 lg:col-span-7">
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
              Dành cho người chưa biết gì &amp; người mới học
            </p>
            <h1 className="font-display text-balance text-2xl font-bold tracking-tight text-[#0F294A] dark:text-[#FAF8F5] sm:text-4xl">
              Lộ Trình Tiếng Trung Thực Chiến Từ Số 0 → Vững HSK 1 (3.0)
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[var(--text-muted)] sm:text-[15px]">
              Xóa mù phát âm Pinyin chuẩn Bắc Kinh, làm 29 bài tập sửa liền, thuộc 40 câu giao tiếp
              thực tế và từng bước làm chủ trọn bộ 300 từ vựng HSK 1 (3.0).
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/nhap-mon"
                data-track-type="button"
                data-track-key="/nhap-mon"
                data-track-label="Bắt đầu từ số 0 — Miễn phí"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#D4AF37] px-5 py-2.5 text-sm font-bold text-[#0F294A] transition-colors hover:bg-[#E5C158]"
              >
                <Sparkles className="h-4 w-4 text-[#0F294A]" />
                <span>Bắt đầu từ số 0 — Miễn phí</span>
              </Link>
              <Link
                href="/tai-lieu"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-5 py-2.5 text-sm font-semibold text-[#0F294A] transition-colors hover:border-[#D4AF37] dark:text-[#FAF8F5]"
              >
                <FileAudio className="h-4 w-4 text-[#D4AF37]" />
                <span>Xem Lộ Trình VIP HSK 1</span>
                <ArrowRight className="h-4 w-4 text-[#D4AF37]" />
              </Link>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-4">
              <PlaybackSpeedControl compact />
              <a
                href="#danh-sach-bai-hoc"
                className="text-xs font-semibold text-[#0F294A] hover:underline dark:text-[#D4AF37]"
              >
                Xem bài học công khai bên dưới ↓
              </a>
            </div>
          </div>
        </div>

        <div className="p-4 sm:p-5 lg:col-span-5 lg:flex lg:items-stretch">
          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] sm:aspect-[16/9] lg:aspect-auto lg:min-h-[260px] lg:h-full">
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
                <span className="mt-2 text-xs text-[var(--text-muted)]">Từ số 0 → Vững HSK 1 (3.0)</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Lối vào học tập tinh gọn */}
      <section aria-label="Lộ trình học tập chính" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-xl">
            Lộ trình thực chiến từ con số 0
          </h2>
          <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[var(--text-muted)]">
            <Link href="/ar-luyen-viet" className="inline-flex items-center gap-1 hover:text-[#0F294A] dark:hover:text-[#D4AF37]">
              <Camera className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>Viết AR</span>
            </Link>
            <Link href="/luyen-phat-am" className="inline-flex items-center gap-1 hover:text-[#0F294A] dark:hover:text-[#D4AF37]">
              <Mic className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>AI Luyện nói</span>
            </Link>
            <Link href="/flashcard" className="inline-flex items-center gap-1 hover:text-[#0F294A] dark:hover:text-[#D4AF37]">
              <Layers className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>Flashcard</span>
            </Link>
            <Link href="/video-bai-giang" className="inline-flex items-center gap-1 hover:text-[#0F294A] dark:hover:text-[#D4AF37]">
              <Video className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>Video</span>
            </Link>
            <Link href="/cong-dong" className="inline-flex items-center gap-1 hover:text-[#0F294A] dark:hover:text-[#D4AF37]">
              <MessageSquare className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>Cộng đồng</span>
            </Link>
            <Link href="/luyen-tap-nddv" className="inline-flex items-center gap-1 font-bold text-[#0F294A] hover:underline dark:text-[#D4AF37]">
              <ClipboardCheck className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>Luyện NDĐV (HSK 1–3)</span>
            </Link>
            <Link href="/huong-dan" className="inline-flex items-center gap-1 hover:text-[#0F294A] dark:hover:text-[#D4AF37]">
              <BookOpen className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>Hướng dẫn</span>
            </Link>
          </div>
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
                className="group flex flex-col justify-between gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 transition-colors hover:border-[#D4AF37]"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0F294A] text-[#D4AF37]">
                      <Icon className="h-4 w-4" />
                    </span>
                    <ArrowRight className="h-4 w-4 text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[#D4AF37]" />
                  </div>
                  <p className="text-[11px] font-semibold text-[#B45309] dark:text-[#D4AF37]">
                    {card.meta}
                  </p>
                  <h3 className="font-display text-base font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                    {card.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                    {card.description}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Spotlight Trọn Bộ HSK 1 (3.0) phẳng, sạch */}
      <section
        aria-label="Lộ Trình HSK 1 Chuẩn 3.0 Trọn Bộ"
        className="rounded-xl border border-[#D4AF37]/45 bg-[#0F294A] p-6 text-[#FAF8F5]"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#D4AF37]">
              Học liệu số trọn bộ · Chuẩn HSK 3.0
            </p>
            <h2 className="font-display text-lg font-bold text-white sm:text-xl">
              Cẩm Nang E-book 300 Từ Vựng, 36 Bộ Thủ, 25 Ngữ Pháp &amp; Phòng Luyện 75 Câu
            </h2>
            <p className="text-xs leading-relaxed text-[#FAF8F5]/80 sm:text-sm">
              Học thử miễn phí 10 từ, 10 bộ thủ và 5 câu thực chiến — mở khóa trọn đời chỉ từ 149.000đ.
            </p>
          </div>

          <Link
            href="/tai-lieu"
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg bg-[#D4AF37] px-5 py-2.5 text-xs font-bold text-[#0F294A] transition-colors hover:bg-[#E5C158] whitespace-nowrap sm:text-sm"
          >
            <span>Khám phá &amp; Học thử miễn phí</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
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
