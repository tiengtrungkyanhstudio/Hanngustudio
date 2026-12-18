'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, HelpCircle, PlayCircle, X } from 'lucide-react';
import { YouTubeEmbed } from '@/components/YouTubeEmbed';
import {
  DEFAULT_GUIDE_VIDEOS,
  loadGuideVideos,
  type GuideVideoRecord,
} from '@/lib/nddvData';
import { getYouTubeEmbedUrl } from '@/lib/types';

interface QuickGuideButtonProps {
  guideSlug: string;
  label?: string;
  className?: string;
}

export function QuickGuideButton({
  guideSlug,
  label = 'Hướng dẫn nhanh',
  className = '',
}: QuickGuideButtonProps) {
  const [open, setOpen] = useState(false);
  const [guide, setGuide] = useState<GuideVideoRecord | null>(
    () => DEFAULT_GUIDE_VIDEOS.find((v) => v.slug === guideSlug) ?? DEFAULT_GUIDE_VIDEOS[0]
  );

  useEffect(() => {
    if (!open) return;
    let active = true;
    void loadGuideVideos(false).then((res) => {
      if (!active) return;
      const found =
        res.videos.find((v) => v.slug === guideSlug) ??
        res.videos[0] ??
        DEFAULT_GUIDE_VIDEOS.find((v) => v.slug === guideSlug) ??
        null;
      setGuide(found);
    });
    return () => {
      active = false;
    };
  }, [guideSlug, open]);

  const hasYoutube = Boolean(guide && getYouTubeEmbedUrl(guide.video_url));

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title={label}
        aria-label={label}
        className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[#0F294A] transition-colors hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer ${className}`}
      >
        <HelpCircle className="h-4 w-4 text-[#D4AF37]" />
        <span className="hidden sm:inline">{label}</span>
      </button>

      {open && guide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Hướng dẫn: ${guide.title}`}
          onClick={() => setOpen(false)}
          className="no-print fixed inset-0 z-[10000] flex items-center justify-center bg-[#0F294A]/65 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#D4AF37]/60 bg-[#FAF8F5] p-5 text-[#0F294A] shadow-2xl dark:bg-[#14171F] dark:text-[#FAF8F5]"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
                  Hướng dẫn sử dụng nhanh
                  {guide.duration_label ? ` · ${guide.duration_label}` : ''}
                </p>
                <h2 className="font-display text-lg font-bold">{guide.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Đóng hướng dẫn"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {hasYoutube ? (
                <YouTubeEmbed url={guide.video_url} title={guide.title} />
              ) : (
                <div className="rounded-xl border border-dashed border-[#D4AF37]/65 bg-[var(--bg-surface)] p-5 text-center">
                  <PlayCircle className="mx-auto h-9 w-9 text-[#D4AF37]" />
                  <p className="mt-2 text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                    Video đang được cập nhật
                  </p>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    Bạn có thể làm theo 3 bước tóm tắt bên dưới để sử dụng ngay.
                  </p>
                </div>
              )}

              {guide.description && (
                <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                  {guide.description}
                </p>
              )}

              {guide.summary_steps.length > 0 && (
                <ol className="space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 text-xs">
                  {guide.summary_steps.slice(0, 3).map((step, i) => (
                    <li key={i} className="flex items-start gap-2.5 leading-relaxed">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#0F294A] text-[11px] font-bold text-[#D4AF37]">
                        {i + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <Link
                  href="/huong-dan"
                  onClick={() => setOpen(false)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-bold text-[#0F294A] hover:underline dark:text-[#D4AF37]"
                >
                  <span>Xem trọn bộ Video &amp; Tài liệu hướng dẫn</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="min-h-[38px] rounded-lg bg-[#0F294A] px-4 text-xs font-bold text-[#FAF8F5] cursor-pointer"
                >
                  Đã hiểu
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
