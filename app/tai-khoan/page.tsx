'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, LogIn } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { ProfileAccountPanel } from '@/components/ProfileAccountPanel';
import { UserLearningDashboard } from '@/components/UserLearningDashboard';

export default function TaiKhoanPage() {
  const { user, loading } = useAuth();

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4AF37]/60 bg-[var(--bg-surface)] px-4 py-2 text-sm font-semibold text-[#0F294A] transition-colors hover:bg-[var(--bg-subtle)] dark:text-[#FAF8F5]"
        >
          <ArrowLeft className="h-4 w-4 text-[#D4AF37]" />
          <span>Quay lại trang chủ</span>
        </Link>
      </div>

      <header className="mb-6 border-b border-[var(--border-hairline)] pb-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#B45309] dark:text-[#D4AF37]">
          Hồ sơ &amp; Bảo mật tài khoản
        </p>
        <h1 className="font-display mt-1 text-2xl font-bold text-[var(--text-ink)] sm:text-3xl">
          Thông tin cá nhân
        </h1>
      </header>

      {loading ? (
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-sm text-[var(--text-muted)]">
          Đang tải thông tin tài khoản...
        </div>
      ) : !user ? (
        <div className="space-y-4 rounded-2xl border border-[#D4AF37]/45 bg-[var(--bg-surface)] p-6 text-center sm:p-8">
          <p className="text-sm leading-relaxed text-[var(--text-ink)]">
            Vui lòng đăng nhập để xem thông tin cá nhân, cập nhật tên hiển thị, ảnh đại diện và
            quản lý tài khoản của bạn.
          </p>
          <Link
            href="/dang-nhap"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/70 bg-[#0F294A] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0A1D36]"
          >
            <LogIn className="h-4 w-4 text-[#D4AF37]" />
            <span>Đăng nhập ngay</span>
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="rounded-2xl border border-[#D4AF37]/35 bg-[var(--bg-surface)] p-4 shadow-2xs sm:p-6">
            <ProfileAccountPanel mode="page" />
          </div>

          <UserLearningDashboard />
        </div>
      )}
    </div>
  );
}
