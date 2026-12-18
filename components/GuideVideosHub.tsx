'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Clock,
  PlayCircle,
} from 'lucide-react';
import { YouTubeEmbed } from '@/components/YouTubeEmbed';
import {
  DEFAULT_GUIDE_VIDEOS,
  loadGuideVideos,
  type GuideVideoRecord,
} from '@/lib/nddvData';
import { getYouTubeEmbedUrl } from '@/lib/types';

export function GuideVideosHub() {
  const [videos, setVideos] = useState<GuideVideoRecord[]>(DEFAULT_GUIDE_VIDEOS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void loadGuideVideos(false).then((res) => {
      if (!active) return;
      setVideos(res.videos);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 pb-28 sm:px-6 sm:py-8">
      <header className="rounded-2xl border border-[#D4AF37]/45 bg-[#0F294A] p-6 text-[#FAF8F5]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#D4AF37]">
              <BookOpen className="h-4 w-4" />
              <span>Trung tâm Hướng dẫn Hán Ngữ Studio</span>
            </span>
            <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
              Video &amp; Tài Liệu Hướng Dẫn Sử Dụng Web
            </h1>
            <p className="max-w-2xl text-xs leading-relaxed text-[#FAF8F5]/80 sm:text-sm">
              Các video ngắn gọn giúp người mới làm chủ toàn bộ công cụ trên web: học từ số 0, luyện
              chuẩn NDĐV (Nghe – Đọc – Dịch – Viết), chấm phát âm Bắc Kinh bằng AI, sổ từ vựng cá nhân
              và mở khóa gói trọn đời.
            </p>
          </div>
          <Link
            href="/luyen-tap-nddv"
            className="inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl bg-[#D4AF37] px-4 text-xs font-bold text-[#0F294A] transition-colors hover:bg-[#E5C158]"
          >
            <span>Vào luyện tập NDĐV</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </header>

      {loading && videos.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-muted)]">
          Đang tải danh sách video hướng dẫn...
        </div>
      ) : (
        <div className="space-y-5">
          {videos.map((video, idx) => {
            const hasYoutube = Boolean(getYouTubeEmbedUrl(video.video_url));
            return (
              <article
                key={video.id}
                id={video.slug}
                className="overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6"
              >
                <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-start">
                  <div>
                    {hasYoutube ? (
                      <YouTubeEmbed url={video.video_url} title={video.title} />
                    ) : (
                      <div className="flex aspect-video w-full flex-col items-center justify-center rounded-xl border border-dashed border-[#D4AF37]/65 bg-[#FAF8F5] px-6 text-center dark:bg-[#171A21]">
                        <PlayCircle className="h-10 w-10 text-[#D4AF37]" />
                        <p className="mt-2.5 text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                          Video đang được cập nhật
                        </p>
                        <p className="mt-1 max-w-xs text-xs text-[var(--text-muted)]">
                          Đọc 3 bước tóm tắt ngay bên cạnh để sử dụng nhanh tính năng này.
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="flex h-full flex-col justify-between space-y-4">
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                        <span className="rounded bg-[#0F294A] px-2 py-0.5 text-[#D4AF37]">
                          Bài {idx + 1}
                        </span>
                        {video.duration_label && (
                          <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                            <Clock className="h-3 w-3 text-[#D4AF37]" />
                            {video.duration_label}
                          </span>
                        )}
                      </div>

                      <h2 className="font-display text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                        {video.title}
                      </h2>

                      {video.description && (
                        <p className="text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
                          {video.description}
                        </p>
                      )}

                      {video.summary_steps.length > 0 && (
                        <ol className="space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 text-xs">
                          {video.summary_steps.slice(0, 3).map((step, i) => (
                            <li key={i} className="flex items-start gap-2.5 leading-relaxed">
                              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#0F294A] text-[11px] font-bold text-[#D4AF37]">
                                {i + 1}
                              </span>
                              <span>{step}</span>
                            </li>
                          ))}
                        </ol>
                      )}
                    </div>

                    {video.target_route && video.target_route.startsWith('/') && (
                      <div>
                        <Link
                          href={video.target_route}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-[#FAF8F5] px-3.5 text-xs font-bold text-[#0F294A] transition-colors hover:bg-[#D4AF37]/15 dark:bg-[#1E232E] dark:text-[#D4AF37]"
                        >
                          <span>Mở tính năng này ngay</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
