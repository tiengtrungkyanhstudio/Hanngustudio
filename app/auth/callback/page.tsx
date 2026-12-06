'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import { getBrowserSupabaseClient } from '@/lib/supabase';

export default function OAuthCallbackPage() {
  const router = useRouter();
  const { refreshProfile } = useAuth();
  const [statusText, setStatusText] = useState('Đang hoàn tất xác thực tài khoản...');
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const finalizeOAuth = async () => {
      const supabase = getBrowserSupabaseClient();
      if (!supabase) {
        if (active) setErrorText('Chưa cấu hình kết nối Supabase.');
        return;
      }

      try {
        const searchParams = new URLSearchParams(window.location.search);
        const oauthError = searchParams.get('error_description') || searchParams.get('error');
        if (oauthError) {
          if (active) setErrorText(`Đăng nhập không thành công: ${oauthError}`);
          return;
        }

        const code = searchParams.get('code');
        if (code) {
          const { error: exchangeErr } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeErr) {
            if (active) setErrorText(exchangeErr.message);
            return;
          }
        }

        // Wait briefly for hash fragment session detection if implicit flow
        let session = (await supabase.auth.getSession()).data.session;
        if (!session) {
          await new Promise((resolve) => setTimeout(resolve, 400));
          session = (await supabase.auth.getSession()).data.session;
        }

        if (!session?.user) {
          if (active) {
            setErrorText('Không nhận được phiên đăng nhập từ nhà cung cấp.');
          }
          return;
        }

        const authUser = session.user;
        const meta = (authUser.user_metadata ?? {}) as Record<string, unknown>;
        const metaName =
          (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
          (typeof meta.name === 'string' && meta.name.trim()) ||
          authUser.email?.split('@')[0] ||
          'Học viên';

        // Ensure student profile exists without overwriting any existing admin role
        try {
          await supabase.from('profiles').upsert(
            {
              id: authUser.id,
              email: authUser.email ?? null,
              full_name: metaName,
              role: 'student',
            },
            { onConflict: 'id', ignoreDuplicates: true }
          );
        } catch {
          // Ignore if profiles table RLS handles creation via DB trigger
        }

        if (window.opener && !window.opener.closed) {
          try {
            window.opener.postMessage(
              {
                type: 'HANNGU_OAUTH_SUCCESS',
                access_token: session.access_token,
                refresh_token: session.refresh_token,
              },
              window.location.origin
            );
            if (active) {
              setStatusText('Đăng nhập thành công! Cửa sổ sẽ tự động đóng...');
            }
            window.close();
            return;
          } catch {
            // Fall through to standard redirect if postMessage fails
          }
        }

        await refreshProfile();
        if (!active) return;
        setStatusText('Đăng nhập thành công! Đang chuyển về trang chủ...');
        router.replace('/');
        router.refresh();
      } catch (err) {
        if (active) {
          setErrorText(
            err instanceof Error ? err.message : 'Có lỗi xảy ra khi hoàn tất đăng nhập.'
          );
        }
      }
    };

    void finalizeOAuth();
    return () => {
      active = false;
    };
  }, [refreshProfile, router]);

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center">
        <h1 className="font-display text-xl font-bold text-[var(--text-ink)]">
          Xác thực đăng nhập
        </h1>
        {errorText ? (
          <div className="mt-4 space-y-4">
            <p className="rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] p-3 text-xs font-medium text-[#991B1B] dark:border-[#EF4444]/40 dark:bg-[#991B1B]/20 dark:text-[#FCA5A5]">
              {errorText}
            </p>
            <Link
              href="/dang-nhap"
              className="inline-flex min-h-[42px] items-center justify-center rounded-xl bg-[var(--accent-seal)] px-4 text-xs font-semibold text-white"
            >
              Quay lại trang Đăng nhập
            </Link>
          </div>
        ) : (
          <p className="mt-3 text-sm text-[var(--text-muted)]">{statusText}</p>
        )}
      </div>
    </div>
  );
}
