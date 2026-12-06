'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import { useAuth } from '@/components/AuthProvider';
import { ADMIN_EMAIL, validateDisplayName } from '@/lib/validation';

export default function SignUpPage() {
  const router = useRouter();
  const { configured, refreshProfile } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const cleanEmail = email.trim();
    const isAdminEmail = cleanEmail.toLowerCase() === ADMIN_EMAIL;
    const nameCheck = validateDisplayName(fullName, { isAdmin: isAdminEmail });
    if (!nameCheck.valid) {
      setErrorMessage(nameCheck.error || 'Tên hiển thị không hợp lệ.');
      return;
    }

    if (password.length < 6) {
      setErrorMessage('Mật khẩu phải có ít nhất 6 ký tự.');
      return;
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setErrorMessage('Chưa cấu hình kết nối Supabase (NEXT_PUBLIC_SUPABASE_URL / ANON_KEY).');
      return;
    }

    setSubmitting(true);
    try {
      const cleanName = nameCheck.normalized;

      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            full_name: cleanName,
          },
        },
      });

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      if (data.session && data.user) {
        await supabase.from('profiles').upsert(
          {
            id: data.user.id,
            email: cleanEmail,
            full_name: cleanName,
            role: isAdminEmail ? 'admin' : 'student',
          },
          { onConflict: 'id', ignoreDuplicates: true }
        );
        await refreshProfile();
        router.push('/tai-lieu');
        router.refresh();
        return;
      }

      setSuccessMessage(
        'Đăng ký thành công. Vui lòng kiểm tra hộp thư email để xác nhận tài khoản trước khi đăng nhập.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:py-16">
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8">
        <p className="text-xs font-medium text-[var(--text-muted)]">Gia nhập lớp học</p>
        <h1 className="font-display mt-1.5 text-2xl font-bold text-[var(--text-ink)]">
          Đăng ký tài khoản
        </h1>
        <p className="mt-1.5 text-sm text-[var(--text-muted)]">
          Tạo tài khoản học viên miễn phí để mở khóa kho tài liệu PDF và file luyện nghe MP3.
        </p>

        {!configured && (
          <div className="mt-4 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 text-xs text-[var(--text-muted)]">
            Chưa cấu hình biến môi trường Supabase. Vui lòng thiết lập để đăng ký.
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

        {successMessage && (
          <div
            role="status"
            className="mt-4 rounded-lg border border-[#0F766E]/30 bg-[#F0FDFA] p-3 text-xs font-medium text-[#0F766E] dark:border-[#2DD4BF]/40 dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]"
          >
            {successMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="full_name" className="block text-xs font-semibold text-[var(--text-ink)]">
              Họ và tên
            </label>
            <input
              id="full_name"
              type="text"
              required
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Nguyễn Văn A"
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-base text-[var(--text-ink)]"
            />
          </div>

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
              Mật khẩu (tối thiểu 6 ký tự)
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Tạo mật khẩu"
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-base text-[var(--text-ink)]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || !configured}
            className="min-h-[44px] w-full rounded-lg bg-[var(--accent-seal)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-seal-hover)] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Đang tạo tài khoản...' : 'Đăng ký học viên'}
          </button>
        </form>

        <p className="mt-6 border-t border-[var(--border-hairline)] pt-4 text-center text-xs text-[var(--text-muted)]">
          Đã có tài khoản?{' '}
          <Link href="/dang-nhap" className="font-semibold text-[var(--accent-seal)] hover:underline">
            Đăng nhập ngay
          </Link>
        </p>
      </div>
    </div>
  );
}
