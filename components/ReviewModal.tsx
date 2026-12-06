'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Send, Star, X } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { getBrowserSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import {
  checkProhibitedContent,
  getPublicDisplayName,
  isAdminUser,
  validateDisplayName,
} from '@/lib/validation';

interface ReviewModalProps {
  open: boolean;
  onClose: () => void;
  onSubmitted?: () => void;
}

export function ReviewModal({ open, onClose, onSubmitted }: ReviewModalProps) {
  const { user, profile } = useAuth();
  const isAdmin = isAdminUser(profile, user);
  const [mounted, setMounted] = useState(false);
  const [reviewerName, setReviewerName] = useState('');
  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    if (user) {
      setReviewerName(getPublicDisplayName(profile, user));
    }
  }, [open, user, profile]);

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

  if (!open || !mounted) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);

    const nameCheck = validateDisplayName(reviewerName, { isAdmin });
    if (!nameCheck.valid) {
      setNotice({
        type: 'error',
        text: nameCheck.error || 'Tên hiển thị không hợp lệ.',
      });
      return;
    }

    const cleanName = nameCheck.normalized;
    const cleanComment = comment.trim();
    if (!cleanComment) {
      setNotice({
        type: 'error',
        text: 'Vui lòng nhập nội dung nhận xét.',
      });
      return;
    }

    const moderation = checkProhibitedContent(cleanComment);
    if (!moderation.ok) {
      setNotice({
        type: 'error',
        text: moderation.reason || 'Nhận xét chứa ngôn từ không phù hợp.',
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

      setReviewerName(user ? getPublicDisplayName(profile, user) : '');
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

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-modal-title"
      style={{ zIndex: 10000 }}
      className="fixed inset-0 z-[10000] flex items-start justify-center overflow-y-auto bg-black/55 p-4 backdrop-blur-xs sm:items-center"
      onClick={onClose}
    >
      <div
        className="my-auto w-full max-w-lg max-h-[85dvh] overflow-y-auto rounded-2xl border border-[#D4AF37]/45 bg-[var(--bg-surface)] p-5 shadow-xl sm:p-6"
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
                : 'border-rose-500/35 bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-200'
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
              Tên hiển thị của bạn (2–30 ký tự)
            </label>
            <input
              id="reviewer-name"
              type="text"
              required
              minLength={2}
              maxLength={30}
              value={reviewerName}
              onChange={(e) => setReviewerName(e.target.value)}
              placeholder="Ví dụ: Minh Anh"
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
                          ? 'fill-[#D4AF37] text-[#B45309] dark:text-[#D4AF37]'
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
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4AF37]/50 bg-[#0F294A] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1E3A8A] disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>{submitting ? 'Đang gửi...' : 'Gửi đánh giá'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
