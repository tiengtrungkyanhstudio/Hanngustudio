'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Menu, Mic, ShieldCheck, Users, X } from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import { useSiteSettings } from '@/components/SiteSettingsProvider';
import { useOnlinePresence } from '@/components/OnlinePresenceContext';
import { formatPublicDisplayName } from '@/lib/contentFilter';
import { sanitizeAvatarUrl, sanitizeMediaUrl } from '@/lib/types';

export function TopNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile, loading, signOut } = useAuth();
  const { settings } = useSiteSettings();
  const { onlineCount } = useOnlinePresence();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [failedLogoUrl, setFailedLogoUrl] = useState<string | null>(null);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);

  const isAdmin = Boolean(user && isOfficialAdminEmail(user.email) && profile?.role === 'admin');
  const safeLogoUrl = sanitizeMediaUrl(settings.logo_url);
  const showLogo = Boolean(safeLogoUrl && failedLogoUrl !== safeLogoUrl);
  const safeAvatarUrl = sanitizeAvatarUrl(profile?.avatar_url);
  const showAvatar = Boolean(safeAvatarUrl && failedAvatarUrl !== safeAvatarUrl);
  const studentDisplayName = formatPublicDisplayName(profile?.full_name, user?.email);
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
        ? 'text-[var(--accent-seal)] underline decoration-[#D4AF37] decoration-2 underline-offset-4'
        : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
    }`;

  return (
    <header className="site-header sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/95 backdrop-blur-sm transition-colors duration-150">
      <div className="site-topbar-inner mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 sm:gap-5 sm:px-6 lg:px-8">
        {/* Zone 1: Brand Wordmark + Compact Online Indicator */}
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <Link
            href="/"
            className="flex min-w-0 items-center gap-2 font-display text-base font-bold tracking-tight text-[var(--text-ink)] whitespace-nowrap shrink-0 sm:text-lg"
          >
            {showLogo && safeLogoUrl && (
              <img
                src={safeLogoUrl}
                alt={`Logo ${settings.site_name}`}
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setFailedLogoUrl(safeLogoUrl)}
                className="h-7 w-7 rounded-md border border-[#D4AF37]/60 object-cover shrink-0"
              />
            )}
            <span className="max-w-[155px] truncate sm:max-w-[220px]">{settings.site_name}</span>
          </Link>

          <span
            aria-label="Số người đang trực tuyến"
            title="Số học viên đang trực tuyến"
            className="inline-flex items-center gap-1 rounded-md border border-[#D4AF37]/40 bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-ink)] whitespace-nowrap shrink-0"
          >
            <Users className="h-3 w-3 text-[#0F766E] dark:text-[#2DD4BF]" />
            <span className="hidden lg:inline text-[var(--text-muted)]">Đang trực tuyến:</span>
            <strong className="font-mono-tabular">{onlineCount !== null ? onlineCount : 1}</strong>
          </span>
        </div>

        {/* Zone 2: Concise single-line desktop navigation links */}
        <nav aria-label="Điều hướng chính" className="hidden md:flex items-center gap-4 lg:gap-5">
          <Link href="/" className={navLinkClass(pathname === '/' || pathname.startsWith('/bai-hoc'))}>
            Bài học
          </Link>
          <Link href="/flashcard" className={navLinkClass(pathname.startsWith('/flashcard'))}>
            Flashcard
          </Link>
          <Link
            href="/luyen-tap"
            className={navLinkClass(
              pathname.startsWith('/luyen-tap') ||
                pathname.startsWith('/bai-tap') ||
                pathname.startsWith('/thi-thu')
            )}
          >
            Luyện tập
          </Link>
          <Link
            href="/video-bai-giang"
            className={navLinkClass(pathname.startsWith('/video-bai-giang'))}
          >
            Video
          </Link>
          <Link href="/tai-lieu" className={navLinkClass(pathname.startsWith('/tai-lieu'))}>
            Tài liệu
          </Link>
          <Link href="/cong-dong" className={navLinkClass(pathname.startsWith('/cong-dong'))}>
            Cộng đồng
          </Link>
          <Link
            href="/luyen-phat-am"
            data-track-type="button"
            data-track-key="/luyen-phat-am"
            data-track-label="AI Luyện Nói & Sửa Câu"
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              pathname.startsWith('/luyen-phat-am')
                ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                : 'border-[#D4AF37]/75 bg-[var(--bg-surface)] text-[#0F294A] hover:bg-[#FAF8F5] dark:text-[#FAF8F5] dark:hover:bg-[var(--bg-subtle)]'
            }`}
          >
            <Mic className="h-3.5 w-3.5 text-[#D4AF37] shrink-0" />
            <span>
              AI Luyện Nói<span className="hidden xl:inline"> &amp; Sửa Câu</span>
            </span>
          </Link>
          {isAdmin && (
            <Link href="/admin" className={navLinkClass(pathname.startsWith('/admin'))}>
              Quản trị
            </Link>
          )}
        </nav>

        {/* Zone 3: Single Primary Account Action + Mobile Menu Trigger */}
        <div className="flex items-center gap-2 shrink-0">
          {!loading && user ? (
            <Link
              href="/tai-khoan"
              aria-label="Mở trang Thông tin cá nhân"
              className="hidden md:inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#D4AF37]/55 bg-[var(--bg-surface)] py-1 pl-1.5 pr-3 text-xs font-semibold text-[var(--text-ink)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              {showAvatar && safeAvatarUrl ? (
                <img
                  src={safeAvatarUrl}
                  alt={`Ảnh đại diện ${studentDisplayName}`}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setFailedAvatarUrl(safeAvatarUrl)}
                  className="h-7 w-7 rounded-md object-cover shrink-0"
                />
              ) : (
                <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[var(--accent-seal)] text-[11px] font-bold text-white shrink-0">
                  {avatarInitial}
                </span>
              )}
              <span className="max-w-[120px] truncate lg:max-w-[150px]">
                {studentDisplayName}
              </span>
              {isAdmin && (
                <ShieldCheck
                  className="h-3.5 w-3.5 text-[#D4AF37] shrink-0"
                  aria-label="Quản trị viên"
                />
              )}
            </Link>
          ) : (
            <Link
              href="/dang-nhap"
              className="hidden md:inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[var(--accent-seal)] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-seal-hover)] whitespace-nowrap shrink-0"
            >
              Đăng nhập
            </Link>
          )}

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
              href="/ar-luyen-viet"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]"
            >
              AR Luyện Viết Chữ Hán
            </Link>
            <Link
              href="/luyen-phat-am"
              data-track-type="button"
              data-track-key="/luyen-phat-am"
              data-track-label="AI Luyện Nói & Sửa Câu"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center gap-2 rounded-lg border border-[#D4AF37]/60 bg-[var(--bg-surface)] px-3 text-sm font-semibold text-[#0F294A] dark:text-[#FAF8F5] hover:bg-[var(--bg-subtle)]"
            >
              <Mic className="h-4 w-4 text-[#D4AF37] shrink-0" />
              <span>AI Luyện Nói &amp; Sửa Câu</span>
            </Link>
            <Link
              href="/flashcard"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]"
            >
              Flashcard Từ Vựng
            </Link>
            <Link
              href="/luyen-tap"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]"
            >
              Luyện Tập &amp; Thi Thử HSK
            </Link>
            <Link
              href="/video-bai-giang"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]"
            >
              Video Bài Giảng
            </Link>
            <Link
              href="/tai-lieu"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]"
            >
              Kho tài liệu PDF &amp; MP3
            </Link>
            <Link
              href="/cong-dong"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]"
            >
              Cộng Đồng &amp; Đánh Giá
            </Link>
            {isAdmin && (
              <Link
                href="/admin"
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-semibold text-[var(--accent-seal)] hover:bg-[var(--bg-subtle)]"
              >
                Quản trị
              </Link>
            )}
            <div className="my-2 border-t border-[var(--border-hairline)]" />
            {user ? (
              <div className="flex flex-col gap-2 px-1 py-1">
                <Link
                  href="/tai-khoan"
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-[44px] w-full items-center gap-2.5 rounded-lg border border-[#D4AF37]/50 bg-[var(--bg-surface)] px-3 text-left text-sm font-semibold text-[var(--text-ink)]"
                >
                  {showAvatar && safeAvatarUrl ? (
                    <img
                      src={safeAvatarUrl}
                      alt={`Ảnh đại diện ${studentDisplayName}`}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={() => setFailedAvatarUrl(safeAvatarUrl)}
                      className="h-7 w-7 rounded-md object-cover shrink-0"
                    />
                  ) : (
                    <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[var(--accent-seal)] text-xs font-bold text-white shrink-0">
                      {avatarInitial}
                    </span>
                  )}
                  <span className="flex-1 truncate">{studentDisplayName}</span>
                  <span className="text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
                    Tài khoản
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-semibold text-[var(--text-ink)] cursor-pointer"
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
