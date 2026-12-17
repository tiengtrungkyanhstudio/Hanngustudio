'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BookMarked,
  Compass,
  Crown,
  LogIn,
  ShieldCheck,
} from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import { ProfileAccountPanel } from '@/components/ProfileAccountPanel';
import { UserLearningDashboard } from '@/components/UserLearningDashboard';
import { useVipTheme } from '@/components/VipThemeProvider';

export default function TaiKhoanPage() {
  const { user, profile, loading } = useAuth();
  const { openPicker } = useVipTheme();
  const isAdmin = Boolean(user && isOfficialAdminEmail(user.email) && profile?.role === 'admin');

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-medium text-[#0F294A] transition-colors hover:border-[#D4AF37] dark:text-[#FAF8F5]"
        >
          <ArrowLeft className="h-4 w-4 text-[#D4AF37]" />
          <span>Trang chủ</span>
        </Link>

        <button
          type="button"
          onClick={openPicker}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#D4AF37]/60 bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[#0F294A] transition-colors hover:bg-[var(--bg-subtle)] dark:text-[#FAF8F5] cursor-pointer"
        >
          <Crown className="h-4 w-4 text-[#D4AF37]" />
          <span>Không gian &amp; Hệ màu VIP</span>
        </button>
      </div>

      <header className="mb-8 border-b border-[var(--border-hairline)] pb-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
          Cá nhân · Tiến độ &amp; Tài khoản
        </p>
        <h1 className="font-display mt-1 text-2xl font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-3xl">
          Không gian cá nhân
        </h1>
      </header>

      {/* Lối tắt nhanh trong mục Cá nhân */}
      <div className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Link
          href="/tai-lieu/luyen-tap-hsk1"
          className="flex items-start gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 transition-colors hover:border-[#D4AF37]"
        >
          <BookMarked className="mt-0.5 h-5 w-5 shrink-0 text-[#D4AF37]" />
          <div>
            <p className="text-sm font-semibold text-[#0F294A] dark:text-[#FAF8F5]">
              Sổ tay lỗi sai &amp; Lộ trình VIP
            </p>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Ôn lại các câu làm sai &amp; ngữ cảnh nghề nghiệp
            </p>
          </div>
        </Link>

        <Link
          href="/nhap-mon"
          className="flex items-start gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 transition-colors hover:border-[#D4AF37]"
        >
          <Compass className="mt-0.5 h-5 w-5 shrink-0 text-[#0F766E] dark:text-[#2DD4BF]" />
          <div>
            <p className="text-sm font-semibold text-[#0F294A] dark:text-[#FAF8F5]">
              Lộ trình Từ số 0
            </p>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Pinyin, 29 bài tập sửa liền &amp; 40 câu giao tiếp
            </p>
          </div>
        </Link>

        {isAdmin ? (
          <Link
            href="/admin"
            className="flex items-start gap-3 rounded-xl border border-[#D4AF37]/60 bg-[#0F294A] p-4 text-white transition-colors hover:bg-[#0A1D36]"
          >
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#D4AF37]" />
            <div>
              <p className="text-sm font-semibold text-[#FAF8F5]">Bảng Quản Trị Admin</p>
              <p className="mt-0.5 text-xs text-white/75">
                Quản lý bài giảng, học viên &amp; cấp VIP
              </p>
            </div>
          </Link>
        ) : (
          <Link
            href="/tai-lieu"
            className="flex items-start gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 transition-colors hover:border-[#D4AF37]"
          >
            <Crown className="mt-0.5 h-5 w-5 shrink-0 text-[#D4AF37]" />
            <div>
              <p className="text-sm font-semibold text-[#0F294A] dark:text-[#FAF8F5]">
                Kích hoạt &amp; Tài liệu VIP
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Nhập mã VIP, quản lý 5 thiết bị &amp; Cẩm nang HSK 1
              </p>
            </div>
          </Link>
        )}
      </div>

      {loading ? (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-sm text-[var(--text-muted)]">
          Đang tải thông tin tài khoản...
        </div>
      ) : !user ? (
        <div className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-center sm:p-10">
          <p className="text-sm leading-relaxed text-[var(--text-ink)]">
            Đăng nhập để lưu tiến độ học tập, sổ tay lỗi sai, tùy chỉnh Giao diện VIP và đồng bộ trên tối đa 5 thiết bị.
          </p>
          <Link
            href="/dang-nhap"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#0F294A] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0A1D36]"
          >
            <LogIn className="h-4 w-4 text-[#D4AF37]" />
            <span>Đăng nhập ngay</span>
          </Link>
        </div>
      ) : (
        <div className="space-y-8">
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
            <ProfileAccountPanel mode="page" />
          </div>

          <UserLearningDashboard />
        </div>
      )}
    </div>
  );
}
