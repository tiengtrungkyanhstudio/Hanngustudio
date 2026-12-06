'use client';

import React, { useEffect, useState } from 'react';
import { Send, Star, X } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { getBrowserSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';

interface ReviewModalProps {
  open: boolean;
  onClose: () => void;
  onSubmitted?: () => void;
}

export function ReviewModal({ open, onClose, onSubmitted }: ReviewModalProps) {
  const { user, profile } = useAuth();
  const [reviewerName, setReviewerName] = useState('');
  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  useEffect(() => {
    if (!open) return;
    if (user) {
      const authName =
        profile?.full_name?.trim() ||
        user.email?.split('@')[0]?.trim() ||
        user.phone ||
        '';
      if (authName) {
        setReviewerName(authName);
      }
    }
  }, [open, user, profile?.full_name]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);

    const cleanName = reviewerName.trim();
    const cleanComment = comment.trim();
    if (!cleanName || !cleanComment) {
      setNotice({
        type: 'error',
        text: 'Vui lòng nhập đầy đủ tên và nội dung nhận xét.',
      });
      return;
    }

    if (!isSupabaseConfigured()) {
      setNotice({
        type: 'error',
        text: 'Chưa cấu hình kết nối Supabase.',
      });
      return;
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setSubmitting(true);
    try {
      const baseRow: {
        reviewer_name: string;
        rating: number;
        comment: string;
        is_featured: boolean;
        user_id?: string;
      } = {
        reviewer_name: cleanName,
        rating,
        comment: cleanComment,
        is_featured: false,
      };
      let { error } = await supabase
        .from('site_reviews')
        .insert(user?.id ? { ...baseRow, user_id: user.id } : baseRow);

      if (
        error &&
        user?.id &&
        (error.code === '42703' ||
          error.code === 'PGRST204' ||
          (error.message ?? '').toLowerCase().includes('user_id'))
      ) {
        const retry = await supabase.from('site_reviews').insert(baseRow);
        error = retry.error;
      }

      if (error) {
        setNotice({
          type: 'error',
          text: `Không thể gửi đánh giá: ${error.message}`,
        });
        return;
      }

      setReviewerName(
        user
          ? profile?.full_name?.trim() || user.email?.split('@')[0]?.trim() || ''
          : ''
      );
      setRating(5);
      setComment('');
      setNotice({
        type: 'success',
        text: 'Cảm ơn bạn đã gửi đánh giá! Góp ý của bạn đã được lưu lại và chờ quản trị viên duyệt ghim lên trang chủ.',
      });
      onSubmitted?.();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
          <div>
            <h2
              id="review-modal-title"
              className="font-display text-xl font-bold text-[var(--text-ink)]"
            >
              Đánh giá & Góp ý
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Chia sẻ cảm nhận của bạn để giúp trang học tiếng Trung ngày càng hoàn thiện hơn.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại đánh giá"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:text-[var(--text-ink)] shrink-0 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {notice && (
          <div
            role="status"
            className={`mt-4 rounded-xl border p-3 text-xs font-medium ${
              notice.type === 'success'
                ? 'border-[#0F766E]/30 bg-[#F0FDFA] text-[#0F766E] dark:border-[#2DD4BF]/35 dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]'
                : 'border-[#B91C1C]/30 bg-[#FEF2F2] text-[#991B1B] dark:border-[#EF4444]/35 dark:bg-[#991B1B]/20 dark:text-[#FCA5A5]'
            }`}
          >
            {notice.text}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="reviewer-name"
              className="block text-xs font-semibold text-[var(--text-ink)]"
            >
              Tên của bạn
            </label>
            <input
              id="reviewer-name"
              type="text"
              required
              maxLength={80}
              value={reviewerName}
              onChange={(e) => setReviewerName(e.target.value)}
              placeholder="Ví dụ: Minh Anh (HSK 3)"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-ink)]"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-[var(--text-ink)]">
              Mức độ hài lòng ({rating}/5 sao)
            </span>
            <div className="mt-1.5 flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((starValue) => {
                const filled = starValue <= rating;
                return (
                  <button
                    key={starValue}
                    type="button"
                    onClick={() => setRating(starValue)}
                    aria-label={`Chọn ${starValue} sao`}
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer"
                  >
                    <Star
                      className={`h-5 w-5 ${
                        filled
                          ? 'fill-[#D97706] text-[#D97706]'
                          : 'text-[var(--text-muted)]/40'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="reviewer-comment"
              className="block text-xs font-semibold text-[var(--text-ink)]"
            >
              Nhận xét & Góp ý
            </label>
            <textarea
              id="reviewer-comment"
              rows={4}
              required
              maxLength={600}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Bài học dễ hiểu, phần phát âm chuẩn Bắc Kinh rất hữu ích..."
              className="mt-1.5 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 text-sm text-[var(--text-ink)]"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              Đóng
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--accent-seal)] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-seal-hover)] disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{submitting ? 'Đang gửi...' : 'Gửi đánh giá'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
