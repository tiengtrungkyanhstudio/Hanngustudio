'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Eye, MessageSquarePlus } from 'lucide-react';
import { useSiteSettings } from '@/components/SiteSettingsProvider';
import { getBrowserSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import { ReviewModal } from '@/components/ReviewModal';

const SESSION_VIEW_FLAG_KEY = 'hanngu_session_view_counted';
const SESSION_VIEW_VALUE_KEY = 'hanngu_session_view_value';

function extractViewCount(data: unknown): number | null {
  if (typeof data === 'number' && Number.isFinite(data)) {
    return data;
  }
  if (typeof data === 'string' && /^\d+$/.test(data.trim())) {
    return Number.parseInt(data.trim(), 10);
  }
  if (Array.isArray(data) && data.length > 0) {
    return extractViewCount(data[0]);
  }
  if (data && typeof data === 'object') {
    const rec = data as Record<string, unknown>;
    for (const key of ['total_views', 'views', 'count', 'increment_views']) {
      const val = rec[key];
      if (typeof val === 'number' && Number.isFinite(val)) return val;
      if (typeof val === 'string' && /^\d+$/.test(val.trim())) {
        return Number.parseInt(val.trim(), 10);
      }
    }
  }
  return null;
}

export function Footer() {
  const { settings } = useSiteSettings();
  const [onlineCount, setOnlineCount] = useState<number | null>(null);
  const [totalViews, setTotalViews] = useState<number | null>(null);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);

  const presenceKeyRef = useRef<string>(
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `visitor-${Math.random().toString(36).slice(2, 10)}`
  );

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    // 1. Supabase Realtime Presence: count concurrent active viewers
    const channel = supabase.channel('hanngu-online-presence', {
      config: {
        presence: {
          key: presenceKeyRef.current,
        },
      },
    });

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const activeUsers = Object.keys(state).length;
        setOnlineCount(Math.max(1, activeUsers));
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({
            online_at: new Date().toISOString(),
          });
        }
      });

    // 2. Supabase RPC increment_views() once per browser session
    const trackSessionView = async () => {
      try {
        const alreadyCounted = window.sessionStorage.getItem(SESSION_VIEW_FLAG_KEY);
        const cachedVal = window.sessionStorage.getItem(SESSION_VIEW_VALUE_KEY);

        if (alreadyCounted === '1' && cachedVal && /^\d+$/.test(cachedVal)) {
          setTotalViews(Number.parseInt(cachedVal, 10));
          return;
        }

        const { data, error } = await supabase.rpc('increment_views');
        if (!error) {
          const parsed = extractViewCount(data);
          if (parsed !== null) {
            setTotalViews(parsed);
            window.sessionStorage.setItem(SESSION_VIEW_FLAG_KEY, '1');
            window.sessionStorage.setItem(SESSION_VIEW_VALUE_KEY, String(parsed));
          }
        }
      } catch {
        // Ignore gracefully if sessionStorage is restricted or RPC not yet provisioned
      }
    };

    void trackSessionView();

    return () => {
      void channel.untrack();
      void supabase.removeChannel(channel);
    };
  }, []);

  return (
    <>
      <footer className="site-safe-footer border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] pt-6 transition-colors duration-150">
        <div className="mx-auto max-w-7xl space-y-3 px-4 text-center sm:px-6 lg:px-8">
          {/* Compact Live Status Bar: Realtime Presence + Total Views + Quick Review CTA */}
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-ink)]">
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"
              />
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
              <span>Đánh giá & Góp ý</span>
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
