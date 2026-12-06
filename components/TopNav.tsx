'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { useSiteSettings } from '@/components/SiteSettingsProvider';
import { sanitizeMediaUrl } from '@/lib/types';

export function TopNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile, loading, signOut } = useAuth();
  const { settings } = useSiteSettings();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [failedLogoUrl, setFailedLogoUrl] = useState<string | null>(null);

  const isAdmin = profile?.role === 'admin';
  const safeLogoUrl = sanitizeMediaUrl(settings.logo_url);
  const showLogo = Boolean(safeLogoUrl && failedLogoUrl !== safeLogoUrl);

  const handleSignOut = async () => {
    await signOut();
    setMobileOpen(false);
    router.push('/');
    router.refresh();
  };

  const navLinkClass = (active: boolean) =>
    `whitespace-nowrap shrink-0 text-sm font-medium transition-colors duration-150 ${
      active
        ? 'text-[var(--accent-seal)] underline decoration-[var(--accent-seal)] underline-offset-4'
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
              className="h-6 w-6 rounded-md border border-[var(--border-hairline)] object-cover shrink-0 sm:h-7 sm:w-7"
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

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          {!loading && user ? (
            <div className="hidden md:flex items-center gap-3 lg:gap-4">
              <span className="max-w-[140px] truncate text-xs font-medium text-[var(--text-muted)] lg:max-w-[160px]">
                {profile?.full_name || user.email}
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                className="min-h-[36px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-ink)] transition-colors hover:bg-[var(--bg-subtle)] whitespace-nowrap shrink-0 cursor-pointer sm:min-h-[40px] sm:px-4 sm:py-2"
              >
                Đăng xuất
              </button>
            </div>
          ) : (
            <Link
              href="/dang-nhap"
              className="hidden md:inline-flex min-h-[36px] items-center justify-center rounded-lg bg-[var(--accent-seal)] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-seal-hover)] whitespace-nowrap shrink-0 sm:min-h-[40px] sm:px-4 sm:py-2"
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
              <div className="flex flex-col gap-2 px-3 py-1">
                <p className="truncate text-xs text-[var(--text-muted)]">
                  {profile?.full_name || user.email}
                </p>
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
                  className="flex min-h-[44px] items-center justify-center rounded-lg bg-[var(--accent-seal)] px-4 py-2 text-sm font-semibold text-white"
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
    </header>
  );
}
