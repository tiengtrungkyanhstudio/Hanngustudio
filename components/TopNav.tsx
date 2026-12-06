'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronDown, Menu, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { useSiteSettings } from '@/components/SiteSettingsProvider';
import { ProfileModal } from '@/components/ProfileModal';
import { sanitizeMediaUrl } from '@/lib/types';
import { getPublicDisplayName, isAdminUser } from '@/lib/validation';

export function TopNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile, loading, signOut } = useAuth();
  const { settings } = useSiteSettings();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [failedLogoUrl, setFailedLogoUrl] = useState<string | null>(null);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);

  const isAdmin = isAdminUser(profile, user);
  const safeLogoUrl = sanitizeMediaUrl(settings.logo_url);
  const showLogo = Boolean(safeLogoUrl && failedLogoUrl !== safeLogoUrl);
  const safeAvatarUrl = sanitizeMediaUrl(profile?.avatar_url);
  const showAvatar = Boolean(safeAvatarUrl && failedAvatarUrl !== safeAvatarUrl);
  const studentDisplayName = getPublicDisplayName(profile, user);
  const avatarInitial = studentDisplayName.trim().charAt(0).toUpperCase() || 'H';

  const handleSignOut = async () => {
    await signOut();
    setMobileOpen(false);
    router.push('/');
    router.refresh();
  };

  const navLinkClass = (active: boolean) =>
    `whitespace-nowrap shrink-0 text-sm font-medium transition-colors duration-150 ${
      active
        ? 'font-semibold text-[var(--accent-seal)] underline decoration-[var(--accent-gold)] decoration-2 underline-offset-4'
        : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
    }`;

  return (
    <header className="site-header sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/95 backdrop-blur-sm transition-colors duration-150">
      <div className="site-topbar-inner mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 sm:gap-8 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line Brand Wordmark + Optional Logo */}
        <Link
          href="/"
          className="flex items-center gap-2 font-display text-base font-bold tracking-tight text-[var(--text-ink)] whitespace-nowrap shrink-0 sm:text-lg"
        >
          {showLogo && safeLogoUrl && (
            <img
              src={safeLogoUrl}
              alt={`Logo ${settings.site_name}`}
              referrerPolicy="no-referrer"
              onError={() => setFailedLogoUrl(safeLogoUrl)}
              className="h-6 w-6 rounded-md border border-[var(--accent-gold)]/50 object-cover shrink-0 sm:h-7 sm:w-7"
            />
          )}
          <span className="max-w-[180px] truncate sm:max-w-none">{settings.site_name}</span>
        </Link>

        {/* Zone 2: Concise single-line navigation links */}
        <nav aria-label="Điều hướng chính" className="hidden md:flex items-center gap-4 lg:gap-5">
          <Link href="/" className={navLinkClass(pathname === '/' || pathname.startsWith('/bai-hoc'))}>
            Bài học
          </Link>
          <Link href="/bai-tap" className={navLinkClass(pathname.startsWith('/bai-tap'))}>
            Bài Tập
          </Link>
          <Link href="/tai-lieu" className={navLinkClass(pathname.startsWith('/tai-lieu'))}>
            Tài liệu
          </Link>
          <Link href="/thi-thu" className={navLinkClass(pathname.startsWith('/thi-thu'))}>
            Thi thử
          </Link>
          <Link href="/cong-dong" className={navLinkClass(pathname.startsWith('/cong-dong'))}>
            Cộng đồng
          </Link>
          {isAdmin && (
            <Link href="/admin" className={navLinkClass(pathname.startsWith('/admin'))}>
              Quản trị
            </Link>
          )}
          {!user && !loading && (
            <Link href="/dang-ky" className={navLinkClass(pathname.startsWith('/dang-ky'))}>
              Đăng ký
            </Link>
          )}
        </nav>

        {/* Zone 3: Single Primary Action (Login CTA or Student Avatar + Name -> Profile Modal) */}
        <div className="flex items-center gap-2.5 shrink-0">
          {!loading && user ? (
            <button
              type="button"
              onClick={() => setProfileModalOpen(true)}
              aria-label="Mở bảng Hồ sơ cá nhân"
              className="hidden md:inline-flex min-h-[38px] items-center gap-2 rounded-full border border-[var(--accent-gold)]/55 bg-[var(--bg-surface)] py-1 pl-1.5 pr-3 text-xs font-semibold text-[var(--text-ink)] shadow-2xs transition-colors hover:border-[var(--accent-gold)] hover:bg-[var(--bg-subtle)] cursor-pointer sm:min-h-[40px]"
            >
              {showAvatar && safeAvatarUrl ? (
                <img
                  src={safeAvatarUrl}
                  alt={`Ảnh đại diện ${studentDisplayName}`}
                  referrerPolicy="no-referrer"
                  onError={() => setFailedAvatarUrl(safeAvatarUrl)}
                  className="h-7 w-7 rounded-full object-cover ring-1 ring-[var(--accent-gold)]/60 shrink-0"
                />
              ) : (
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--accent-seal)] text-[11px] font-bold text-white ring-1 ring-[var(--accent-gold)]/60 shrink-0">
                  {avatarInitial}
                </span>
              )}
              <span className="max-w-[130px] truncate lg:max-w-[160px]">
                {studentDisplayName}
              </span>
              {isAdmin && (
                <span className="inline-flex items-center gap-0.5 rounded-full border border-[var(--accent-gold)]/60 bg-[var(--accent-gold)]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#B45309] dark:text-[#FBBF24] shrink-0">
                  <ShieldCheck className="h-2.5 w-2.5" />
                  <span>QTV</span>
                </span>
              )}
              <ChevronDown className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
            </button>
          ) : (
            <Link
              href="/dang-nhap"
              className="hidden md:inline-flex min-h-[36px] items-center justify-center rounded-lg border border-[var(--accent-gold)]/45 bg-[var(--accent-seal)] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-seal-hover)] whitespace-nowrap shrink-0 sm:min-h-[40px] sm:px-4 sm:py-2"
            >
              Đăng nhập
            </Link>
          )}

          {/* Mobile portrait/narrow-landscape drawer trigger */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Đóng menu' : 'Mở menu'}
            aria-expanded={mobileOpen}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-ink)] md:hidden cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileOpen && (
        <div className="site-mobile-drawer border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-3 md:hidden">
          <nav aria-label="Menu di động" className="flex flex-col gap-1">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]"
            >
              Bài học HSK
            </Link>
            <Link
              href="/bai-tap"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]"
            >
              Bài Tập tương tác
            </Link>
            <Link
              href="/tai-lieu"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]"
            >
              Kho tài liệu PDF & MP3
            </Link>
            <Link
              href="/thi-thu"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]"
            >
              Thi thử HSK 3.0
            </Link>
            <Link
              href="/cong-dong"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]"
            >
              Cộng đồng học viên
            </Link>
            {isAdmin && (
              <Link
                href="/admin"
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-semibold text-[var(--accent-seal)] hover:bg-[var(--bg-subtle)]"
              >
                Quản trị nội dung
              </Link>
            )}
            <div className="my-2 border-t border-[var(--border-hairline)]" />
            {user ? (
              <div className="flex flex-col gap-2 px-1 py-1">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    setProfileModalOpen(true);
                  }}
                  className="flex min-h-[44px] w-full items-center gap-2.5 rounded-lg border border-[var(--accent-gold)]/50 bg-[var(--bg-surface)] px-3 text-left text-sm font-semibold text-[var(--text-ink)]"
                >
                  {showAvatar && safeAvatarUrl ? (
                    <img
                      src={safeAvatarUrl}
                      alt={`Ảnh đại diện ${studentDisplayName}`}
                      referrerPolicy="no-referrer"
                      onError={() => setFailedAvatarUrl(safeAvatarUrl)}
                      className="h-7 w-7 rounded-full object-cover ring-1 ring-[var(--accent-gold)]/60 shrink-0"
                    />
                  ) : (
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--accent-seal)] text-xs font-bold text-white ring-1 ring-[var(--accent-gold)]/60 shrink-0">
                      {avatarInitial}
                    </span>
                  )}
                  <span className="flex-1 truncate">{studentDisplayName}</span>
                  {isAdmin && (
                    <span className="inline-flex items-center gap-0.5 rounded-full border border-[var(--accent-gold)]/60 bg-[var(--accent-gold)]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#B45309] dark:text-[#FBBF24]">
                      Quản trị viên
                    </span>
                  )}
                  <span className="text-xs font-medium text-[var(--accent-seal)]">Hồ sơ</span>
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-semibold text-[var(--text-ink)]"
                >
                  Đăng xuất
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2 pt-1">
                <Link
                  href="/dang-nhap"
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-[44px] items-center justify-center rounded-lg border border-[var(--accent-gold)]/45 bg-[var(--accent-seal)] px-4 py-2 text-sm font-semibold text-white"
                >
                  Đăng nhập
                </Link>
                <Link
                  href="/dang-ky"
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-[44px] items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-semibold text-[var(--text-ink)]"
                >
                  Tạo tài khoản học viên
                </Link>
              </div>
            )}
          </nav>
        </div>
      )}

      <ProfileModal open={profileModalOpen} onClose={() => setProfileModalOpen(false)} />
    </header>
  );
}
