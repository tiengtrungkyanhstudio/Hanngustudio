'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Crown, Menu, Mic, ShieldCheck, X } from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import { useSiteSettings } from '@/components/SiteSettingsProvider';
import { useVipTheme } from '@/components/VipThemeProvider';
import { formatPublicDisplayName } from '@/lib/contentFilter';
import { sanitizeAvatarUrl, sanitizeMediaUrl } from '@/lib/types';

export function TopNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile, loading, signOut } = useAuth();
  const { settings } = useSiteSettings();
  const { isStudioCustomized, openPicker } = useVipTheme();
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
    `whitespace-nowrap shrink-0 text-[13px] xl:text-sm font-medium transition-colors duration-150 ${
      active
        ? 'text-[var(--accent-seal)] underline decoration-[#D4AF37] decoration-2 underline-offset-4'
        : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
    }`;

  return (
    <header className="site-header sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/95 backdrop-blur-sm transition-colors duration-150">
      <div className="site-topbar-inner mx-auto flex min-h-[64px] w-full max-w-7xl items-center justify-between gap-3 px-4 lg:gap-4 lg:px-6">
        {/* Khối trái: Thương hiệu (stacked flex-col leading-tight, zero overlap) */}
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5 py-1.5 whitespace-nowrap"
        >
          {showLogo && safeLogoUrl && (
            <img
              src={safeLogoUrl}
              alt={`Logo ${settings.site_name}`}
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setFailedLogoUrl(safeLogoUrl)}
              className="h-8 w-8 rounded-md border border-[#D4AF37]/60 object-cover shrink-0"
            />
          )}
          <span className="flex flex-col leading-tight">
            <span className="font-display max-w-[150px] truncate text-base font-bold tracking-tight text-[var(--text-ink)] sm:max-w-[210px] lg:max-w-[180px] lg:text-lg xl:max-w-[260px]">
              {settings.site_name}
            </span>
            <span className="text-[11px] font-medium text-[#B45309] dark:text-[#D4AF37] whitespace-nowrap">
              by Kỳ Anh
            </span>
          </span>
        </Link>

        {/* Khối giữa: Danh sách mục học tập (Ẩn dưới 1024px, hiển thị tách bạch từ lg: 1024px+) */}
        <nav
          aria-label="Điều hướng chính"
          className="hidden lg:flex items-center gap-2.5 xl:gap-5"
        >
          <Link
            href="/"
            className={navLinkClass(pathname === '/' || pathname.startsWith('/bai-hoc'))}
          >
            Bài học
          </Link>
          <Link
            href="/ar-luyen-viet"
            data-track-type="button"
            data-track-key="/ar-luyen-viet"
            data-track-label="Viết AR"
            className={navLinkClass(pathname.startsWith('/ar-luyen-viet'))}
          >
            Viết AR
          </Link>
          <Link
            href="/flashcard"
            className={navLinkClass(pathname.startsWith('/flashcard'))}
          >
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
          <Link
            href="/tai-lieu"
            className={navLinkClass(pathname.startsWith('/tai-lieu'))}
          >
            Tài liệu
          </Link>
          <Link
            href="/cong-dong"
            className={navLinkClass(pathname.startsWith('/cong-dong'))}
          >
            Cộng đồng
          </Link>
        </nav>

        {/* Khối phải: Nút chức năng (AI Luyện Nói, Quản trị, Tài khoản / Đăng nhập, Menu <1024px) */}
        <div className="flex shrink-0 items-center gap-2 xl:gap-2.5">
          <button
            type="button"
            onClick={openPicker}
            aria-label="Mở bảng điều khiển Giao Diện VIP"
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isStudioCustomized
                ? 'border-[#D4AF37] bg-[#0F294A] text-[#FAF8F5]'
                : 'border-[#D4AF37]/75 bg-[var(--bg-surface)] text-[#0F294A] hover:bg-[#FAF8F5] dark:text-[#FAF8F5] dark:hover:bg-[var(--bg-subtle)]'
            }`}
          >
            <Crown className="h-3.5 w-3.5 text-[#D4AF37] shrink-0" />
            <span className="hidden sm:inline">Giao Diện VIP</span>
          </button>

          <Link
            href="/luyen-phat-am"
            data-track-type="button"
            data-track-key="/luyen-phat-am"
            data-track-label="AI Luyện Nói & Sửa Câu"
            className={`hidden lg:inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              pathname.startsWith('/luyen-phat-am')
                ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                : 'border-[#D4AF37]/75 bg-[var(--bg-surface)] text-[#0F294A] hover:bg-[#FAF8F5] dark:text-[#FAF8F5] dark:hover:bg-[var(--bg-subtle)]'
            }`}
          >
            <Mic className="h-3.5 w-3.5 text-[#D4AF37] shrink-0" />
            <span>AI Luyện Nói</span>
          </Link>

          {isAdmin && (
            <Link
              href="/admin"
              className={`hidden lg:inline-flex min-h-[38px] items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                pathname.startsWith('/admin')
                  ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                  : 'border-[#D4AF37]/50 bg-[var(--bg-surface)] text-[var(--accent-seal)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#D4AF37] shrink-0" />
              <span>Quản trị</span>
            </Link>
          )}

          {!loading && user ? (
            <Link
              href="/tai-khoan"
              aria-label="Mở trang Thông tin cá nhân"
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#D4AF37]/55 bg-[var(--bg-surface)] py-1 pl-1.5 pr-2.5 text-xs font-semibold text-[var(--text-ink)] transition-colors hover:bg-[var(--bg-subtle)] whitespace-nowrap shrink-0"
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
              <span className="max-w-[78px] truncate sm:max-w-[125px] lg:max-w-[82px] xl:max-w-[140px]">
                {studentDisplayName}
              </span>
            </Link>
          ) : (
            <Link
              href="/dang-nhap"
              className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[var(--accent-seal)] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-seal-hover)] whitespace-nowrap shrink-0 sm:px-4"
            >
              Đăng nhập
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Đóng menu' : 'Mở menu'}
            aria-expanded={mobileOpen}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-ink)] lg:hidden cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile & iPad Portrait Menu Drawer (< 1024px) */}
      {mobileOpen && (
        <div className="site-mobile-drawer border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-3 lg:hidden">
          <nav aria-label="Menu di động" className="flex flex-col gap-1">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]"
            >
              Bài học
            </Link>
            <Link
              href="/ar-luyen-viet"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]"
            >
              Viết AR (Luyện viết chữ Hán)
            </Link>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                openPicker();
              }}
              className="flex min-h-[44px] items-center gap-2 rounded-lg border border-[#D4AF37]/60 bg-[var(--bg-surface)] px-3 text-left text-sm font-semibold text-[#0F294A] dark:text-[#FAF8F5] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <Crown className="h-4 w-4 text-[#D4AF37] shrink-0" />
              <span>Giao Diện VIP (Hình nền &amp; Hệ màu)</span>
            </button>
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
              Flashcard
            </Link>
            <Link
              href="/luyen-tap"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]"
            >
              Luyện tập &amp; Thi thử HSK
            </Link>
            <Link
              href="/video-bai-giang"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]"
            >
              Video
            </Link>
            <Link
              href="/tai-lieu"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]"
            >
              Tài liệu
            </Link>
            <Link
              href="/cong-dong"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]"
            >
              Cộng đồng
            </Link>
            {isAdmin && (
              <Link
                href="/admin"
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[44px] items-center gap-2 rounded-lg px-3 text-sm font-semibold text-[var(--accent-seal)] hover:bg-[var(--bg-subtle)]"
              >
                <ShieldCheck className="h-4 w-4 text-[#D4AF37] shrink-0" />
                <span>Quản trị</span>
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
