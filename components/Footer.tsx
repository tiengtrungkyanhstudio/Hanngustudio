'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import {
  CreditCard,
  Eye,
  Feather,
  FileCheck2,
  Mail,
  MessageSquarePlus,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useSiteSettings } from '@/components/SiteSettingsProvider';
import { useOnlinePresence } from '@/components/OnlinePresenceContext';
import { ReviewModal } from '@/components/ReviewModal';

type FooterPolicyKey = 'payment' | 'delivery' | 'refund';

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
    subtitle: 'Thanh toán chuyển khoản tự động VietQR bảo mật qua PayOS / SePay',
    paragraphs: [
      'Hán Ngữ Studio áp dụng phương thức thanh toán trực tuyến qua mã QR ngân hàng (VietQR) do hệ thống PayOS / SePay xử lý tự động theo đúng số tiền và nội dung chuyển khoản của từng mã đơn hàng.',
      'Thông tin tài khoản ngân hàng, số tiền và mã đơn hàng được hiển thị minh bạch ngay trước khi bạn xác nhận chuyển khoản. Hệ thống không lưu trữ thông tin thẻ ngân hàng hay mật khẩu ví điện tử của học viên.',
      'Sau khi giao dịch chuyển khoản hợp lệ được ngân hàng xác nhận, Webhook bảo mật sẽ tự động kích hoạt trạng thái "Đã thanh toán" trong vòng 3–5 giây mà không cần nhập mã thủ công.',
    ],
  },
  delivery: {
    title: 'Chính sách giao nhận tài liệu số',
    subtitle: 'Mở khóa Cẩm Nang Tương Tác & Phòng Luyện Tập HSK 1 (3.0) tức thì',
    paragraphs: [
      'Sản phẩm số ("Trọn Bộ HSK 1 (Chuẩn HSK 3.0): Cẩm Nang Tương Tác & Phòng Luyện Tập Thực Chiến") được kích hoạt hoàn toàn trực tuyến gắn liền với tài khoản đã thanh toán hoặc kích hoạt mã học nhóm.',
      'Ngay sau khi giao dịch VietQR hoàn tất hoặc nhập mã kích hoạt thành công, tài khoản của bạn được mở khóa trọn đời Sách Điện Tử Tương Tác 3 chương trên web (tích hợp giọng đọc Bắc Kinh 1.0x/0.75x, tìm kiếm, che phiên âm/nghĩa ôn tập & in bản quyền cá nhân) cùng Phòng Luyện Tập Thực Chiến 4 chuyên đề.',
      'Bạn có thể đăng nhập lại đúng tài khoản đã mua trên tối đa 5 thiết bị (máy tính, iPad hoặc điện thoại) bất kỳ lúc nào để học tập liên tục.',
    ],
  },
  refund: {
    title: 'Chính sách hoàn tiền & bảo mật',
    subtitle: 'Minh bạch xem thử miễn phí · Hỗ trợ xử lý sai sót giao dịch 100%',
    paragraphs: [
      'Để học viên yên tâm trước khi thanh toán, Hán Ngữ Studio cung cấp chế độ "Xem thử miễn phí" ngay trên trang Kho Tài Liệu (đọc thử 3 trang Cẩm nang và làm thử 3 câu hỏi mẫu có giọng đọc Bắc Kinh). Vì đặc thù tài liệu số được kích hoạt tải xuống và sử dụng ngay sau khi thanh toán, đơn hàng đã mở khóa thành công sẽ không áp dụng hoàn tiền vì lý do thay đổi nhu cầu.',
      'Trường hợp phát sinh sự cố kỹ thuật (chuyển khoản nhầm/thừa số tiền, hệ thống chưa tự động mở khóa dù ngân hàng đã trừ tiền, hoặc file tải gặp lỗi), vui lòng liên hệ trực tiếp Chủ sở hữu để được kiểm tra đối soát và mở khóa bổ sung hoặc hoàn tiền 100% trong vòng 24 giờ.',
      'Toàn bộ dữ liệu tài khoản học viên (Email, lịch sử làm bài, trạng thái đơn hàng) được bảo vệ bằng cơ chế phân quyền Row Level Security (RLS) và không chia sẻ cho bên thứ ba.',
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
              Chính sách giao nhận tài liệu số
            </button>
            <span aria-hidden="true" className="text-[var(--border-hairline)]">
              ·
            </span>
            <button
              type="button"
              onClick={() => setActivePolicy('refund')}
              className="whitespace-nowrap font-medium text-[#0F294A] transition-colors hover:text-[#B45309] hover:underline dark:text-[#D4AF37] cursor-pointer"
            >
              Chính sách hoàn tiền &amp; bảo mật
            </button>
            <span aria-hidden="true" className="text-[var(--border-hairline)]">
              ·
            </span>
            <Link
              href="/chinh-sach-bao-mat"
              className="whitespace-nowrap transition-colors hover:text-[var(--text-ink)] hover:underline"
            >
              Chính sách bảo mật
            </Link>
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
                    ) : (
                      <ShieldCheck className="h-4 w-4" />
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

                <div className="rounded-xl border border-[#D4AF37]/50 bg-[#FAF8F5] p-4 dark:bg-[#171A21]">
                  <p className="text-xs font-bold text-[#0F294A] dark:text-[#D4AF37]">
                    Thông tin liên hệ Chủ sở hữu &amp; Hỗ trợ giao dịch
                  </p>
                  <p className="mt-1.5 text-xs text-[var(--text-ink)]">
                    Chủ sở hữu: <strong>Trương Đức Kỳ Anh (张德棋英)</strong>
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-ink)]">
                    <Mail className="h-3.5 w-3.5 text-[#D4AF37]" />
                    <span>Email hỗ trợ:</span>
                    <a
                      href="mailto:truongduckyanh@gmail.com"
                      className="font-semibold text-[#0F294A] underline hover:text-[#B45309] dark:text-[#D4AF37]"
                    >
                      truongduckyanh@gmail.com
                    </a>
                  </p>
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

