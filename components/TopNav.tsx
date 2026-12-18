'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BookOpenCheck,
  Crown,
  HelpCircle,
  Search,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import { useSiteSettings } from '@/components/SiteSettingsProvider';
import { useVipTheme } from '@/components/VipThemeProvider';
import { formatPublicDisplayName } from '@/lib/contentFilter';
import { sanitizeAvatarUrl, sanitizeMediaUrl } from '@/lib/types';

interface PrimaryNavItem {
  key: string;
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  isActive: (pathname: string) => boolean;
}

const PRIMARY_NAV_ITEMS: readonly PrimaryNavItem[] = [
  {
    key: 'zero',
    label: 'Từ số 0',
    href: '/nhap-mon',
    icon: Sparkles,
    isActive: (p) => p.startsWith('/nhap-mon'),
  },
  {
    key: 'lookup',
    label: 'Tra cứu',
    href: '/tra-cuu',
    icon: Search,
    isActive: (p) => p.startsWith('/tra-cuu'),
  },
  {
    key: 'practice',
    label: 'Luyện tập',
    href: '/luyen-tap',
    icon: BookOpenCheck,
    isActive: (p) =>
      p.startsWith('/luyen-tap') ||
      p.startsWith('/luyen-tap-nddv') ||
      p.startsWith('/ghi-nho-hsk1') ||
      p.startsWith('/flashcard') ||
      p.startsWith('/luyen-phat-am') ||
      p.startsWith('/ar-luyen-viet') ||
      p.startsWith('/bai-tap') ||
      p.startsWith('/thi-thu'),
  },
  {
    key: 'vip-docs',
    label: 'Tài liệu VIP',
    href: '/tai-lieu',
    icon: Crown,
    isActive: (p) => p.startsWith('/tai-lieu'),
  },
  {
    key: 'account',
    label: 'Cá nhân',
    href: '/tai-khoan',
    icon: User,
    isActive: (p) =>
      p.startsWith('/tai-khoan') ||
      p.startsWith('/tai-lieu-cua-toi') ||
      p.startsWith('/admin'),
  },
];

export function TopNav() {
  const pathname = usePathname();
  const { user, profile, loading } = useAuth();
  const { settings } = useSiteSettings();
  const { isStudioCustomized, openPicker } = useVipTheme();
  const [failedLogoUrl, setFailedLogoUrl] = useState<string | null>(null);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);

  const isAdmin = Boolean(user && isOfficialAdminEmail(user.email) && profile?.role === 'admin');
  const safeLogoUrl = sanitizeMediaUrl(settings.logo_url);
  const showLogo = Boolean(safeLogoUrl && failedLogoUrl !== safeLogoUrl);
  const safeAvatarUrl = sanitizeAvatarUrl(profile?.avatar_url);
  const showAvatar = Boolean(safeAvatarUrl && failedAvatarUrl !== safeAvatarUrl);
  const studentDisplayName = formatPublicDisplayName(profile?.full_name, user?.email);
  const avatarInitial = studentDisplayName.trim().charAt(0).toUpperCase() || 'H';

  return (
    <>
      <header className="site-header sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/95 backdrop-blur-sm transition-colors duration-150">
        <div className="site-topbar-inner mx-auto flex min-h-[60px] w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          {/* Trái: Thương hiệu */}
          <Link href="/" className="flex shrink-0 items-center gap-2.5 py-1 whitespace-nowrap">
            {showLogo && safeLogoUrl && (
              <img
                src={safeLogoUrl}
                alt={`Logo ${settings.site_name}`}
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setFailedLogoUrl(safeLogoUrl)}
                className="h-8 w-8 rounded-lg object-cover shrink-0"
              />
            )}
            <span className="flex flex-col leading-tight">
              <span className="font-display max-w-[165px] truncate text-base font-bold tracking-tight text-[#0F294A] dark:text-[#FAF8F5] sm:max-w-[220px] sm:text-lg">
                {settings.site_name}
              </span>
              <span className="text-[11px] font-medium text-[#B45309] dark:text-[#D4AF37]">
                Từ số 0 → Vững HSK 1
              </span>
            </span>
          </Link>

          {/* Giữa: 5 mục điều hướng tinh gọn trên Desktop */}
          <nav aria-label="Điều hướng chính" className="hidden lg:flex items-center gap-7">
            {PRIMARY_NAV_ITEMS.map((item) => {
              const active = item.isActive(pathname);
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  className={`relative py-2 text-sm font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? 'text-[#0F294A] dark:text-[#D4AF37]'
                      : 'text-[var(--text-muted)] hover:text-[#0F294A] dark:hover:text-[#FAF8F5]'
                  }`}
                >
                  <span>{item.label}</span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[1px] h-0.5 rounded-full bg-[#D4AF37]"
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Phải: Hướng dẫn + Giao diện VIP + Admin (nếu có) + Tài khoản */}
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/huong-dan"
              aria-label="Video & Tài liệu hướng dẫn sử dụng web"
              title="Hướng dẫn sử dụng"
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                pathname.startsWith('/huong-dan')
                  ? 'border-[#D4AF37] bg-[#0F294A] text-[#FAF8F5]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[#0F294A] hover:border-[#D4AF37]/70 dark:text-[#FAF8F5]'
              }`}
            >
              <HelpCircle className="h-3.5 w-3.5 text-[#D4AF37] shrink-0" />
              <span className="hidden md:inline">Hướng dẫn</span>
            </Link>

            <button
              type="button"
              onClick={openPicker}
              aria-label="Mở bảng điều khiển Giao Diện VIP"
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isStudioCustomized
                  ? 'border-[#D4AF37] bg-[#0F294A] text-[#FAF8F5]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[#0F294A] hover:border-[#D4AF37]/70 dark:text-[#FAF8F5]'
              }`}
            >
              <Crown className="h-3.5 w-3.5 text-[#D4AF37] shrink-0" />
              <span className="hidden sm:inline">Giao Diện VIP</span>
            </button>

            {isAdmin && (
              <Link
                href="/admin"
                className={`hidden xl:inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  pathname.startsWith('/admin')
                    ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[#0F294A] hover:border-[#D4AF37]/70 dark:text-[#FAF8F5]'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[#D4AF37] shrink-0" />
                <span>Admin</span>
              </Link>
            )}

            {!loading && user ? (
              <Link
                href="/tai-khoan"
                aria-label="Mở trang Cá nhân"
                className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-1 pl-1.5 pr-2.5 text-xs font-semibold text-[var(--text-ink)] transition-colors hover:border-[#D4AF37]/70 whitespace-nowrap shrink-0"
              >
                {showAvatar && safeAvatarUrl ? (
                  <img
                    src={safeAvatarUrl}
                    alt={`Ảnh đại diện ${studentDisplayName}`}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => setFailedAvatarUrl(safeAvatarUrl)}
                    className="h-6 w-6 rounded-md object-cover shrink-0"
                  />
                ) : (
                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#0F294A] text-[11px] font-bold text-[#FAF8F5] shrink-0">
                    {avatarInitial}
                  </span>
                )}
                <span className="max-w-[84px] truncate sm:max-w-[130px]">
                  {studentDisplayName}
                </span>
              </Link>
            ) : (
              <Link
                href="/dang-nhap"
                className="inline-flex min-h-[38px] items-center justify-center rounded-lg bg-[#0F294A] px-3.5 py-1.5 text-xs font-semibold text-[#FAF8F5] transition-colors hover:bg-[#0A1D36] whitespace-nowrap shrink-0"
              >
                Đăng nhập
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Thanh Tab cố định dưới cùng dành cho Mobile & iPad (< 1024px) */}
      <nav
        aria-label="Điều hướng di động 5 mục"
        className="lg:hidden fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] no-print"
      >
        <div className="mx-auto grid h-16 max-w-2xl grid-cols-5 items-stretch">
          {PRIMARY_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.isActive(pathname);
            return (
              <Link
                key={`mob-${item.key}`}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`relative flex flex-col items-center justify-center gap-1 px-1 text-[11px] font-semibold transition-colors ${
                  active
                    ? 'text-[#0F294A] dark:text-[#D4AF37]'
                    : 'text-[var(--text-muted)] hover:text-[#0F294A] dark:hover:text-[#FAF8F5]'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 h-0.5 w-7 rounded-b-full bg-[#D4AF37]"
                  />
                )}
                <Icon
                  className={`h-5 w-5 shrink-0 ${
                    active ? 'text-[#D4AF37]' : ''
                  }`}
                />
                <span className="truncate max-w-full leading-none">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
