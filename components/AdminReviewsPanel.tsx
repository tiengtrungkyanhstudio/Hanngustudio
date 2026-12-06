'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Pin, PinOff, RefreshCw, ShieldCheck, Star, Trash2 } from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import { normalizeSiteReview, type SiteReview } from '@/lib/types';

const SETUP_SQL_SNIPPET = `-- 1. Bảng site_stats & hàm RPC increment_views()
create table if not exists public.site_stats (
  id text primary key,
  total_views bigint not null default 0,
  updated_at timestamptz not null default now()
);
insert into public.site_stats (id, total_views) values ('global', 0)
on conflict (id) do nothing;

create or replace function public.increment_views()
returns bigint
language plpgsql
security definer
as $$
declare
  new_count bigint;
begin
  insert into public.site_stats (id, total_views, updated_at)
  values ('global', 1, now())
  on conflict (id) do update
    set total_views = public.site_stats.total_views + 1,
        updated_at = now()
  returning total_views into new_count;
  return new_count;
end;
$$;

grant execute on function public.increment_views() to anon, authenticated;

-- 2. Bảng đánh giá & góp ý (site_reviews)
create table if not exists public.site_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  reviewer_name text not null,
  rating int not null check (rating >= 1 and rating <= 5),
  comment text not null,
  is_featured boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.site_reviews add column if not exists user_id uuid;

alter table public.site_reviews enable row level security;

create policy "Anyone can read featured reviews"
  on public.site_reviews for select
  using (is_featured = true or auth.uid() = user_id or exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  ));

create policy "Anyone can submit a review"
  on public.site_reviews for insert
  with check (rating >= 1 and rating <= 5 and is_featured = false);

create policy "Owners can delete own reviews"
  on public.site_reviews for delete
  using (auth.uid() = user_id);

create policy "Admins can update or delete reviews"
  on public.site_reviews for all
  using (exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  ));`;

export function AdminReviewsPanel() {
  const { user, profile } = useAuth();
  const isAdmin = Boolean(
    user && isOfficialAdminEmail(user.email) && profile?.role === 'admin'
  );
  const [reviews, setReviews] = useState<SiteReview[]>([]);
  const [emailByUserId, setEmailByUserId] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [missingTable, setMissingTable] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadReviews = useCallback(async () => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setNotice(null);
    try {
      const { data, error } = await supabase
        .from('site_reviews')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200);

      if (error) {
        const msg = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase();
        if (
          error.code === '42P01' ||
          error.code === 'PGRST205' ||
          msg.includes('site_reviews')
        ) {
          setMissingTable(true);
        } else {
          setNotice({ type: 'error', text: error.message });
        }
        return;
      }

      setMissingTable(false);
      const parsed = (data ?? [])
        .map((r) => normalizeSiteReview(r as Record<string, unknown>))
        .filter((item): item is SiteReview => item !== null);
      setReviews(parsed);

      const userIds = Array.from(
        new Set(parsed.map((r) => r.user_id).filter((id): id is string => Boolean(id)))
      );
      if (userIds.length > 0) {
        const { data: profileRows } = await supabase
          .from('profiles')
          .select('id, email')
          .in('id', userIds);
        if (Array.isArray(profileRows)) {
          const map: Record<string, string> = {};
          for (const row of profileRows as Array<{ id: string; email: string | null }>) {
            if (row.id && row.email) {
              map[row.id] = row.email;
            }
          }
          setEmailByUserId(map);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReviews();
  }, [loadReviews]);

  const handleToggleFeatured = async (review: SiteReview) => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setBusyId(review.id);
    setNotice(null);
    try {
      const nextVal = !review.is_featured;
      const { error } = await supabase
        .from('site_reviews')
        .update({ is_featured: nextVal })
        .eq('id', review.id);

      if (error) {
        setNotice({ type: 'error', text: error.message });
        return;
      }

      setReviews((prev) =>
        prev.map((item) =>
          item.id === review.id ? { ...item, is_featured: nextVal } : item
        )
      );
      setNotice({
        type: 'success',
        text: nextVal
          ? `Đã ghim đánh giá của "${review.reviewer_name}" lên trang chủ.`
          : `Đã bỏ ghim đánh giá của "${review.reviewer_name}".`,
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteReview = async (review: SiteReview) => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setBusyId(review.id);
    setNotice(null);
    try {
      const { error } = await supabase
        .from('site_reviews')
        .delete()
        .eq('id', review.id);

      if (error) {
        setNotice({ type: 'error', text: error.message });
        return;
      }

      setReviews((prev) => prev.filter((item) => item.id !== review.id));
      setConfirmDeleteId(null);
      setNotice({
        type: 'success',
        text: `Đã xóa bình luận của "${review.reviewer_name}".`,
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SETUP_SQL_SNIPPET);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  if (!isAdmin) return null;

  const featuredCount = reviews.filter((r) => r.is_featured).length;
  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
      : '—';

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-hairline)] pb-5">
          <div>
            <h2 className="font-display text-xl font-bold text-[var(--text-ink)]">
              Đánh giá & Cộng đồng (bảng site_reviews)
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Ghim các nhận xét hay lên trang chủ (is_featured = true) hoặc xóa góp ý không phù hợp.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadReviews()}
            disabled={loading}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Làm mới danh sách</span>
          </button>
        </div>

        {/* Metrics Row */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
            <p className="text-xs text-[var(--text-muted)]">Tổng số góp ý</p>
            <p className="font-display font-mono-tabular mt-1 text-2xl font-bold text-[var(--text-ink)]">
              {reviews.length}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
            <p className="text-xs text-[var(--text-muted)]">Đang ghim trang chủ</p>
            <p className="font-display font-mono-tabular mt-1 text-2xl font-bold text-[var(--accent-jade)]">
              {featuredCount}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
            <p className="text-xs text-[var(--text-muted)]">Điểm trung bình</p>
            <p className="font-display font-mono-tabular mt-1 text-2xl font-bold text-[#B45309] dark:text-[#D4AF37]">
              {avgRating} / 5.0
            </p>
          </div>
        </div>

        {notice && (
          <div
            role="status"
            className={`mt-4 rounded-xl border p-3 text-xs font-medium ${
              notice.type === 'success'
                ? 'border-[#0F766E]/30 bg-[#F0FDFA] text-[#0F766E] dark:border-[#2DD4BF]/35 dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]'
                : 'border-rose-500/35 bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-200'
            }`}
          >
            {notice.text}
          </div>
        )}

        {missingTable && (
          <div className="mt-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-xs text-[var(--text-ink)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold">
                Chưa tìm thấy bảng <code className="font-mono text-[var(--accent-seal)]">site_reviews</code> trên Supabase
              </p>
              <button
                type="button"
                onClick={handleCopySql}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-semibold hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                {copiedSql ? <Check className="h-3.5 w-3.5 text-[var(--accent-jade)]" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedSql ? 'Đã sao chép SQL' : 'Sao chép SQL thiết lập'}</span>
              </button>
            </div>
            <p className="mt-1 text-[var(--text-muted)]">
              Chạy đoạn SQL dưới đây trong Supabase SQL Editor để tạo bảng{' '}
              <code className="font-mono">site_reviews</code>, <code className="font-mono">site_stats</code> và hàm{' '}
              <code className="font-mono">increment_views()</code>:
            </p>
            <pre className="mt-2 max-h-60 overflow-auto rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 font-mono text-[11px] text-[var(--text-ink)]">
              {SETUP_SQL_SNIPPET}
            </pre>
          </div>
        )}

        {/* Reviews List */}
        {!missingTable && (
          <div className="mt-5">
            {loading ? (
              <p className="py-6 text-center text-sm text-[var(--text-muted)]">
                Đang tải danh sách đánh giá...
              </p>
            ) : reviews.length === 0 ? (
              <p className="py-6 text-center text-sm text-[var(--text-muted)]">
                Chưa có góp ý nào từ người học.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--border-hairline)]">
                {reviews.map((rev) => {
                  const isBusy = busyId === rev.id;
                  const isConfirming = confirmDeleteId === rev.id;
                  const fullEmail = rev.user_id ? emailByUserId[rev.user_id] : undefined;
                  return (
                    <li
                      key={rev.id}
                      className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between"
                    >
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                          <span className="font-semibold text-[var(--text-ink)]">
                            {rev.reviewer_name}
                          </span>
                          {fullEmail && isOfficialAdminEmail(fullEmail) && (
                            <span className="inline-flex items-center gap-1 rounded border border-[var(--accent-seal)]/35 bg-[#FEF2F2] px-1.5 py-0.5 text-[10px] font-bold text-[var(--accent-seal)] dark:bg-[#991B1B]/25">
                              <ShieldCheck className="h-3 w-3" />
                              <span>Quản trị viên</span>
                            </span>
                          )}
                          {fullEmail && (
                            <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-ink)]">
                              {fullEmail}
                            </span>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-0.5">
                            {[1, 2, 3, 4, 5].map((s) => (
                              <Star
                                key={s}
                                className={`h-3.5 w-3.5 ${
                                  s <= rev.rating
                                    ? 'fill-[#D4AF37] text-[#B45309] dark:text-[#D4AF37]'
                                    : 'text-[var(--text-muted)]/30'
                                }`}
                              />
                            ))}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">
                            {new Date(rev.created_at).toLocaleDateString('vi-VN')}
                          </span>
                          {rev.is_featured && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-[var(--accent-jade)]">
                                Đang ghim trang chủ
                              </span>
                            </>
                          )}
                        </div>

                        <p className="text-sm leading-relaxed text-[var(--text-ink)]">
                          {rev.comment}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleToggleFeatured(rev)}
                          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                            rev.is_featured
                              ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] dark:border-[#2DD4BF] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]'
                          }`}
                        >
                          {rev.is_featured ? (
                            <>
                              <PinOff className="h-3.5 w-3.5" />
                              <span>Bỏ ghim</span>
                            </>
                          ) : (
                            <>
                              <Pin className="h-3.5 w-3.5 text-[#B45309] dark:text-[#D4AF37]" />
                              <span>Ghim trang chủ</span>
                            </>
                          )}
                        </button>

                        {isConfirming ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDeleteReview(rev)}
                              className="min-h-[38px] rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-800 cursor-pointer"
                            >
                              Xác nhận xóa
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteId(null)}
                              className="min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-muted)] cursor-pointer"
                            >
                              Hủy
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId(rev.id)}
                            aria-label={`Xóa bình luận của ${rev.reviewer_name}`}
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/30 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Xóa</span>
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
