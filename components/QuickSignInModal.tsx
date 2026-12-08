'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Lock, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { getBrowserSupabaseClient } from '@/lib/supabase';

interface QuickSignInModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  description?: string;
}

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

export function QuickSignInModal({
  open,
  onClose,
  title = 'Đăng nhập tham gia thảo luận',
  subtitle = 'Bảo mật Gmail & đồng bộ biệt danh học viên',
  description = 'Để giữ môi trường thảo luận văn minh và bảo vệ thông tin cá nhân, thành viên cần đăng nhập trước khi gửi tin nhắn. Gmail của bạn luôn được bảo mật và tự động ẩn khi hiển thị công khai.',
}: QuickSignInModalProps) {
  const router = useRouter();
  const { configured, refreshProfile } = useAuth();
  const [mounted, setMounted] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    setErrorMessage(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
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
      setOauthLoading(false);
      onClose();
      router.refresh();
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [open, onClose, refreshProfile, router]);

  if (!open || !mounted) return null;

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setErrorMessage('Chưa cấu hình kết nối Supabase.');
      return;
    }

    setOauthLoading(true);
    try {
      const redirectTo = `${window.location.origin}/auth/callback`;
      const inIframe = window.self !== window.top;

      if (inIframe) {
        const { data, error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo,
            skipBrowserRedirect: true,
          },
        });

        if (error) {
          setErrorMessage(error.message);
          setOauthLoading(false);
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
              'Trình duyệt đang chặn cửa sổ bật lên (Popup). Bạn có thể bấm "Đăng nhập bằng tài khoản khác" bên dưới.'
            );
            setOauthLoading(false);
          }
        }
        return;
      }

      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
        },
      });
      if (error) {
        setErrorMessage(error.message);
        setOauthLoading(false);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Không thể kết nối Google OAuth.');
      setOauthLoading(false);
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-signin-title"
      style={{ zIndex: 10000 }}
      className="fixed inset-0 z-[10000] flex items-start justify-center overflow-y-auto bg-black/55 p-4 backdrop-blur-xs sm:items-center"
      onClick={onClose}
    >
      <div
        className="my-auto w-full max-w-md max-h-[85dvh] overflow-y-auto rounded-2xl border border-[#D4AF37]/45 bg-[var(--bg-surface)] p-5 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#D4AF37]/40 bg-[#0F294A] text-[#D4AF37] shrink-0">
              <Lock className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="quick-signin-title"
                className="font-display text-lg font-bold text-[var(--text-ink)]"
              >
                {title}
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                {subtitle}
              </p>
            </div>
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

        <div className="mt-4 space-y-4">
          <p className="rounded-xl border border-[#D4AF37]/30 bg-[var(--bg-canvas)] p-3 text-xs leading-relaxed text-[var(--text-muted)]">
            {description}
          </p>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-[#B45309]/40 bg-[#FFFBEB] p-3 text-xs font-medium text-[#92400E] dark:border-[#F59E0B]/40 dark:bg-[#2A2212] dark:text-[#FCD34D]"
            >
              {errorMessage}
            </div>
          )}

          <button
            type="button"
            disabled={!configured || oauthLoading}
            onClick={() => void handleGoogleSignIn()}
            className="flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-xl border border-[#D4AF37]/50 bg-[#0F294A] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#1E3A8A] disabled:opacity-50 cursor-pointer"
          >
            <GoogleGlyph />
            <span>
              {oauthLoading ? 'Đang kết nối Google...' : 'Đăng nhập nhanh bằng Gmail (Google)'}
            </span>
          </button>

          <div className="flex items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-3 text-xs">
            <Link
              href="/dang-nhap"
              onClick={onClose}
              className="inline-flex items-center gap-1 font-semibold text-[var(--accent-seal)] hover:underline dark:text-[#D4AF37]"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#B45309] dark:text-[#D4AF37]" />
              <span>Đăng nhập Email / Facebook</span>
            </Link>
            <Link
              href="/dang-ky"
              onClick={onClose}
              className="font-semibold text-[var(--text-muted)] hover:text-[var(--text-ink)] hover:underline"
            >
              Đăng ký mới →
            </Link>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
