'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ExternalLink, Play, Video } from 'lucide-react';
import { YouTubeEmbed } from '@/components/YouTubeEmbed';
import { DEFAULT_YOUTUBE_LESSONS } from '@/lib/learningData';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import {
  normalizeYouTubeLessonRecord,
  sanitizeMediaUrl,
  type YouTubeLessonRecord,
} from '@/lib/types';

type VideoLevelFilter = 'all' | 0 | 1 | 2 | 3 | 4 | 'extra';

function formatVideoLevelLabel(level: number): string {
  if (level <= 0) return 'Nhập môn';
  return `HSK ${level}`;
}

export function VideoLessonsHub() {
  const [supabaseVideos, setSupabaseVideos] = useState<YouTubeLessonRecord[]>([]);
  const [levelFilter, setLevelFilter] = useState<VideoLevelFilter>('all');
  const [selectedVideoId, setSelectedVideoId] = useState<string>(
    DEFAULT_YOUTUBE_LESSONS[0]?.id ?? ''
  );

  useEffect(() => {
    let active = true;
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    const loadVideos = async () => {
      try {
        const { data, error } = await supabase
          .from('youtube_lessons')
          .select('id, title, youtube_url, hsk_level, description, created_at')
          .order('hsk_level', { ascending: true })
          .order('created_at', { ascending: false })
          .limit(200);

        if (!active || error || !Array.isArray(data)) return;

        const custom = data
          .map((row) => normalizeYouTubeLessonRecord(row as Record<string, unknown>))
          .filter((item): item is YouTubeLessonRecord => Boolean(item));
        setSupabaseVideos(custom);
      } catch {
        // Keep starter videos gracefully
      }
    };

    void loadVideos();
    return () => {
      active = false;
    };
  }, []);

  const allVideos = useMemo(() => {
    const merged: YouTubeLessonRecord[] = [...supabaseVideos];
    const seenUrls = new Set(supabaseVideos.map((v) => v.youtube_url));
    for (const def of DEFAULT_YOUTUBE_LESSONS) {
      if (!seenUrls.has(def.youtube_url)) {
        seenUrls.add(def.youtube_url);
        merged.push(def);
      }
    }
    return merged;
  }, [supabaseVideos]);

  const hasExtraLevels = useMemo(
    () => allVideos.some((v) => v.hsk_level >= 5),
    [allVideos]
  );

  const filteredVideos = useMemo(() => {
    return allVideos.filter((v) => {
      if (levelFilter === 'all') return true;
      if (levelFilter === 'extra') return v.hsk_level >= 5;
      return v.hsk_level === levelFilter;
    });
  }, [allVideos, levelFilter]);

  const activeVideo = useMemo(() => {
    if (filteredVideos.length === 0) return null;
    return (
      filteredVideos.find((v) => v.id === selectedVideoId) ?? filteredVideos[0]
    );
  }, [filteredVideos, selectedVideoId]);

  const safeExternalUrl = activeVideo ? sanitizeMediaUrl(activeVideo.youtube_url) : undefined;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-3 border-b border-[var(--border-hairline)] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link
            href="/"
            className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-[#0F294A] hover:text-[#B45309] dark:text-[#D4AF37]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Quay lại trang chủ</span>
          </Link>
          <h1 className="font-display mt-2 text-2xl font-bold text-[var(--text-ink)] sm:text-3xl">
            Video bài giảng YouTube
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Phát trực tiếp bài giảng theo khung hình 16:9 mượt mà trên iPhone, iPad và máy tính.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <Link
            href="/ar-luyen-viet"
            className="font-semibold text-[#0F294A] underline-offset-4 hover:underline dark:text-[#D4AF37]"
          >
            AR Luyện viết chữ Hán →
          </Link>
        </div>
      </div>

      {/* Filter Tabs */}
      <div
        role="group"
        aria-label="Lọc video bài giảng theo cấp độ"
        className="mb-6 flex flex-wrap items-center gap-1.5 rounded-xl border border-[#D4AF37]/45 bg-[var(--bg-subtle)] p-1.5"
      >
        {(
          [
            { key: 'all', label: `Tất cả (${allVideos.length})` },
            { key: 0, label: 'Nhập môn' },
            { key: 1, label: 'HSK 1' },
            { key: 2, label: 'HSK 2' },
            { key: 3, label: 'HSK 3' },
            { key: 4, label: 'HSK 4' },
            ...(hasExtraLevels ? [{ key: 'extra' as const, label: 'HSK 5+' }] : []),
          ] as const
        ).map((tab) => {
          const active = levelFilter === tab.key;
          return (
            <button
              key={String(tab.key)}
              type="button"
              onClick={() => setLevelFilter(tab.key)}
              className={`min-h-[40px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'border border-[#D4AF37] bg-[#0F294A] text-white'
                  : 'text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-ink)]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {filteredVideos.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center">
          <Video className="mx-auto h-8 w-8 text-[var(--text-muted)]" />
          <h2 className="font-display mt-3 text-lg font-bold text-[var(--text-ink)]">
            Chưa có video cho cấp độ này
          </h2>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Bạn có thể chọn mục &ldquo;Tất cả&rdquo; để xem các video bài giảng hiện có.
          </p>
          <button
            type="button"
            onClick={() => setLevelFilter('all')}
            className="mt-4 min-h-[44px] rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            Xem tất cả video
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Active Video Player (Left / Top) */}
          {activeVideo && (
            <section className="lg:col-span-7 space-y-4">
              <div className="rounded-2xl border-2 border-[#D4AF37]/65 bg-[var(--bg-surface)] p-3 sm:p-4 shadow-2xs">
                <YouTubeEmbed url={activeVideo.youtube_url} title={activeVideo.title} />

                <div className="mt-4 space-y-2 px-1 pb-1">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                    <span className="font-semibold text-[#0F294A] dark:text-[#D4AF37]">
                      {formatVideoLevelLabel(activeVideo.hsk_level)}
                    </span>
                    {safeExternalUrl && (
                      <a
                        href={safeExternalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[var(--text-muted)] hover:text-[#0F294A] dark:hover:text-[#D4AF37]"
                      >
                        <span>Mở trên YouTube</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>

                  <h2 className="font-display text-lg font-bold text-[var(--text-ink)] sm:text-xl">
                    {activeVideo.title}
                  </h2>

                  {activeVideo.description && (
                    <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                      {activeVideo.description}
                    </p>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* Playlist (Right / Bottom) */}
          <aside className="lg:col-span-5 space-y-3">
            <h3 className="font-display text-sm font-bold text-[var(--text-ink)]">
              Danh sách phát ({filteredVideos.length} bài giảng)
            </h3>

            <div className="space-y-2.5">
              {filteredVideos.map((video, idx) => {
                const isSelected = activeVideo?.id === video.id;
                return (
                  <button
                    key={video.id}
                    type="button"
                    onClick={() => setSelectedVideoId(video.id)}
                    className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#D4AF37] bg-[#0F294A] text-white shadow-xs'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-ink)] hover:border-[#D4AF37]/70'
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                        isSelected
                          ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0F294A]'
                          : 'border-[#D4AF37]/50 bg-[#0F294A]/10 text-[#0F294A] dark:bg-[#D4AF37]/15 dark:text-[#D4AF37]'
                      }`}
                    >
                      <Play className="h-4 w-4" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div
                        className={`flex flex-wrap items-center gap-2 text-[11px] font-semibold ${
                          isSelected ? 'text-[#D4AF37]' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        <span className="font-mono-tabular">#{idx + 1}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatVideoLevelLabel(video.hsk_level)}</span>
                      </div>
                      <p className="mt-1 font-display text-sm font-bold leading-snug">
                        {video.title}
                      </p>
                      {video.description && (
                        <p
                          className={`mt-1 line-clamp-2 text-xs ${
                            isSelected ? 'text-[#FAF8F5]/80' : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {video.description}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
