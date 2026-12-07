'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Copy,
  ExternalLink,
  Plus,
  RefreshCw,
  Trash2,
  Video,
} from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import { YouTubeEmbed } from '@/components/YouTubeEmbed';
import { YOUTUBE_LESSONS_SETUP_SQL } from '@/lib/learningSql';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import {
  HSK_LEVELS,
  extractYouTubeVideoId,
  formatHskOptionLabel,
  normalizeYouTubeLessonRecord,
  sanitizeMediaUrl,
  type YouTubeLessonRecord,
} from '@/lib/types';

function formatLevelLabel(lvl: number): string {
  return lvl <= 0 ? 'Nhập môn' : `HSK ${lvl}`;
}

export function AdminYoutubePanel() {
  const { user, profile } = useAuth();
  const isAdmin = Boolean(
    user && isOfficialAdminEmail(user.email) && profile?.role === 'admin'
  );

  const [videos, setVideos] = useState<YouTubeLessonRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [missingTable, setMissingTable] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  const [title, setTitle] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [hskLevel, setHskLevel] = useState<number>(1);
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const loadVideos = useCallback(async () => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('youtube_lessons')
        .select('id, title, youtube_url, hsk_level, description, created_at')
        .order('hsk_level', { ascending: true })
        .order('created_at', { ascending: false })
        .limit(200);

      if (error) {
        const msg = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase();
        if (
          error.code === '42P01' ||
          error.code === 'PGRST205' ||
          msg.includes('youtube_lessons')
        ) {
          setMissingTable(true);
        } else {
          setNotice({ type: 'error', text: error.message });
        }
        return;
      }

      setMissingTable(false);
      const parsed = (data ?? [])
        .map((row) => normalizeYouTubeLessonRecord(row as Record<string, unknown>))
        .filter((item): item is YouTubeLessonRecord => Boolean(item));
      setVideos(parsed);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadVideos();
  }, [loadVideos]);

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(YOUTUBE_LESSONS_SETUP_SQL);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const handleAddVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    if (!isAdmin) return;

    const cleanTitle = title.trim();
    const cleanUrl = youtubeUrl.trim();
    if (!cleanTitle) {
      setNotice({ type: 'error', text: 'Vui lòng nhập tiêu đề video bài giảng.' });
      return;
    }
    if (!extractYouTubeVideoId(cleanUrl)) {
      setNotice({
        type: 'error',
        text: 'Link YouTube không hợp lệ (hỗ trợ watch?v=..., youtu.be/..., shorts/...).',
      });
      return;
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setSaving(true);
    try {
      const { data, error } = await supabase
        .from('youtube_lessons')
        .insert({
          title: cleanTitle,
          youtube_url: cleanUrl,
          hsk_level: hskLevel,
          description: description.trim(),
        })
        .select('id, title, youtube_url, hsk_level, description, created_at')
        .single();

      if (error) {
        const msg = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase();
        if (
          error.code === '42P01' ||
          error.code === 'PGRST205' ||
          msg.includes('youtube_lessons')
        ) {
          setMissingTable(true);
        }
        setNotice({ type: 'error', text: error.message });
        return;
      }

      const normalized = normalizeYouTubeLessonRecord(data as Record<string, unknown>);
      if (normalized) {
        setVideos((prev) => [normalized, ...prev]);
      }
      setTitle('');
      setYoutubeUrl('');
      setDescription('');
      setNotice({
        type: 'success',
        text: 'Đã thêm video bài giảng YouTube mới và hiển thị tại trang /video-bai-giang.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteVideo = async (id: string) => {
    if (!isAdmin) return;
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setDeletingId(id);
    setNotice(null);
    try {
      const { error } = await supabase.from('youtube_lessons').delete().eq('id', id);
      if (error) {
        setNotice({ type: 'error', text: error.message });
        return;
      }
      setVideos((prev) => prev.filter((item) => item.id !== id));
      setConfirmDeleteId(null);
      setNotice({ type: 'success', text: 'Đã xóa video bài giảng khỏi cơ sở dữ liệu.' });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {missingTable && (
        <div className="rounded-2xl border border-[#D4AF37]/70 bg-[#FFFBEB] p-5 text-xs text-[#92400E] dark:bg-[#B45309]/15 dark:text-[#FCD34D]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-bold">
              Bảng <code className="font-mono">youtube_lessons</code> chưa tồn tại trên Supabase
            </p>
            <button
              type="button"
              onClick={handleCopySql}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-[#0F294A] px-3 py-1 text-xs font-semibold text-white cursor-pointer"
            >
              {copiedSql ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedSql ? 'Đã chép SQL' : 'Chép SQL tạo bảng'}</span>
            </button>
          </div>
          <p className="mt-1 opacity-90">
            Chạy đoạn SQL dưới đây trong Supabase SQL Editor rồi bấm Làm mới để quản lý video trên
            database (trang /video-bai-giang vẫn đang hiển thị 3 video mẫu mặc định).
          </p>
          <pre className="mt-3 max-h-44 overflow-auto rounded-lg bg-[#0F294A] p-3 font-mono text-[11px] text-[#FAF8F5]">
            {YOUTUBE_LESSONS_SETUP_SQL}
          </pre>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className={`rounded-xl border p-3.5 text-xs font-medium ${
            notice.type === 'success'
              ? 'border-[#0F766E]/40 bg-[#F0FDFA] text-[#0F766E] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]'
              : 'border-[#B45309]/45 bg-[#FFFBEB] text-[#92400E] dark:bg-[#B45309]/20 dark:text-[#FCD34D]'
          }`}
        >
          {notice.text}
        </div>
      )}

      <div className="split-view-grid">
        {/* Left: Add New Video Form */}
        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-[var(--text-ink)]">
                Thêm Video YouTube mới
              </h2>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Video lưu vào bảng <code className="font-mono">youtube_lessons</code> và tự động
                hiển thị tại{' '}
                <Link href="/video-bai-giang" className="font-semibold text-[#0F294A] underline dark:text-[#D4AF37]">
                  /video-bai-giang
                </Link>
                .
              </p>
            </div>
          </div>

          <form onSubmit={handleAddVideo} className="mt-5 space-y-4">
            <div>
              <label htmlFor="yt-title" className="block text-xs font-semibold text-[var(--text-ink)]">
                Tiêu đề bài giảng
              </label>
              <input
                id="yt-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="VD: HSK 1 Bài 3 - Cách hỏi quốc tịch và nghề nghiệp"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-base text-[var(--text-ink)]"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label htmlFor="yt-url" className="block text-xs font-semibold text-[var(--text-ink)]">
                  Đường dẫn YouTube
                </label>
                <input
                  id="yt-url"
                  type="url"
                  required
                  value={youtubeUrl}
                  onChange={(e) => setYoutubeUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=... hoặc https://youtu.be/..."
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-base text-[var(--text-ink)]"
                />
              </div>

              <div>
                <label htmlFor="yt-level" className="block text-xs font-semibold text-[var(--text-ink)]">
                  Cấp độ
                </label>
                <select
                  id="yt-level"
                  value={hskLevel}
                  onChange={(e) => setHskLevel(Number(e.target.value))}
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-base text-[var(--text-ink)]"
                >
                  <option value={0}>Nhập môn</option>
                  {HSK_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {formatHskOptionLabel(lvl)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {youtubeUrl.trim() && (
              <div>
                {extractYouTubeVideoId(youtubeUrl) ? (
                  <YouTubeEmbed url={youtubeUrl} title={title || 'Xem trước video'} />
                ) : (
                  <p className="text-xs font-medium text-[#B45309] dark:text-[#FCD34D]">
                    Chưa nhận diện được Video ID hợp lệ (hỗ trợ watch?v=, youtu.be/, shorts/).
                  </p>
                )}
              </div>
            )}

            <div>
              <label htmlFor="yt-desc" className="block text-xs font-semibold text-[var(--text-ink)]">
                Mô tả ngắn nội dung
              </label>
              <textarea
                id="yt-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Tóm tắt kiến thức trọng tâm trong video..."
                className="mt-1.5 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-base text-[var(--text-ink)]"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0A1D36] disabled:opacity-50 cursor-pointer"
            >
              <Plus className="h-4 w-4 text-[#D4AF37]" />
              <span>{saving ? 'Đang lưu video...' : 'Thêm Video YouTube'}</span>
            </button>
          </form>
        </section>

        {/* Right: Existing Supabase Video Records */}
        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-[var(--text-ink)]">
                Video trên Supabase ({videos.length})
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Tự động gộp cùng 3 video nhập môn có sẵn trên website
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadVideos()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Làm mới</span>
            </button>
          </div>

          <div className="mt-4 divide-y divide-[var(--border-hairline)]">
            {videos.length === 0 ? (
              <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                <Video className="mx-auto mb-2 h-6 w-6 opacity-60" />
                Chưa có video tùy chỉnh nào trong bảng <code className="font-mono">youtube_lessons</code>.
              </div>
            ) : (
              videos.map((item) => {
                const safeExt = sanitizeMediaUrl(item.youtube_url);
                const confirming = confirmDeleteId === item.id;
                return (
                  <div key={item.id} className="flex items-start justify-between gap-3 py-3.5">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
                        {formatLevelLabel(item.hsk_level)}
                      </p>
                      <p className="mt-0.5 font-display text-sm font-bold text-[var(--text-ink)]">
                        {item.title}
                      </p>
                      {item.description && (
                        <p className="mt-0.5 line-clamp-2 text-xs text-[var(--text-muted)]">
                          {item.description}
                        </p>
                      )}
                      {safeExt && (
                        <a
                          href={safeExt}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[#0F294A] hover:underline dark:text-[#D4AF37]"
                        >
                          <ExternalLink className="h-3 w-3" />
                          <span>{item.youtube_url}</span>
                        </a>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {confirming ? (
                        <>
                          <button
                            type="button"
                            disabled={deletingId === item.id}
                            onClick={() => void handleDeleteVideo(item.id)}
                            className="min-h-[34px] rounded-lg bg-[#B45309] px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                          >
                            Xác nhận xóa
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[34px] rounded-lg border border-[var(--border-hairline)] px-2.5 py-1 text-xs font-medium text-[var(--text-muted)] cursor-pointer"
                          >
                            Hủy
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          aria-label={`Xóa video ${item.title}`}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[var(--border-hairline)] px-2.5 py-1 text-xs font-semibold text-[#B45309] hover:bg-[#FFFBEB] dark:text-[#FCD34D] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Xóa</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
