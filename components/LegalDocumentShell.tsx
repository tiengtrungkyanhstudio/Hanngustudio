import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

interface LegalDocumentShellProps {
  activePath: '/chinh-sach-bao-mat' | '/dieu-khoan-su-dung' | '/xoa-du-lieu';
  title: string;
  subtitle: string;
  siteName: string;
  effectiveDate?: string;
  children: React.ReactNode;
}

const LEGAL_NAV = [
  { href: '/chinh-sach-bao-mat', label: 'Chính sách bảo mật' },
  { href: '/dieu-khoan-su-dung', label: 'Điều khoản sử dụng' },
  { href: '/xoa-du-lieu', label: 'Hướng dẫn xóa dữ liệu' },
] as const;

export function LegalDocumentShell({
  activePath,
  title,
  subtitle,
  siteName,
  effectiveDate = '05/12/2026',
  children,
}: LegalDocumentShellProps) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <div className="mb-6">
        <Link
          href="/"
          className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text-ink)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Quay lại trang chủ {siteName}</span>
        </Link>
      </div>

      <article className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-10">
        <header className="border-b border-[var(--border-hairline)] pb-6">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-muted)]">
            <span className="font-semibold text-[var(--accent-seal)]">{siteName}</span>
            <span aria-hidden="true">·</span>
            <span>Biên soạn &amp; sở hữu: Trương Đức Kỳ Anh (张德棋英)</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">Hiệu lực từ {effectiveDate}</span>
          </div>

          <h1 className="font-display mt-3 text-2xl font-bold leading-tight text-[var(--text-ink)] text-balance sm:text-3xl lg:text-4xl">
            {title}
          </h1>

          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
            {subtitle}
          </p>
        </header>

        <div className="mt-8 space-y-8 text-[15px] leading-relaxed text-[var(--text-ink)]">
          {children}
        </div>

        <nav
          aria-label="Các văn bản pháp lý liên quan"
          className="mt-10 border-t border-[var(--border-hairline)] pt-6"
        >
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Văn bản pháp lý của {siteName}:
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-sm">
            {LEGAL_NAV.map((item) => {
              const isActive = item.href === activePath;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`whitespace-nowrap shrink-0 transition-colors ${
                    isActive
                      ? 'font-semibold text-[var(--accent-seal)] underline underline-offset-4'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-ink)] hover:underline'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      </article>
    </div>
  );
}
