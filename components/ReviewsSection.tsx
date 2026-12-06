'use client';

import React, { useEffect, useState } from 'react';
import { MessageSquarePlus, Star, Trash2 } from 'lucide-react';
import type { SiteReview } from '@/lib/types';
import { ReviewModal } from '@/components/ReviewModal';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import { formatPublicDisplayName } from '@/lib/contentFilter';
import { getBrowserSupabaseClient } from '@/lib/supabase';

interface ReviewsSectionProps {
  initialReviews: SiteReview[];
}

function formatReviewDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export function ReviewsSection({ initialReviews }: ReviewsSectionProps) {
  const { user, profile } = useAuth();
  const isAdmin = Boolean(
    user && isOfficialAdminEmail(user.email) && profile?.role === 'admin'
  );

  const [reviews, setReviews] = useState<SiteReview[]>(initialReviews);
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    setReviews(initialReviews);
  }, [initialReviews]);

  const handleDeleteOwnReview = async (rev: SiteReview) => {
    const isOwner = Boolean(user?.id && rev.user_id && rev.user_id === user.id);
    if (!isAdmin && !isOwner) return;
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setDeletingId(rev.id);
    try {
      const { error } = await supabase.from('site_reviews').delete().eq('id', rev.id);
      if (!error) {
        setReviews((prev) => prev.filter((item) => item.id !== rev.id));
        setConfirmDeleteId(null);
      }
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section
      aria-label="Đánh giá và góp ý từ học viên"
      className="mx-auto max-w-7xl px-4 pb-10 sm:px-6 lg:px-8"
    >
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
        <div className="flex flex-col gap-4 border-b border-[var(--border-hairline)] pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium text-[var(--text-muted)]">
              Cảm nhận & Góp ý từ cộng đồng học tiếng Trung
            </p>
            <h2 className="font-display mt-1 text-2xl font-bold text-[var(--text-ink)]">
              Đánh giá & Góp ý
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--accent-seal)] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-seal-hover)] whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
          >
            <MessageSquarePlus className="h-4 w-4" />
            <span>Gửi đánh giá & góp ý</span>
          </button>
        </div>

        {reviews.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-sm text-[var(--text-muted)]">
              Chưa có đánh giá nào được ghim nổi bật. Hãy là người đầu tiên chia sẻ cảm nhận học tập của bạn!
            </p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {reviews.map((rev) => {
              const canDelete =
                isAdmin || (Boolean(user?.id) && Boolean(rev.user_id) && rev.user_id === user?.id);
              const confirming = confirmDeleteId === rev.id;

              return (
                <article
                  key={rev.id}
                  className="flex flex-col justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className="flex items-center gap-0.5"
                        aria-label={`Đánh giá ${rev.rating} trên 5 sao`}
                      >
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`h-4 w-4 ${
                              s <= rev.rating
                                ? 'fill-[#D97706] text-[#D97706]'
                                : 'text-[var(--text-muted)]/30'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="font-mono-tabular text-xs font-semibold text-[var(--text-muted)]">
                        {rev.rating}/5
                      </span>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-[var(--text-ink)]">
                      &ldquo;{rev.comment}&rdquo;
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3 text-xs text-[var(--text-muted)]">
                    <span className="font-semibold text-[var(--text-ink)] truncate">
                      {formatPublicDisplayName(rev.reviewer_name)}
                    </span>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono-tabular whitespace-nowrap">
                        {formatReviewDate(rev.created_at)}
                      </span>
                      {canDelete &&
                        (confirming ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={deletingId === rev.id}
                              onClick={() => void handleDeleteOwnReview(rev)}
                              className="rounded bg-[#B91C1C] px-2 py-0.5 text-[11px] font-semibold text-white cursor-pointer"
                            >
                              Xóa
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded border border-[var(--border-hairline)] px-2 py-0.5 text-[11px] text-[var(--text-muted)] cursor-pointer"
                            >
                              Hủy
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(rev.id)}
                            title="Xóa đánh giá"
                            aria-label="Xóa đánh giá"
                            className="flex h-6 w-6 items-center justify-center rounded text-[var(--text-muted)] hover:text-[#B91C1C] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        ))}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <ReviewModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </section>
  );
}
