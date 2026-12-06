'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Copy,
  ExternalLink,
  Heart,
  MessageSquare,
  PenSquare,
  Settings,
  ShieldCheck,
  Trash2,
  Users,
  Youtube,
} from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import { CHAT_DISPLAY_NAME_KEY } from '@/components/RealtimeChatWidget';
import { useSiteSettings } from '@/components/SiteSettingsProvider';
import { formatPublicDisplayName, validateContentSecurity } from '@/lib/contentFilter';
import { getBrowserSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import {
  COMMUNITY_TOPICS,
  normalizeCommunityPost,
  sanitizeMediaUrl,
  type CommunityPost,
  type CommunityTopic,
} from '@/lib/types';

const LIKED_POSTS_STORAGE_KEY = 'hanngu_liked_posts_v1';

const COMMUNITY_POSTS_SQL = `CREATE TABLE IF NOT EXISTS public.community_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  author_name text NOT NULL,
  topic text NOT NULL DEFAULT 'Thảo luận',
  title text NOT NULL DEFAULT '',
  content text NOT NULL,
  likes_count integer NOT NULL DEFAULT 0,
  is_admin boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.community_posts ADD COLUMN IF NOT EXISTS user_id uuid;

ALTER TABLE public.community_posts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read community posts"
  ON public.community_posts FOR SELECT USING (true);

CREATE POLICY "Anyone can publish community posts"
  ON public.community_posts FOR INSERT WITH CHECK (length(trim(content)) > 0);

CREATE POLICY "Anyone can update likes on community posts"
  ON public.community_posts FOR UPDATE USING (true) WITH CHECK (likes_count >= 0);

CREATE POLICY "Owners or Admins can delete community posts"
  ON public.community_posts FOR DELETE
  USING (
    auth.uid() = user_id
    OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
  );

ALTER PUBLICATION supabase_realtime ADD TABLE public.community_posts;`;

interface CommunityHubProps {
  initialPosts: CommunityPost[];
  initialMissingTable: boolean;
}

function formatPostDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function CommunityHub({ initialPosts, initialMissingTable }: CommunityHubProps) {
  const { user, profile } = useAuth();
  const { settings } = useSiteSettings();
  const isAdmin = Boolean(
    user && isOfficialAdminEmail(user.email) && profile?.role === 'admin'
  );

  const [posts, setPosts] = useState<CommunityPost[]>(initialPosts);
  const [missingTable, setMissingTable] = useState(initialMissingTable);
  const [selectedTopic, setSelectedTopic] = useState<'all' | CommunityTopic>('all');
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const [likingId, setLikingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Composer state
  const [authorName, setAuthorName] = useState('');
  const [topic, setTopic] = useState<CommunityTopic>('Thảo luận');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formStatus, setFormStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);

  // Prefill author name safely from auth profile (masked if email) or localStorage display name
  useEffect(() => {
    if (user) {
      setAuthorName(formatPublicDisplayName(profile?.full_name, user.email));
      return;
    }
    try {
      const stored = window.localStorage.getItem(CHAT_DISPLAY_NAME_KEY);
      if (stored && stored.trim()) {
        setAuthorName(formatPublicDisplayName(stored.trim()));
      }
    } catch {
      // Ignore storage errors
    }
  }, [user, profile?.full_name]);

  // Restore liked post map from localStorage
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(LIKED_POSTS_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        const next: Record<string, boolean> = {};
        for (const id of parsed) {
          if (typeof id === 'string' && id) next[id] = true;
        }
        setLikedIds(next);
      }
    } catch {
      // Ignore storage parse errors
    }
  }, []);

  // Subscribe to Supabase Realtime + refresh posts client-side
  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    let active = true;
    const syncPosts = async () => {
      const { data, error } = await supabase
        .from('community_posts')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);

      if (!active) return;

      if (error) {
        const msg = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase();
        if (
          error.code === '42P01' ||
          error.code === 'PGRST205' ||
          msg.includes('community_posts')
        ) {
          setMissingTable(true);
        }
        return;
      }

      setMissingTable(false);
      const normalized = (data ?? [])
        .map((row) => normalizeCommunityPost(row as Record<string, unknown>))
        .filter((item): item is CommunityPost => item !== null);
      setPosts(normalized);
    };

    void syncPosts();

    const channel = supabase
      .channel('hanngu-community-posts')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'community_posts' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const incoming = normalizeCommunityPost(
              (payload.new ?? {}) as Record<string, unknown>
            );
            if (!incoming) return;
            setPosts((prev) =>
              prev.some((item) => item.id === incoming.id) ? prev : [incoming, ...prev]
            );
          } else if (payload.eventType === 'UPDATE') {
            const updated = normalizeCommunityPost(
              (payload.new ?? {}) as Record<string, unknown>
            );
            if (!updated) return;
            setPosts((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
          } else if (payload.eventType === 'DELETE') {
            const oldId = String((payload.old as Record<string, unknown>)?.id ?? '');
            if (!oldId) return;
            setPosts((prev) => prev.filter((item) => item.id !== oldId));
          }
        }
      )
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, []);

  const filteredPosts = useMemo(() => {
    if (selectedTopic === 'all') return posts;
    return posts.filter((post) => post.topic === selectedTopic);
  }, [posts, selectedTopic]);

  const zaloUrl = sanitizeMediaUrl(settings.zalo_url);
  const facebookUrl = sanitizeMediaUrl(settings.facebook_url);
  const youtubeChannelUrl = sanitizeMediaUrl(settings.youtube_channel_url);

  const officialGroups = [
    {
      id: 'zalo',
      name: 'Nhóm Zalo',
      subtitle: 'Hỏi đáp nhanh bài tập hằng ngày & nhận tài liệu mới nhất',
      url: zaloUrl,
      cta: 'Tham gia nhóm Zalo',
      accentClass: 'text-[#0068FF] dark:text-[#60A5FA]',
      icon: MessageSquare,
    },
    {
      id: 'facebook',
      name: 'Facebook Group',
      subtitle: 'Chia sẻ kinh nghiệm luyện thi HSK 1–9 cùng học viên cả nước',
      url: facebookUrl,
      cta: 'Vào Facebook Group',
      accentClass: 'text-[#1877F2] dark:text-[#60A5FA]',
      icon: Users,
    },
    {
      id: 'youtube',
      name: 'Kênh YouTube',
      subtitle: 'Video bài giảng ngữ pháp, luyện nghe & chữa đề chi tiết',
      url: youtubeChannelUrl,
      cta: 'Mở kênh YouTube',
      accentClass: 'text-[#DC2626] dark:text-[#F87171]',
      icon: Youtube,
    },
  ];

  const nameSecurity = validateContentSecurity(authorName, { allowEmpty: true });
  const titleSecurity = validateContentSecurity(title, { allowEmpty: true });
  const contentSecurity = validateContentSecurity(content, { allowEmpty: true });
  const hasFilterViolation = !nameSecurity.ok || !titleSecurity.ok || !contentSecurity.ok;

  const handleSubmitPost = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormStatus(null);

    const rawName = isAdmin
      ? authorName || profile?.full_name || 'Quản trị viên'
      : authorName;
    const trimmedName = formatPublicDisplayName(rawName, user?.email);
    const trimmedContent = content.trim();
    const trimmedTitle = title.trim();

    if (!rawName.trim()) {
      setFormStatus({ type: 'err', text: 'Vui lòng nhập tên hiển thị của bạn.' });
      return;
    }
    const nameCheck = validateContentSecurity(rawName, { fieldLabel: 'tên hiển thị' });
    if (!nameCheck.ok) {
      setFormStatus({ type: 'err', text: nameCheck.reason || 'Tên hiển thị không hợp lệ.' });
      return;
    }
    if (trimmedTitle) {
      const titleCheck = validateContentSecurity(trimmedTitle, { allowEmpty: true });
      if (!titleCheck.ok) {
        setFormStatus({ type: 'err', text: titleCheck.reason || 'Tiêu đề không phù hợp.' });
        return;
      }
    }
    if (!trimmedContent) {
      setFormStatus({ type: 'err', text: 'Vui lòng nhập nội dung bài viết.' });
      return;
    }
    const contentCheck = validateContentSecurity(trimmedContent, {
      fieldLabel: 'nội dung bài viết',
    });
    if (!contentCheck.ok) {
      setFormStatus({
        type: 'err',
        text: contentCheck.reason || 'Nội dung bài viết không phù hợp.',
      });
      return;
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setFormStatus({ type: 'err', text: 'Chưa kết nối được Supabase.' });
      return;
    }

    setSubmitting(true);
    try {
      if (!user) {
        try {
          window.localStorage.setItem(CHAT_DISPLAY_NAME_KEY, trimmedName);
        } catch {
          // Ignore storage error
        }
      }

      const baseRow: {
        author_name: string;
        topic: CommunityTopic;
        title: string;
        content: string;
        likes_count: number;
        is_admin: boolean;
        user_id?: string;
      } = {
        author_name: trimmedName,
        topic,
        title: trimmedTitle,
        content: trimmedContent,
        likes_count: 0,
        is_admin: isAdmin,
      };
      let { data, error } = await supabase
        .from('community_posts')
        .insert(user?.id ? { ...baseRow, user_id: user.id } : baseRow)
        .select('*')
        .single();

      if (
        error &&
        user?.id &&
        (error.code === '42703' ||
          error.code === 'PGRST204' ||
          (error.message ?? '').toLowerCase().includes('user_id'))
      ) {
        const retry = await supabase
          .from('community_posts')
          .insert(baseRow)
          .select('*')
          .single();
        data = retry.data;
        error = retry.error;
      }

      if (error) {
        const msg = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase();
        if (
          error.code === '42P01' ||
          error.code === 'PGRST205' ||
          msg.includes('community_posts')
        ) {
          setMissingTable(true);
          setFormStatus({
            type: 'err',
            text: 'Chưa khởi tạo bảng community_posts trên Supabase.',
          });
        } else {
          setFormStatus({ type: 'err', text: error.message });
        }
        return;
      }

      if (data) {
        const created = normalizeCommunityPost(data as Record<string, unknown>);
        if (created) {
          setPosts((prev) =>
            prev.some((item) => item.id === created.id) ? prev : [created, ...prev]
          );
        }
      }

      setTitle('');
      setContent('');
      setFormStatus({ type: 'ok', text: 'Đã đăng bài viết lên diễn đàn cộng đồng.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleLike = async (post: CommunityPost) => {
    if (likingId === post.id) return;
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    const alreadyLiked = Boolean(likedIds[post.id]);
    const nextLikes = Math.max(0, post.likes_count + (alreadyLiked ? -1 : 1));
    const nextLikedMap = { ...likedIds, [post.id]: !alreadyLiked };
    if (alreadyLiked) {
      delete nextLikedMap[post.id];
    }

    setLikingId(post.id);
    setLikedIds(nextLikedMap);
    setPosts((prev) =>
      prev.map((item) => (item.id === post.id ? { ...item, likes_count: nextLikes } : item))
    );

    try {
      window.localStorage.setItem(
        LIKED_POSTS_STORAGE_KEY,
        JSON.stringify(Object.keys(nextLikedMap))
      );
    } catch {
      // Ignore storage errors
    }

    try {
      const { error } = await supabase
        .from('community_posts')
        .update({ likes_count: nextLikes })
        .eq('id', post.id);

      if (error) {
        // Revert optimistic update if RLS blocks update
        setLikedIds(likedIds);
        setPosts((prev) =>
          prev.map((item) =>
            item.id === post.id ? { ...item, likes_count: post.likes_count } : item
          )
        );
      }
    } finally {
      setLikingId(null);
    }
  };

  const handleDeletePost = async (post: CommunityPost) => {
    const isOwner = Boolean(user?.id && post.user_id && post.user_id === user.id);
    if (!isAdmin && !isOwner) return;
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setDeletingId(post.id);
    try {
      const { error } = await supabase.from('community_posts').delete().eq('id', post.id);
      if (!error) {
        setPosts((prev) => prev.filter((item) => item.id !== post.id));
        setConfirmDeleteId(null);
      }
    } finally {
      setDeletingId(null);
    }
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(COMMUNITY_POSTS_SQL);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      {/* Page Header */}
      <header className="border-b border-[var(--border-hairline)] pb-5">
        <p className="text-xs font-medium text-[var(--text-muted)]">
          Kết nối cộng đồng học viên {settings.site_name}
        </p>
        <h1 className="font-display mt-1 text-2xl font-bold text-[var(--text-ink)] sm:text-3xl">
          Cộng đồng & Diễn đàn Hán Ngữ
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--text-muted)]">
          Tham gia các nhóm học tập chính thức để nhận tài liệu mới nhất, hoặc đặt câu hỏi và
          chia sẻ mẹo nhớ chữ Hán ngay tại diễn đàn bên dưới.
        </p>
      </header>

      {/* Top Section: Official Community Link Cards */}
      <section aria-labelledby="official-groups-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2
            id="official-groups-heading"
            className="font-display text-lg font-bold text-[var(--text-ink)] sm:text-xl"
          >
            Nhóm Cộng đồng Chính thức
          </h2>
          {isAdmin && (
            <Link
              href="/admin"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] whitespace-nowrap shrink-0"
            >
              <Settings className="h-3.5 w-3.5 text-[var(--accent-seal)]" />
              <span>Chỉnh link trong Quản trị</span>
            </Link>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {officialGroups.map((group) => {
            const Icon = group.icon;
            return (
              <article
                key={group.id}
                className="flex flex-col justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
              >
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] shrink-0">
                      <Icon className={`h-5 w-5 ${group.accentClass}`} />
                    </span>
                    <h3 className="font-display text-base font-bold text-[var(--text-ink)]">
                      {group.name}
                    </h3>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)]">
                    {group.subtitle}
                  </p>
                </div>

                <div className="mt-5 border-t border-[var(--border-hairline)] pt-3.5">
                  {group.url ? (
                    <a
                      href={group.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-seal)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-seal-hover)]"
                    >
                      <span>{group.cta}</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  ) : (
                    <p className="text-xs text-[var(--text-muted)]">
                      Chưa cập nhật đường dẫn.{' '}
                      {isAdmin && (
                        <Link
                          href="/admin"
                          className="font-semibold text-[var(--accent-seal)] hover:underline"
                        >
                          Thêm trong Giao diện & Thương hiệu →
                        </Link>
                      )}
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Bottom Section: Mini Forum */}
      <section aria-labelledby="mini-forum-heading" className="space-y-5">
        <div className="flex flex-col gap-3 border-b border-[var(--border-hairline)] pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2
              id="mini-forum-heading"
              className="font-display text-lg font-bold text-[var(--text-ink)] sm:text-xl"
            >
              Diễn đàn Chia sẻ & Hỏi đáp
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Đăng bài chia sẻ kinh nghiệm, mẹo nhớ chữ Hán hoặc hỏi đáp bài tập trực tiếp.
            </p>
          </div>

          <div
            role="group"
            aria-label="Lọc theo chủ đề diễn đàn"
            className="flex flex-wrap items-center gap-1.5"
          >
            <button
              type="button"
              onClick={() => setSelectedTopic('all')}
              className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedTopic === 'all'
                  ? 'bg-[var(--accent-seal)] text-white'
                  : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-ink)]'
              }`}
            >
              Tất cả ({posts.length})
            </button>
            {COMMUNITY_TOPICS.map((item) => {
              const count = posts.filter((p) => p.topic === item).length;
              const active = selectedTopic === item;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setSelectedTopic(item)}
                  className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-seal)] text-white'
                      : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                  }`}
                >
                  {item} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {missingTable ? (
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-3">
            <h3 className="font-display text-base font-bold text-[var(--text-ink)]">
              Chưa khởi tạo bảng <code className="font-mono">community_posts</code> trên Supabase
            </h3>
            <p className="text-sm text-[var(--text-muted)]">
              Để bật diễn đàn chia sẻ bài viết cho học viên, vui lòng chạy đoạn SQL bên dưới một
              lần trong Supabase SQL Editor.
            </p>
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => void handleCopySql()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  {copiedSql ? (
                    <Check className="h-3.5 w-3.5 text-[var(--accent-jade)]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedSql ? 'Đã sao chép SQL' : 'Sao chép SQL tạo bảng'}</span>
                </button>
                <pre className="max-h-64 overflow-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 font-mono text-[11px] leading-relaxed text-[var(--text-ink)]">
                  {COMMUNITY_POSTS_SQL}
                </pre>
              </>
            )}
          </div>
        ) : (
          <div className="split-view-grid">
            {/* Left / Sticky Composer */}
            <aside className="split-view-sticky">
              <form
                onSubmit={handleSubmitPost}
                className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4"
              >
                <div className="flex items-center gap-2 border-b border-[var(--border-hairline)] pb-3">
                  <PenSquare className="h-4 w-4 text-[var(--accent-seal)]" />
                  <h3 className="font-display text-base font-bold text-[var(--text-ink)]">
                    Đăng bài chia sẻ mới
                  </h3>
                </div>

                {formStatus && (
                  <div
                    role="status"
                    className={`rounded-xl border px-3 py-2.5 text-xs font-medium ${
                      formStatus.type === 'ok'
                        ? 'border-[#166534]/30 bg-[#DCFCE7]/50 text-[#166534] dark:border-[#4ADE80]/30 dark:bg-[#14532D]/30 dark:text-[#86EFAC]'
                        : 'border-[#B91C1C]/30 bg-[#FEF2F2] text-[#991B1B] dark:border-[#EF4444]/40 dark:bg-[#991B1B]/20 dark:text-[#FCA5A5]'
                    }`}
                  >
                    {formStatus.text}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="community-author-name"
                    className="block text-xs font-semibold text-[var(--text-ink)]"
                  >
                    Tên hiển thị của bạn
                  </label>
                  <input
                    id="community-author-name"
                    type="text"
                    required
                    maxLength={50}
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    placeholder="Ví dụ: Minh Anh"
                    aria-invalid={!nameSecurity.ok}
                    className={`mt-1 min-h-[44px] w-full rounded-lg border bg-[var(--bg-canvas)] px-3 text-base text-[var(--text-ink)] ${
                      !nameSecurity.ok
                        ? 'border-[#B91C1C] dark:border-[#EF4444]'
                        : 'border-[var(--border-hairline)]'
                    }`}
                  />
                  {!nameSecurity.ok && (
                    <p role="alert" className="mt-1 text-[11px] font-medium text-[#B91C1C] dark:text-[#FCA5A5]">
                      {nameSecurity.reason}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="community-topic"
                    className="block text-xs font-semibold text-[var(--text-ink)]"
                  >
                    Chủ đề bài viết
                  </label>
                  <select
                    id="community-topic"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value as CommunityTopic)}
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-base font-medium text-[var(--text-ink)]"
                  >
                    {COMMUNITY_TOPICS.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="community-title"
                    className="block text-xs font-semibold text-[var(--text-ink)]"
                  >
                    Tiêu đề ngắn (tùy chọn)
                  </label>
                  <input
                    id="community-title"
                    type="text"
                    maxLength={120}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Ví dụ: Mẹo nhớ bộ thủ Tâm (心 / 忄)"
                    aria-invalid={!titleSecurity.ok}
                    className={`mt-1 min-h-[44px] w-full rounded-lg border bg-[var(--bg-canvas)] px-3 text-base text-[var(--text-ink)] ${
                      !titleSecurity.ok
                        ? 'border-[#B91C1C] dark:border-[#EF4444]'
                        : 'border-[var(--border-hairline)]'
                    }`}
                  />
                  {!titleSecurity.ok && (
                    <p role="alert" className="mt-1 text-[11px] font-medium text-[#B91C1C] dark:text-[#FCA5A5]">
                      {titleSecurity.reason}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="community-content"
                    className="block text-xs font-semibold text-[var(--text-ink)]"
                  >
                    Nội dung chia sẻ / câu hỏi
                  </label>
                  <textarea
                    id="community-content"
                    required
                    rows={4}
                    maxLength={1500}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Viết chia sẻ, mẹo học chữ Hán hoặc câu hỏi của bạn..."
                    aria-invalid={!contentSecurity.ok}
                    className={`mt-1 w-full rounded-lg border bg-[var(--bg-canvas)] p-3 text-base leading-relaxed text-[var(--text-ink)] ${
                      !contentSecurity.ok
                        ? 'border-[#B91C1C] dark:border-[#EF4444]'
                        : 'border-[var(--border-hairline)]'
                    }`}
                  />
                  {!contentSecurity.ok && (
                    <p role="alert" className="mt-1 text-[11px] font-medium text-[#B91C1C] dark:text-[#FCA5A5]">
                      {contentSecurity.reason}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting || hasFilterViolation || !authorName.trim() || !content.trim()}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-seal)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-seal-hover)] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                >
                  <PenSquare className="h-4 w-4" />
                  <span>{submitting ? 'Đang đăng bài...' : 'Đăng bài lên diễn đàn'}</span>
                </button>
              </form>
            </aside>

            {/* Right: Posts Feed */}
            <div className="space-y-4">
              {filteredPosts.length === 0 ? (
                <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-muted)]">
                  Chưa có bài viết nào trong chủ đề này. Hãy là người đầu tiên chia sẻ!
                </div>
              ) : (
                filteredPosts.map((post) => {
                  const liked = Boolean(likedIds[post.id]);
                  const confirmingDelete = confirmDeleteId === post.id;

                  return (
                    <article
                      key={post.id}
                      className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[var(--accent-seal)]">
                            {post.topic}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[var(--text-ink)]">
                            {formatPublicDisplayName(post.author_name)}
                          </span>
                          {post.is_admin && (
                            <span className="inline-flex items-center gap-1 rounded border border-[var(--accent-seal)]/35 bg-[#FEF2F2] px-1.5 py-0.5 text-[10px] font-bold text-[var(--accent-seal)] dark:bg-[#991B1B]/25">
                              <ShieldCheck className="h-3 w-3" />
                              <span>Quản trị viên</span>
                            </span>
                          )}
                          <span aria-hidden="true">·</span>
                          <time dateTime={post.created_at} className="font-mono-tabular">
                            {formatPostDate(post.created_at)}
                          </time>
                        </div>

                        {(isAdmin || (Boolean(user?.id) && Boolean(post.user_id) && post.user_id === user?.id)) && (
                          <div className="flex items-center gap-1.5">
                            {confirmingDelete ? (
                              <>
                                <button
                                  type="button"
                                  disabled={deletingId === post.id}
                                  onClick={() => void handleDeletePost(post)}
                                  className="min-h-[32px] rounded-lg bg-[#B91C1C] px-2.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                                >
                                  {deletingId === post.id ? 'Đang xóa...' : 'Xác nhận xóa'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="min-h-[32px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs font-medium text-[var(--text-ink)] cursor-pointer"
                                >
                                  Hủy
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(post.id)}
                                aria-label="Xóa bài viết"
                                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs font-medium text-[var(--text-muted)] hover:border-[#B91C1C]/40 hover:text-[#B91C1C] dark:hover:text-[#FCA5A5] cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Xóa</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {post.title && (
                        <h3 className="font-display mt-2 text-lg font-bold text-[var(--text-ink)]">
                          {post.title}
                        </h3>
                      )}

                      <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-[var(--text-ink)]">
                        {post.content}
                      </p>

                      <div className="mt-4 flex items-center justify-between border-t border-[var(--border-hairline)] pt-3">
                        <button
                          type="button"
                          onClick={() => void handleToggleLike(post)}
                          aria-pressed={liked}
                          className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                            liked
                              ? 'border-[var(--accent-seal)]/40 bg-[#FEF2F2] text-[var(--accent-seal)] dark:bg-[#991B1B]/20'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                          }`}
                        >
                          <Heart className={`h-3.5 w-3.5 ${liked ? 'fill-current' : ''}`} />
                          <span>Thích</span>
                          <span className="font-mono-tabular">({post.likes_count})</span>
                        </button>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
