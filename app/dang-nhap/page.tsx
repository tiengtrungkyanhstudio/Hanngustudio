'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Phone, ShieldCheck } from 'lucide-react';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import { useSiteSettings } from '@/components/SiteSettingsProvider';
import { formatPublicDisplayName } from '@/lib/contentFilter';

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

function AppleGlyph() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-current shrink-0">
      <path d="M16.4 12.7c0-2.1 1.7-3.1 1.8-3.2-1-1.4-2.5-1.6-3-1.7-1.3-.1-2.5.8-3.1.8s-1.6-.8-2.7-.7c-1.4 0-2.7.8-3.4 2-.1.2-1.5 2.7-.3 6.2.6 1.7 1.4 3.5 2.5 3.4 1-.1 1.4-.6 2.6-.6 1.2 0 1.6.6 2.7.6 1.1 0 1.8-1.7 2.4-3.4.7-1.1 1-2.2 1-2.3-.1 0-2-.8-2-3.1zm-2.1-6.1c.6-.7 1-1.7.9-2.7-.9 0-2 .6-2.6 1.3-.5.6-1 1.6-.9 2.6 1 .1 2-.5 2.6-1.2z" />
    </svg>
  );
}

export default function SignInPage() {
  const router = useRouter();
  const { user, profile, configured, refreshProfile } = useAuth();
  const { settings } = useSiteSettings();

  // Email / Password (used by both students & Admin /admin)
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Optional Phone OTP SMS flow (enabled via Brand Settings)
  const [showPhoneBox, setShowPhoneBox] = useState(false);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [phoneBusy, setPhoneBusy] = useState(false);

  // Receive OAuth completion from popup if running inside iframe
  useEffect(() => {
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
      router.push('/');
      router.refresh();
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [refreshProfile, router]);

  const handleOAuthSignIn = async (provider: 'google' | 'facebook' | 'apple' | 'zalo') => {
    setErrorMessage(null);
    setStatusMessage(null);

    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setErrorMessage('Chưa cấu hình kết nối Supabase (NEXT_PUBLIC_SUPABASE_URL / ANON_KEY).');
      return;
    }

    setOauthLoading(provider);
    try {
      const redirectTo = `${window.location.origin}/auth/callback`;
      const inIframe = window.self !== window.top;

      if (inIframe) {
        const { data, error } = await supabase.auth.signInWithOAuth({
          provider: provider as 'google' | 'facebook' | 'apple',
          options: {
            redirectTo,
            skipBrowserRedirect: true,
          },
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
              'Trình duyệt đang chặn cửa sổ bật lên (Popup). Vui lòng cho phép mở popup hoặc mở trang trực tiếp để đăng nhập.'
            );
            setOauthLoading(null);
          }
        }
        return;
      }

      const { error } = await supabase.auth.signInWithOAuth({
        provider: provider as 'google' | 'facebook' | 'apple',
        options: {
          redirectTo,
        },
      });

      if (error) {
        setErrorMessage(error.message);
        setOauthLoading(null);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Không thể khởi tạo đăng nhập OAuth.');
      setOauthLoading(null);
    }
  };

  const handleSendPhoneOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    const cleaned = phoneNumber.trim();
    if (!cleaned) return;

    const formattedPhone = cleaned.startsWith('+')
      ? cleaned
      : cleaned.startsWith('0')
      ? `+84${cleaned.slice(1)}`
      : `+84${cleaned}`;

    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setErrorMessage('Chưa cấu hình kết nối Supabase.');
      return;
    }

    setPhoneBusy(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        phone: formattedPhone,
      });
      if (error) {
        setErrorMessage(error.message);
        return;
      }
      setPhoneNumber(formattedPhone);
      setOtpSent(true);
      setStatusMessage(`Đã gửi mã OTP SMS tới số ${formattedPhone}.`);
    } finally {
      setPhoneBusy(false);
    }
  };

  const handleVerifyPhoneOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setPhoneBusy(true);
    try {
      const { error } = await supabase.auth.verifyOtp({
        phone: phoneNumber.trim(),
        token: otpCode.trim(),
        type: 'sms',
      });
      if (error) {
        setErrorMessage(error.message);
        return;
      }
      await refreshProfile();
      router.push('/');
      router.refresh();
    } finally {
      setPhoneBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setErrorMessage('Chưa cấu hình kết nối Supabase (NEXT_PUBLIC_SUPABASE_URL / ANON_KEY).');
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
      router.push('/');
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:py-14">
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
        <p className="text-xs font-medium text-[var(--text-muted)]">
          Tài khoản học viên &amp; Quản trị viên
        </p>
        <h1 className="font-display mt-1.5 text-2xl font-bold text-[var(--text-ink)]">
          Đăng nhập
        </h1>
        <p className="mt-1.5 text-sm text-[var(--text-muted)]">
          Đăng nhập nhanh để đồng bộ tên trong Chat, Cộng đồng, Đánh giá và truy cập kho tài liệu
          PDF/MP3.
        </p>

        {user && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-xs">
            <span className="text-[var(--text-ink)]">
              Đã đăng nhập:{' '}
              <strong>{formatPublicDisplayName(profile?.full_name, user.email)}</strong>
            </span>
            <div className="flex items-center gap-2">
              {isOfficialAdminEmail(user.email) && profile?.role === 'admin' && (
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1 font-semibold text-[var(--accent-seal)] hover:underline"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Trang Quản trị</span>
                </Link>
              )}
              <Link href="/" className="font-semibold text-[var(--text-ink)] hover:underline">
                Về trang chủ →
              </Link>
            </div>
          </div>
        )}

        {!configured && (
          <div className="mt-4 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 text-xs text-[var(--text-muted)]">
            Chưa cấu hình biến môi trường Supabase. Vui lòng thiết lập để sử dụng đăng nhập.
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-[#B91C1C]/30 bg-[#FEF2F2] p-3 text-xs font-medium text-[#991B1B] dark:border-[#EF4444]/40 dark:bg-[#991B1B]/20 dark:text-[#FCA5A5]"
          >
            {errorMessage}
          </div>
        )}

        {statusMessage && (
          <div
            role="status"
            className="mt-4 rounded-lg border border-[#0F766E]/30 bg-[#F0FDFA] p-3 text-xs font-medium text-[#0F766E] dark:border-[#2DD4BF]/40 dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]"
          >
            {statusMessage}
          </div>
        )}

        {/* OAuth Quick Login Buttons (Google & Facebook active by default; Apple/Phone/Zalo controlled in Admin) */}
        <div className="mt-5 space-y-2.5">
          <button
            type="button"
            disabled={!configured || Boolean(oauthLoading)}
            onClick={() => void handleOAuthSignIn('google')}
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
            onClick={() => void handleOAuthSignIn('facebook')}
            className="flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 text-sm font-semibold text-[var(--text-ink)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-50 cursor-pointer"
          >
            <FacebookGlyph />
            <span>
              {oauthLoading === 'facebook'
                ? 'Đang chuyển tới Facebook...'
                : 'Tiếp tục với Facebook'}
            </span>
          </button>

          {settings.auth_enable_apple && (
            <button
              type="button"
              disabled={!configured || Boolean(oauthLoading)}
              onClick={() => void handleOAuthSignIn('apple')}
              className="flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 text-sm font-semibold text-[var(--text-ink)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-50 cursor-pointer"
            >
              <AppleGlyph />
              <span>
                {oauthLoading === 'apple' ? 'Đang chuyển tới Apple...' : 'Tiếp tục với Apple'}
              </span>
            </button>
          )}

          {settings.auth_enable_zalo && (
            <button
              type="button"
              disabled={!configured || Boolean(oauthLoading)}
              onClick={() => void handleOAuthSignIn('zalo')}
              className="flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 text-sm font-semibold text-[#0068FF] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-50 dark:text-[#60A5FA] cursor-pointer"
            >
              <span className="font-display text-sm font-bold">Z</span>
              <span>
                {oauthLoading === 'zalo' ? 'Đang chuyển tới Zalo...' : 'Tiếp tục với Zalo'}
              </span>
            </button>
          )}

          {settings.auth_enable_phone && (
            <div className="space-y-2">
              <button
                type="button"
                disabled={!configured}
                onClick={() => setShowPhoneBox((prev) => !prev)}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 text-sm font-semibold text-[var(--text-ink)] transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <Phone className="h-4 w-4 text-[var(--accent-seal)]" />
                <span>Đăng nhập bằng Số điện thoại (OTP SMS)</span>
              </button>

              {showPhoneBox && (
                <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 space-y-2.5">
                  {!otpSent ? (
                    <form onSubmit={handleSendPhoneOtp} className="space-y-2">
                      <label
                        htmlFor="phone-otp-input"
                        className="block text-xs font-semibold text-[var(--text-ink)]"
                      >
                        Số điện thoại (+84 hoặc 09...)
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          id="phone-otp-input"
                          type="tel"
                          required
                          value={phoneNumber}
                          onChange={(e) => setPhoneNumber(e.target.value)}
                          placeholder="0912345678"
                          className="min-h-[44px] flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-base text-[var(--text-ink)]"
                        />
                        <button
                          type="submit"
                          disabled={phoneBusy}
                          className="min-h-[44px] rounded-lg bg-[var(--accent-seal)] px-3 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                        >
                          {phoneBusy ? 'Đang gửi...' : 'Gửi mã'}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <form onSubmit={handleVerifyPhoneOtp} className="space-y-2">
                      <label
                        htmlFor="otp-code-input"
                        className="block text-xs font-semibold text-[var(--text-ink)]"
                      >
                        Nhập mã OTP 6 chữ số ({phoneNumber})
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          id="otp-code-input"
                          type="text"
                          inputMode="numeric"
                          required
                          maxLength={6}
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value)}
                          placeholder="123456"
                          className="font-mono-tabular min-h-[44px] flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-base text-[var(--text-ink)]"
                        />
                        <button
                          type="submit"
                          disabled={phoneBusy}
                          className="min-h-[44px] rounded-lg bg-[var(--accent-seal)] px-3 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                        >
                          {phoneBusy ? 'Đang kiểm tra...' : 'Xác nhận'}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setOtpSent(false);
                          setOtpCode('');
                        }}
                        className="text-[11px] font-medium text-[var(--text-muted)] hover:underline cursor-pointer"
                      >
                        Đổi số điện thoại khác
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Divider */}
        <div className="my-5 flex items-center gap-3 text-xs text-[var(--text-muted)]">
          <div className="h-px flex-1 bg-[var(--border-hairline)]" />
          <span>hoặc bằng Email &amp; Mật khẩu</span>
          <div className="h-px flex-1 bg-[var(--border-hairline)]" />
        </div>

        {/* Classic Email & Password Form (Preserves Admin /admin login & standard student accounts) */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-xs font-semibold text-[var(--text-ink)]">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="hocvien@example.com"
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-base text-[var(--text-ink)]"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-xs font-semibold text-[var(--text-ink)]">
              Mật khẩu
            </label>
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Nhập mật khẩu"
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-base text-[var(--text-ink)]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || !configured}
            className="min-h-[44px] w-full rounded-lg bg-[var(--accent-seal)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-seal-hover)] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Đang đăng nhập...' : 'Đăng nhập bằng Email'}
          </button>
        </form>

        <p className="mt-6 border-t border-[var(--border-hairline)] pt-4 text-center text-xs text-[var(--text-muted)]">
          Chưa có tài khoản?{' '}
          <Link href="/dang-ky" className="font-semibold text-[var(--accent-seal)] hover:underline">
            Đăng ký học viên mới
          </Link>
        </p>
      </div>
    </div>
  );
}
