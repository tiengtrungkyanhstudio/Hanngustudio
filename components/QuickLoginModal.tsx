'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { X } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { useSiteSettings } from '@/components/SiteSettingsProvider';
import { getBrowserSupabaseClient } from '@/lib/supabase';

function GoogleGlyph() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 shrink-0">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
      />
    </svg>
  );
}

function FacebookGlyph() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 shrink-0">
      <path
        fill="#1877F2"
        d="M22 12a10 10 0 1 0-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.4h-1.3c-1.2 0-1.6.8-1.6 1.6V12h2.8l-.4 2.9h-2.4v7A10 10 0 0 0 22 12z"
      />
    </svg>
  );
}

interface QuickLoginModalProps {
  open: boolean;
  onClose: () => void;
}

export function QuickLoginModal({ open, onClose }: QuickLoginModalProps) {
  const router = useRouter();
  const { user, configured, refreshProfile } = useAuth();
  const { settings } = useSiteSettings();
  const [mounted, setMounted] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (open && user) {
      onClose();
    }
  }, [open, user, onClose]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onMessage = async (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data as {
        type?: string;
        access_token?: string;
        refresh_token?: string;
      } | null;
      if (data?.type !== 'HANNGU_OAUTH_SUCCESS') return;

      const supabase = getBrowserSupabaseClient();
      if (!supabase) return;
      if (data.access_token && data.refresh_token) {
        await supabase.auth.setSession({
          access_token: data.access_token,
          refresh_token: data.refresh_token,
        });
      }
      await refreshProfile();
      setOauthLoading(null);
      onClose();
      router.refresh();
    };

    window.addEventListener('keydown', onKey);
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('message', onMessage);
    };
  }, [open, onClose, refreshProfile, router]);

  if (!open || !mounted) return null;

  const handleOAuth = async (provider: 'google' | 'facebook' | 'apple' | 'zalo') => {
    setErrorMessage(null);
    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setErrorMessage('Chưa cấu hình kết nối Supabase.');
      return;
    }

    setOauthLoading(provider);
    try {
      const redirectTo = `${window.location.origin}/auth/callback`;
      const inIframe = window.self !== window.top;

      if (inIframe) {
        const { data, error } = await supabase.auth.signInWithOAuth({
          provider: provider as 'google' | 'facebook' | 'apple',
          options: { redirectTo, skipBrowserRedirect: true },
        });
        if (error) {
          setErrorMessage(error.message);
          setOauthLoading(null);
          return;
        }
        if (data?.url) {
          const popup = window.open(
            data.url,
            'hanngu_oauth_popup',
            'width=560,height=680,menubar=no,toolbar=no'
          );
          if (!popup) {
            setErrorMessage(
              'Trình duyệt đang chặn cửa sổ bật lên. Vui lòng cho phép popup hoặc bấm Đăng nhập ở trang riêng.'
            );
            setOauthLoading(null);
          }
        }
        return;
      }

      const { error } = await supabase.auth.signInWithOAuth({
        provider: provider as 'google' | 'facebook' | 'apple',
        options: { redirectTo },
      });
      if (error) {
        setErrorMessage(error.message);
        setOauthLoading(null);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Không thể khởi tạo đăng nhập.');
      setOauthLoading(null);
    }
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setErrorMessage('Chưa cấu hình kết nối Supabase.');
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setErrorMessage(
          error.message === 'Invalid login credentials'
            ? 'Email hoặc mật khẩu không chính xác.'
            : error.message
        );
        return;
      }
      await refreshProfile();
      onClose();
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-login-title"
      style={{ zIndex: 10000 }}
      className="fixed inset-0 z-[10000] flex items-start justify-center overflow-y-auto bg-black/55 p-3 backdrop-blur-xs sm:items-center sm:p-5"
      onClick={onClose}
    >
      <div
        className="my-auto w-full max-w-md max-h-[85dvh] overflow-y-auto rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-3.5">
          <div>
            <h2
              id="quick-login-title"
              className="font-display text-lg font-bold text-[var(--text-ink)]"
            >
              Đăng nhập Hán Ngữ Studio
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Đăng nhập bằng Gmail để tham gia thảo luận trực tiếp và đồng bộ hồ sơ.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ đăng nhập"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:text-[var(--text-ink)] shrink-0 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-[#B91C1C]/30 bg-[#FEF2F2] p-3 text-xs font-medium text-[#991B1B] dark:border-[#EF4444]/40 dark:bg-[#991B1B]/20 dark:text-[#FCA5A5]"
          >
            {errorMessage}
          </div>
        )}

        <div className="mt-4 space-y-2.5">
          <button
            type="button"
            disabled={!configured || Boolean(oauthLoading)}
            onClick={() => void handleOAuth('google')}
            className="flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 text-sm font-semibold text-[var(--text-ink)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-50 cursor-pointer"
          >
            <GoogleGlyph />
            <span>
              {oauthLoading === 'google'
                ? 'Đang chuyển tới Google...'
                : 'Tiếp tục với Google (Gmail)'}
            </span>
          </button>

          <button
            type="button"
            disabled={!configured || Boolean(oauthLoading)}
            onClick={() => void handleOAuth('facebook')}
            className="flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 text-sm font-semibold text-[var(--text-ink)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-50 cursor-pointer"
          >
            <FacebookGlyph />
            <span>
              {oauthLoading === 'facebook'
                ? 'Đang chuyển tới Facebook...'
                : 'Tiếp tục với Facebook'}
            </span>
          </button>

          {(settings.auth_enable_apple || settings.auth_enable_zalo || settings.auth_enable_phone) && (
            <Link
              href="/dang-nhap"
              onClick={onClose}
              className="flex min-h-[40px] w-full items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 text-xs font-semibold text-[var(--accent-seal)] hover:bg-[var(--bg-subtle)]"
            >
              Xem thêm phương thức (Apple / Zalo / SĐT) →
            </Link>
          )}
        </div>

        <div className="my-4 flex items-center gap-3 text-xs text-[var(--text-muted)]">
          <div className="h-px flex-1 bg-[var(--border-hairline)]" />
          <span>hoặc bằng Email</span>
          <div className="h-px flex-1 bg-[var(--border-hairline)]" />
        </div>

        <form onSubmit={handleEmailSignIn} className="space-y-3">
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email (ví dụ: hocvien@gmail.com)"
            className="min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-base text-[var(--text-ink)]"
          />
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mật khẩu"
            className="min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-base text-[var(--text-ink)]"
          />
          <button
            type="submit"
            disabled={submitting || !configured}
            className="min-h-[44px] w-full rounded-xl bg-[var(--accent-seal)] px-4 text-sm font-semibold text-white hover:bg-[var(--accent-seal-hover)] disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Đang đăng nhập...' : 'Đăng nhập bằng Email'}
          </button>
        </form>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3 text-xs text-[var(--text-muted)]">
          <Link href="/dang-ky" onClick={onClose} className="font-semibold text-[var(--accent-seal)] hover:underline">
            Đăng ký tài khoản mới
          </Link>
          <Link href="/dang-nhap" onClick={onClose} className="hover:underline">
            Mở trang đăng nhập đầy đủ →
          </Link>
        </div>
      </div>
    </div>,
    document.body
  );
}
