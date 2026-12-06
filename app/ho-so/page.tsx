'use client';

import React from 'react';
import Link from 'next/link';
import { LogIn } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { ProfileAccountPanel } from '@/components/ProfileAccountPanel';

export default function HoSoPage() {
  const { user, loading } = useAuth();

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
      <header className="mb-6 border-b border-[var(--border-hairline)] pb-4">
        <p className="text-xs font-medium text-[var(--text-muted)]">Tài khoản thành viên Hán Ngữ Studio</p>
        <h1 className="font-display mt-1 text-2xl font-bold text-[var(--text-ink)] sm:text-3xl">
          Trang cá nhân
        </h1>
      </header>

      {loading ? (
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-sm text-[var(--text-muted)]">
          Đang tải thông tin hồ sơ...
        </div>
      ) : !user ? (
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center space-y-4">
          <p className="text-sm text-[var(--text-ink)]">
            Vui lòng đăng nhập để xem và tùy chỉnh trang cá nhân, ảnh đại diện, ảnh bìa Hán Ngữ và
            biệt danh của bạn.
          </p>
          <Link
            href="/dang-nhap"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--accent-seal)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-seal-hover)]"
          >
            <LogIn className="h-4 w-4" />
            <span>Đăng nhập ngay</span>
          </Link>
        </div>
      ) : (
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-6">
          <ProfileAccountPanel mode="page" />
        </div>
      )}
    </div>
  );
}
