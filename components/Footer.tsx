'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import {
  CreditCard,
  Eye,
  Feather,
  FileCheck2,
  Lock,
  Mail,
  MapPin,
  MessageSquarePlus,
  RefreshCw,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useSiteSettings } from '@/components/SiteSettingsProvider';
import { useOnlinePresence } from '@/components/OnlinePresenceContext';
import { ReviewModal } from '@/components/ReviewModal';

type FooterPolicyKey = 'payment' | 'delivery' | 'refund' | 'privacy';

const POLICY_DETAILS: Record<
  FooterPolicyKey,
  {
    title: string;
    subtitle: string;
    paragraphs: string[];
  }
> = {
  payment: {
    title: 'Chính sách thanh toán',
    subtitle: 'Minh bạch giá trọn gói VNĐ · Thanh toán VietQR hoặc Mã kích hoạt chính thức',
    paragraphs: [
      'Niêm yết giá trọn gói bằng Việt Nam Đồng (VNĐ), không thu thêm phụ phí.',
      'Hỗ trợ thanh toán qua chuyển khoản ngân hàng VietQR hoặc kích hoạt bằng Mã học viên/Mã nhóm chính thức.',
      'Hán Ngữ Studio không thu thập hay lưu trữ thông tin thẻ và tài khoản ngân hàng của người học.',
    ],
  },
  delivery: {
    title: 'Chính sách giao nhận sản phẩm số',
    subtitle: 'Quyền truy cập trực tuyến Cẩm nang E-book tương tác & Phòng luyện tập web',
    paragraphs: [
      'Sản phẩm cung cấp là quyền truy cập trực tuyến vào Cẩm nang E-book tương tác (/tai-lieu/cam-nang-hsk1) và Phòng luyện tập thực chiến (/tai-lieu/luyen-tap-hsk1) gắn liền với tài khoản đăng nhập trên web (không giao sách giấy vật lý và không gửi file tải rời).',
      'Quyền truy cập được mở khóa tự động trong vòng 5 – 30 giây sau khi xác nhận thanh toán hoặc nhập mã kích hoạt; trường hợp cần hỗ trợ đối soát thủ công sẽ được xử lý tối đa trong 24 giờ qua email truongduckyanh@gmail.com.',
    ],
  },
  refund: {
    title: 'Chính sách hoàn tiền & Cam kết duy trì',
    subtitle: 'Bảo vệ quyền lợi học viên & Cam kết vận hành ổn định lâu dài',
    paragraphs: [
      'Do đặc thù sản phẩm nội dung số trực tuyến, hệ thống không áp dụng hoàn tiền sau khi tài khoản đã kích hoạt mở khóa và truy cập vào nội dung E-book hoặc Phòng luyện tập.',
      'Hán Ngữ Studio cam kết hoàn tiền 100% trong vòng 24 giờ nếu phát sinh lỗi kỹ thuật từ hệ thống khiến học viên không thể truy cập học liệu hoặc chuyển khoản nhầm/trùng giao dịch; đồng thời cam kết duy trì nền tảng hoạt động ổn định lâu dài tương ứng với quyền lợi "Mở khóa trọn đời".',
    ],
  },
  privacy: {
    title: 'Chính sách bảo mật & Quy định thiết bị',
    subtitle: 'Bảo vệ dữ liệu cá nhân & Giới hạn tối đa 5 thiết bị/tài khoản',
    paragraphs: [
      'Chỉ thu thập Email, Tên hiển thị và mã định danh trình duyệt (áp dụng giới hạn tối đa 5 thiết bị đăng nhập trên mỗi tài khoản nhằm bảo vệ bản quyền học liệu) để cấp quyền học tập và lưu lịch sử cá nhân.',
      'Tuyệt đối không bán, trao đổi hay chia sẻ dữ liệu cá nhân của học viên cho bên thứ ba.',
    ],
  },
};

export function Footer() {
  const { settings } = useSiteSettings();
  const { onlineCount, totalViews } = useOnlinePresence();
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [activePolicy, setActivePolicy] = useState<FooterPolicyKey | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!activePolicy) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActivePolicy(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activePolicy]);

  const showAuthorNote =
    Boolean(settings.author_note_visible) &&
    settings.author_note_content.trim().length > 0;

  const activePolicyData = activePolicy ? POLICY_DETAILS[activePolicy] : null;

  return (
    <>
      {showAuthorNote && (
        <section
          aria-label={settings.author_note_title || 'Lời nói của tác giả'}
          className="border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] transition-colors duration-150"
        >
          <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
            <article className="rounded-2xl border border-[#D4AF37]/65 bg-[#FAF8F5] p-6 shadow-2xs dark:border-[#D4AF37]/45 dark:bg-[#171A21] sm:p-8">
              <header className="flex items-center gap-3.5 border-b border-[#D4AF37]/25 pb-4">
                <span
                  aria-hidden="true"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/60 bg-[#0F294A] text-[#D4AF37]"
                >
                  <Feather className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#9A7B16] dark:text-[#D4AF37]">
                    Tâm thư gửi học viên
                  </p>
                  <h2 className="font-display mt-0.5 text-lg font-bold tracking-tight text-[#0F294A] dark:text-[#FAF8F5] sm:text-xl">
                    {settings.author_note_title || 'Lời nói của tác giả'}
                  </h2>
                </div>
              </header>

              <div className="mt-4 whitespace-pre-line text-sm leading-relaxed text-[#1E293B] dark:text-[#E2E8F0] sm:text-[15px] sm:leading-7">
                {settings.author_note_content}
              </div>

              <p className="mt-5 text-right font-display text-sm font-semibold italic text-[#0F294A] dark:text-[#D4AF37]">
                — Trương Đức Kỳ Anh (张德棋英)
              </p>
            </article>
          </div>
        </section>
      )}

      <footer className="site-safe-footer border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] pt-6 transition-colors duration-150">
        <div className="mx-auto max-w-7xl space-y-3 px-4 text-center sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-ink)]">
              <Users className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#2DD4BF]" />
              <span>
                Đang online:{' '}
                <strong className="font-mono-tabular">
                  {onlineCount !== null ? onlineCount : 1}
                </strong>
              </span>
            </span>

            <span aria-hidden="true" className="text-[var(--border-hairline)]">
              |
            </span>

            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-ink)]">
              <Eye className="h-3.5 w-3.5 text-[#B45309] dark:text-[#FBBF24]" />
              <span>
                Tổng lượt truy cập:{' '}
                <strong className="font-mono-tabular">
                  {totalViews !== null ? totalViews.toLocaleString('vi-VN') : '—'}
                </strong>
              </span>
            </span>

            <span aria-hidden="true" className="text-[var(--border-hairline)]">
              |
            </span>

            <button
              type="button"
              onClick={() => setReviewModalOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--accent-gold)]/45 bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-ink)] transition-colors hover:border-[var(--accent-gold)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <MessageSquarePlus className="h-3.5 w-3.5 text-[var(--accent-seal)]" />
              <span>Đánh giá &amp; Góp ý</span>
            </button>
          </div>

          <div className="mx-auto max-w-4xl rounded-xl border border-[#D4AF37]/40 bg-[var(--bg-surface)] px-4 py-2.5 text-[11px] leading-relaxed text-[var(--text-muted)] sm:text-xs">
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
              <span>
                Nền tảng: <strong className="text-[#0F294A] dark:text-[#FAF8F5]">Hán Ngữ Studio</strong>
              </span>
              <span aria-hidden="true" className="text-[var(--border-hairline)]">
                ·
              </span>
              <span>
                Chủ sở hữu / Quản lý nội dung:{' '}
                <strong className="text-[#0F294A] dark:text-[#FAF8F5]">Trương Đức Kỳ Anh</strong>
              </span>
              <span aria-hidden="true" className="text-[var(--border-hairline)]">
                ·
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3 text-[#D4AF37]" />
                <span>
                  Khu vực hoạt động:{' '}
                  <strong className="text-[#0F294A] dark:text-[#FAF8F5]">
                    TP. Hồ Chí Minh, Việt Nam
                  </strong>
                </span>
              </span>
              <span aria-hidden="true" className="text-[var(--border-hairline)]">
                ·
              </span>
              <span className="inline-flex items-center gap-1">
                <Mail className="h-3 w-3 text-[#D4AF37]" />
                <span>Email hỗ trợ &amp; khiếu nại:</span>{' '}
                <a
                  href="mailto:truongduckyanh@gmail.com"
                  className="font-semibold text-[#0F294A] underline hover:text-[#B45309] dark:text-[#D4AF37]"
                >
                  truongduckyanh@gmail.com
                </a>
              </span>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
            {settings.footer_text}
          </p>

          <nav
            aria-label="Thông tin pháp lý và giao dịch"
            className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1.5 text-[11px] text-[var(--text-muted)] sm:text-xs"
          >
            <button
              type="button"
              onClick={() => setActivePolicy('payment')}
              className="whitespace-nowrap font-medium text-[#0F294A] transition-colors hover:text-[#B45309] hover:underline dark:text-[#D4AF37] cursor-pointer"
            >
              Chính sách thanh toán
            </button>
            <span aria-hidden="true" className="text-[var(--border-hairline)]">
              ·
            </span>
            <button
              type="button"
              onClick={() => setActivePolicy('delivery')}
              className="whitespace-nowrap font-medium text-[#0F294A] transition-colors hover:text-[#B45309] hover:underline dark:text-[#D4AF37] cursor-pointer"
            >
              Chính sách giao nhận sản phẩm số
            </button>
            <span aria-hidden="true" className="text-[var(--border-hairline)]">
              ·
            </span>
            <button
              type="button"
              onClick={() => setActivePolicy('refund')}
              className="whitespace-nowrap font-medium text-[#0F294A] transition-colors hover:text-[#B45309] hover:underline dark:text-[#D4AF37] cursor-pointer"
            >
              Chính sách hoàn tiền &amp; Cam kết duy trì
            </button>
            <span aria-hidden="true" className="text-[var(--border-hairline)]">
              ·
            </span>
            <button
              type="button"
              onClick={() => setActivePolicy('privacy')}
              className="whitespace-nowrap font-medium text-[#0F294A] transition-colors hover:text-[#B45309] hover:underline dark:text-[#D4AF37] cursor-pointer"
            >
              Chính sách bảo mật &amp; Quy định thiết bị
            </button>
            <span aria-hidden="true" className="text-[var(--border-hairline)]">
              ·
            </span>
            <Link
              href="/dieu-khoan-su-dung"
              className="whitespace-nowrap transition-colors hover:text-[var(--text-ink)] hover:underline"
            >
              Điều khoản sử dụng
            </Link>
            <span aria-hidden="true" className="text-[var(--border-hairline)]">
              ·
            </span>
            <Link
              href="/xoa-du-lieu"
              className="whitespace-nowrap transition-colors hover:text-[var(--text-ink)] hover:underline"
            >
              Hướng dẫn xóa dữ liệu
            </Link>
          </nav>
        </div>
      </footer>

      <ReviewModal open={reviewModalOpen} onClose={() => setReviewModalOpen(false)} />

      {mounted &&
        activePolicyData &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="footer-policy-title"
            style={{ zIndex: 10000 }}
            className="fixed inset-0 z-[10000] flex items-start justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-xs sm:items-center"
            onClick={() => setActivePolicy(null)}
          >
            <div
              className="my-auto w-full max-w-lg max-h-[85dvh] overflow-y-auto rounded-2xl border border-[#D4AF37]/65 bg-[var(--bg-surface)] shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[#0F294A] px-5 py-4 text-white">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/60 bg-white/10 text-[#D4AF37]">
                    {activePolicy === 'payment' ? (
                      <CreditCard className="h-4 w-4" />
                    ) : activePolicy === 'delivery' ? (
                      <FileCheck2 className="h-4 w-4" />
                    ) : activePolicy === 'refund' ? (
                      <RefreshCw className="h-4 w-4" />
                    ) : (
                      <Lock className="h-4 w-4" />
                    )}
                  </span>
                  <div>
                    <h2
                      id="footer-policy-title"
                      className="font-display text-base font-bold text-[#FAF8F5]"
                    >
                      {activePolicyData.title}
                    </h2>
                    <p className="text-[11px] text-[#D4AF37]">{activePolicyData.subtitle}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setActivePolicy(null)}
                  aria-label="Đóng cửa sổ chính sách"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4AF37]/45 bg-white/10 text-[#FAF8F5] hover:bg-white/20 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-4 p-5 text-xs leading-relaxed text-[var(--text-ink)] sm:text-sm">
                {activePolicyData.paragraphs.map((p) => (
                  <p key={p}>{p}</p>
                ))}

                {activePolicy === 'privacy' && (
                  <p className="text-xs text-[var(--text-muted)]">
                    Xem thêm toàn văn{' '}
                    <Link
                      href="/chinh-sach-bao-mat"
                      onClick={() => setActivePolicy(null)}
                      className="font-semibold text-[#0F294A] underline hover:text-[#B45309] dark:text-[#D4AF37]"
                    >
                      Trang Chính sách bảo mật chi tiết
                    </Link>
                    .
                  </p>
                )}

                <div className="rounded-xl border border-[#D4AF37]/50 bg-[#FAF8F5] p-4 dark:bg-[#171A21]">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-[#0F294A] dark:text-[#D4AF37]">
                    <ShieldCheck className="h-4 w-4 text-[#D4AF37]" />
                    <span>Thông tin định danh &amp; Hỗ trợ giao dịch</span>
                  </p>
                  <div className="mt-2 space-y-1 text-xs text-[var(--text-ink)]">
                    <p>
                      Nền tảng: <strong>Hán Ngữ Studio</strong>
                    </p>
                    <p>
                      Chủ sở hữu / Quản lý nội dung:{' '}
                      <strong>Trương Đức Kỳ Anh (张德棋英)</strong>
                    </p>
                    <p>
                      Khu vực hoạt động: <strong>TP. Hồ Chí Minh, Việt Nam</strong>
                    </p>
                    <p className="flex flex-wrap items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5 text-[#D4AF37]" />
                      <span>Email hỗ trợ &amp; khiếu nại:</span>
                      <a
                        href="mailto:truongduckyanh@gmail.com"
                        className="font-semibold text-[#0F294A] underline hover:text-[#B45309] dark:text-[#D4AF37]"
                      >
                        truongduckyanh@gmail.com
                      </a>
                    </p>
                  </div>
                  {(settings.zalo_url || settings.facebook_url) && (
                    <div className="mt-2 flex flex-wrap gap-3 text-xs">
                      {settings.zalo_url && (
                        <a
                          href={settings.zalo_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-[#0F766E] underline dark:text-[#5EEAD4]"
                        >
                          Liên hệ qua Zalo
                        </a>
                      )}
                      {settings.facebook_url && (
                        <a
                          href={settings.facebook_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-[#0F294A] underline dark:text-[#D4AF37]"
                        >
                          Facebook tác giả
                        </a>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => setActivePolicy(null)}
                    className="min-h-[40px] rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2 text-xs font-bold text-white hover:bg-[#0A1D36] cursor-pointer"
                  >
                    Đã hiểu
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

