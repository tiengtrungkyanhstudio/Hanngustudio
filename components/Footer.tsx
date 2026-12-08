'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Eye, Feather, MessageSquarePlus, Users } from 'lucide-react';
import { useSiteSettings } from '@/components/SiteSettingsProvider';
import { useOnlinePresence } from '@/components/OnlinePresenceContext';
import { ReviewModal } from '@/components/ReviewModal';

export function Footer() {
  const { settings } = useSiteSettings();
  const { onlineCount, totalViews } = useOnlinePresence();
  const [reviewModalOpen, setReviewModalOpen] = useState(false);

  const showAuthorNote =
    Boolean(settings.author_note_visible) &&
    settings.author_note_content.trim().length > 0;

  return (
    <>
      {showAuthorNote && (
        <section
          aria-label={settings.author_note_title || 'Lời nói của tác giả'}
          className="border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] transition-colors duration-150"
        >
          <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
            <article className="rounded-2xl border border-[#D4AF37]/65 bg-[#FAF8F5] p-6 shadow-2xs dark:border-[#D4AF37]/45 dark:bg-[#171A21] sm:p-8">
              <header className="flex items-center gap-3.5 border-b border-[#D4AF37]/25 pb-4">
                <span
                  aria-hidden="true"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/60 bg-[#0F294A] text-[#D4AF37]"
                >
                  <Feather className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#9A7B16] dark:text-[#D4AF37]">
                    Tâm thư gửi học viên
                  </p>
                  <h2 className="font-display mt-0.5 text-lg font-bold tracking-tight text-[#0F294A] dark:text-[#FAF8F5] sm:text-xl">
                    {settings.author_note_title || 'Lời nói của tác giả'}
                  </h2>
                </div>
              </header>

              <div className="mt-4 whitespace-pre-line text-sm leading-relaxed text-[#1E293B] dark:text-[#E2E8F0] sm:text-[15px] sm:leading-7">
                {settings.author_note_content}
              </div>

              <p className="mt-5 text-right font-display text-sm font-semibold italic text-[#0F294A] dark:text-[#D4AF37]">
                — Trương Đức Kỳ Anh (张德棋英)
              </p>
            </article>
          </div>
        </section>
      )}

      <footer className="site-safe-footer border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] pt-6 transition-colors duration-150">
        <div className="mx-auto max-w-7xl space-y-3 px-4 text-center sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-ink)]">
              <Users className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#2DD4BF]" />
              <span>
                Đang online:{' '}
                <strong className="font-mono-tabular">
                  {onlineCount !== null ? onlineCount : 1}
                </strong>
              </span>
            </span>

            <span aria-hidden="true" className="text-[var(--border-hairline)]">
              |
            </span>

            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-ink)]">
              <Eye className="h-3.5 w-3.5 text-[#B45309] dark:text-[#FBBF24]" />
              <span>
                Tổng lượt truy cập:{' '}
                <strong className="font-mono-tabular">
                  {totalViews !== null ? totalViews.toLocaleString('vi-VN') : '—'}
                </strong>
              </span>
            </span>

            <span aria-hidden="true" className="text-[var(--border-hairline)]">
              |
            </span>

            <button
              type="button"
              onClick={() => setReviewModalOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--accent-gold)]/45 bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-ink)] transition-colors hover:border-[var(--accent-gold)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <MessageSquarePlus className="h-3.5 w-3.5 text-[var(--accent-seal)]" />
              <span>Đánh giá &amp; Góp ý</span>
            </button>
          </div>

          <p className="text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
            {settings.footer_text}
          </p>

          <nav
            aria-label="Thông tin pháp lý"
            className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] text-[var(--text-muted)] sm:text-xs"
          >
            <Link
              href="/chinh-sach-bao-mat"
              className="whitespace-nowrap transition-colors hover:text-[var(--text-ink)] hover:underline"
            >
              Chính sách bảo mật
            </Link>
            <span aria-hidden="true" className="text-[var(--border-hairline)]">
              ·
            </span>
            <Link
              href="/dieu-khoan-su-dung"
              className="whitespace-nowrap transition-colors hover:text-[var(--text-ink)] hover:underline"
            >
              Điều khoản sử dụng
            </Link>
            <span aria-hidden="true" className="text-[var(--border-hairline)]">
              ·
            </span>
            <Link
              href="/xoa-du-lieu"
              className="whitespace-nowrap transition-colors hover:text-[var(--text-ink)] hover:underline"
            >
              Hướng dẫn xóa dữ liệu
            </Link>
          </nav>
        </div>
      </footer>

      <ReviewModal open={reviewModalOpen} onClose={() => setReviewModalOpen(false)} />
    </>
  );
}
