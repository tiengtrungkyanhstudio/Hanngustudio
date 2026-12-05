'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import { useAuth } from '@/components/AuthProvider';

export default function SignInPage() {
  const router = useRouter();
  const { configured, refreshProfile } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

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
      router.push('/tai-lieu');
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:py-16">
      <div className="rounded-2xl border border-[#E5E0D8] bg-white p-6 sm:p-8">
        <p className="text-xs font-medium text-[#57534E]">Tài khoản học viên</p>
        <h1 className="font-display mt-1.5 text-2xl font-bold text-[#1C1917]">
          Đăng nhập
        </h1>
        <p className="mt-1.5 text-sm text-[#57534E]">
          Đăng nhập để truy cập kho tài liệu PDF, Audio MP3 và theo dõi bài học.
        </p>

        {!configured && (
          <div className="mt-4 rounded-lg border border-[#E5E0D8] bg-[#F3F1EC] p-3 text-xs text-[#57534E]">
            Chưa cấu hình biến môi trường Supabase. Vui lòng thiết lập để sử dụng đăng nhập.
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-[#B91C1C]/30 bg-[#FEF2F2] p-3 text-xs font-medium text-[#991B1B]"
          >
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="email" className="block text-xs font-semibold text-[#1C1917]">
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
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] px-3.5 text-sm text-[#1C1917]"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-xs font-semibold text-[#1C1917]">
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
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] px-3.5 text-sm text-[#1C1917]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || !configured}
            className="min-h-[44px] w-full rounded-lg bg-[#B91C1C] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#991B1B] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
          </button>
        </form>

        <p className="mt-6 border-t border-[#E5E0D8] pt-4 text-center text-xs text-[#57534E]">
          Chưa có tài khoản?{' '}
          <Link href="/dang-ky" className="font-semibold text-[#B91C1C] hover:underline">
            Đăng ký học viên mới
          </Link>
        </p>
      </div>
    </div>
  );
}
