'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import {
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  QrCode,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import {
  HSK1_EBOOK_ROUTE,
  formatVndCurrency,
  type DigitalOrderRecord,
  type DigitalProductRecord,
} from '@/lib/digitalProducts';

interface CreatePaymentResponse {
  ok: boolean;
  alreadyOwned?: boolean;
  missingTable?: boolean;
  error?: string;
  order?: DigitalOrderRecord | null;
  product?: DigitalProductRecord;
  qrDataUrl?: string;
  qrImageUrl?: string | null;
  checkoutUrl?: string | null;
  bankInfo?: {
    bankName: string;
    accountNumber: string;
    accountName: string;
    transferMemo: string;
  };
  gatewayConfigured?: boolean;
  isAdmin?: boolean;
  canAdminTest?: boolean;
}

interface VietQrCheckoutModalProps {
  open: boolean;
  onClose: () => void;
  product: DigitalProductRecord;
  onPaidSuccess: () => void;
  onDownloadPdf?: () => void;
}

export function VietQrCheckoutModal({
  open,
  onClose,
  product,
  onPaidSuccess,
}: VietQrCheckoutModalProps) {
  const [mounted, setMounted] = useState(false);
  const [creating, setCreating] = useState(false);
  const [confirmingTest, setConfirmingTest] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [paymentData, setPaymentData] = useState<CreatePaymentResponse | null>(null);
  const [isPaid, setIsPaid] = useState(false);
  const [copiedMemo, setCopiedMemo] = useState(false);
  const [qrImgFailed, setQrImgFailed] = useState(false);

  const pollTimerRef = useRef<number | null>(null);
  const hasTriggeredPaidRef = useRef(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const stopPolling = useCallback(() => {
    if (typeof window !== 'undefined' && pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const initiateOrder = useCallback(async () => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setErrorMsg('Chưa cấu hình kết nối Supabase.');
      return;
    }

    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData?.session?.access_token;
    if (!token) {
      setErrorMsg('Vui lòng đăng nhập tài khoản trước khi thanh toán.');
      return;
    }

    setCreating(true);
    setErrorMsg(null);
    setIsPaid(false);
    setQrImgFailed(false);
    hasTriggeredPaidRef.current = false;

    try {
      const response = await fetch('/api/payment/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ productSlug: product.slug }),
      });

      const payload = (await response.json()) as CreatePaymentResponse;
      if (!response.ok || !payload.ok) {
        setErrorMsg(payload.error || 'Không thể khởi tạo mã thanh toán VietQR.');
        return;
      }

      setPaymentData(payload);

      if (payload.alreadyOwned || payload.order?.status === 'paid') {
        setIsPaid(true);
        if (!hasTriggeredPaidRef.current) {
          hasTriggeredPaidRef.current = true;
          onPaidSuccess();
        }
      }
    } catch {
      setErrorMsg('Kết nối máy chủ tạm gián đoạn. Vui lòng thử lại.');
    } finally {
      setCreating(false);
    }
  }, [onPaidSuccess, product.slug]);

  useEffect(() => {
    if (!open) {
      stopPolling();
      setPaymentData(null);
      setErrorMsg(null);
      setIsPaid(false);
      hasTriggeredPaidRef.current = false;
      return;
    }
    void initiateOrder();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      stopPolling();
    };
  }, [open, initiateOrder, onClose, stopPolling]);

  // Poll /api/payment/status every 3 seconds while order is pending
  useEffect(() => {
    const orderCode = paymentData?.order?.order_code;
    if (!open || !orderCode || isPaid) {
      stopPolling();
      return;
    }

    const checkStatus = async () => {
      const supabase = getBrowserSupabaseClient();
      if (!supabase) return;
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) return;

      try {
        const res = await fetch(
          `/api/payment/status?orderCode=${encodeURIComponent(String(orderCode))}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );
        const data = (await res.json()) as { ok?: boolean; status?: string };
        if (res.ok && data.ok && data.status === 'paid') {
          stopPolling();
          setIsPaid(true);
          if (!hasTriggeredPaidRef.current) {
            hasTriggeredPaidRef.current = true;
            onPaidSuccess();
          }
        }
      } catch {
        // Ignore transient polling failures
      }
    };

    pollTimerRef.current = window.setInterval(() => {
      void checkStatus();
    }, 3000);

    return () => {
      stopPolling();
    };
  }, [isPaid, onPaidSuccess, open, paymentData?.order?.order_code, stopPolling]);

  const handleConfirmAdminTest = async () => {
    const orderCode = paymentData?.order?.order_code;
    if (!orderCode) return;

    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData?.session?.access_token;
    if (!token) return;

    setConfirmingTest(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/payment/confirm-test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ orderCode }),
      });
      const payload = (await res.json()) as { ok?: boolean; status?: string; error?: string };
      if (!res.ok || !payload.ok) {
        setErrorMsg(payload.error || 'Không thể xác nhận thanh toán thử.');
        return;
      }

      stopPolling();
      setIsPaid(true);
      if (!hasTriggeredPaidRef.current) {
        hasTriggeredPaidRef.current = true;
        onPaidSuccess();
      }
    } catch {
      setErrorMsg('Không thể kết nối máy chủ khi xác nhận thử.');
    } finally {
      setConfirmingTest(false);
    }
  };

  const handleCopyMemo = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMemo(true);
      setTimeout(() => setCopiedMemo(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  if (!open || !mounted) return null;

  const activeOrder = paymentData?.order;
  const bankInfo = paymentData?.bankInfo;
  const activeQrSrc =
    !qrImgFailed && paymentData?.qrImageUrl
      ? paymentData.qrImageUrl
      : paymentData?.qrDataUrl || '';

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="vietqr-checkout-title"
      style={{ zIndex: 10000 }}
      className="fixed inset-0 z-[10000] flex items-start justify-center overflow-y-auto bg-black/60 p-3 backdrop-blur-xs sm:items-center sm:p-5"
      onClick={onClose}
    >
      <div
        className="my-auto w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-[#D4AF37]/65 bg-[var(--bg-surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Banner */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[#0F294A] px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/60 bg-white/10 text-[#D4AF37]">
              <QrCode className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[11px] font-semibold text-[#D4AF37]">
                Thanh toán tự động VietQR · Mở khóa tức thì
              </p>
              <h2 id="vietqr-checkout-title" className="font-display text-base font-bold text-[#FAF8F5]">
                Mở khóa trọn bộ HSK 1 (Chuẩn HSK 3.0)
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ thanh toán"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4AF37]/45 bg-white/10 text-[#FAF8F5] hover:bg-white/20 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 sm:p-6">
          {creating ? (
            <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-[#D4AF37]" />
              <p className="text-sm font-semibold text-[#0F294A] dark:text-[#FAF8F5]">
                Đang tạo mã đơn hàng &amp; mã VietQR bảo mật...
              </p>
            </div>
          ) : errorMsg ? (
            <div className="space-y-4">
              <div
                role="alert"
                className="rounded-xl border border-[#B45309]/45 bg-[#FFFBEB] p-4 text-xs font-medium leading-relaxed text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]"
              >
                {errorMsg}
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[42px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-semibold text-[var(--text-muted)] cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  onClick={() => void initiateOrder()}
                  className="min-h-[42px] rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Thử tạo lại đơn hàng
                </button>
              </div>
            </div>
          ) : isPaid ? (
            <div className="space-y-5 rounded-2xl border border-[#0F766E]/45 bg-[#F0FDFA] p-5 text-center dark:bg-[#0F766E]/15">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#0F766E]/40 bg-[#0F766E] text-white">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display text-xl font-bold text-[#0F766E] dark:text-[#5EEAD4]">
                  Thanh toán thành công! Đã mở khóa trọn bộ
                </h3>
                <p className="text-xs leading-relaxed text-[#0F294A] dark:text-[#E2E8F0]">
                  Đơn hàng{' '}
                  <strong className="font-mono-tabular">#{activeOrder?.order_code}</strong> đã được
                  xác nhận. Bạn có thể mở đọc Cẩm Nang Tương Tác và vào Phòng Luyện Tập HSK 1 (3.0)
                  ngay bây giờ.
                </p>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-center">
                <Link
                  href={HSK1_EBOOK_ROUTE}
                  onClick={onClose}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#D4AF37] px-5 py-2.5 text-xs font-bold text-[#0F294A] hover:bg-[#E5C158] whitespace-nowrap"
                >
                  <BookOpen className="h-4 w-4" />
                  <span>Đọc Cẩm Nang Tương Tác</span>
                </Link>

                <Link
                  href={product.practice_route}
                  onClick={onClose}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#0A1D36] whitespace-nowrap"
                >
                  <Sparkles className="h-4 w-4 text-[#D4AF37]" />
                  <span>Vào Phòng Luyện Tập HSK 1 (3.0)</span>
                </Link>
              </div>
            </div>
          ) : (
            <>
              {/* Live Waiting Status Strip */}
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D4AF37]/60 bg-[#FFFBEB] px-4 py-3 text-xs font-semibold text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]"
              >
                <div className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#B45309] dark:text-[#D4AF37]" />
                  <span>Đang chờ xác nhận giao dịch... (tự kiểm tra mỗi 3 giây)</span>
                </div>
                {activeOrder && (
                  <span className="font-mono-tabular font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                    Mã đơn #{activeOrder.order_code}
                  </span>
                )}
              </div>

              {/* QR + Transfer Details */}
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-[220px_minmax(0,1fr)] sm:items-center">
                <div className="flex flex-col items-center justify-center rounded-2xl border border-[#D4AF37]/65 bg-white p-3.5 shadow-2xs">
                  {activeQrSrc ? (
                    <img
                      src={activeQrSrc}
                      alt={`Mã QR chuyển khoản đơn hàng ${activeOrder?.order_code ?? ''}`}
                      referrerPolicy="no-referrer"
                      onError={() => setQrImgFailed(true)}
                      className="h-48 w-48 object-contain"
                    />
                  ) : (
                    <div className="flex h-48 w-48 items-center justify-center rounded-xl bg-[#FAF8F5] text-xs text-[var(--text-muted)]">
                      Mã QR đang khởi tạo
                    </div>
                  )}
                  <p className="mt-2 text-center text-[11px] font-semibold text-[#0F294A]">
                    Quét bằng App Ngân hàng hoặc Ví điện tử
                  </p>
                </div>

                <div className="space-y-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-xs">
                  <div>
                    <p className="text-[11px] font-medium text-[var(--text-muted)]">Sản phẩm</p>
                    <p className="mt-0.5 font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                      {product.title}
                    </p>
                    <p className="mt-1 text-[11px] leading-snug text-[#B45309] dark:text-[#D4AF37]">
                      Học liệu số trực tuyến (Đọc Cẩm nang E-book tương tác &amp; Luyện tập trực tiếp trên web — không bao gồm sách giấy)
                    </p>
                  </div>

                  <div className="border-t border-[var(--border-hairline)] pt-2.5">
                    <p className="text-[11px] font-medium text-[var(--text-muted)]">Số tiền chuyển khoản</p>
                    <p className="font-mono-tabular mt-0.5 text-xl font-bold text-[#B45309] dark:text-[#D4AF37]">
                      {formatVndCurrency(activeOrder?.amount_vnd ?? product.price_vnd)}
                    </p>
                  </div>

                  {bankInfo && (
                    <>
                      <div className="border-t border-[var(--border-hairline)] pt-2.5">
                        <p className="text-[11px] font-medium text-[var(--text-muted)]">
                          Ngân hàng &amp; Chủ tài khoản
                        </p>
                        <p className="mt-0.5 font-semibold text-[var(--text-ink)]">
                          {bankInfo.bankName} · {bankInfo.accountName}
                        </p>
                        <p className="font-mono-tabular mt-0.5 text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                          {bankInfo.accountNumber}
                        </p>
                      </div>

                      <div className="border-t border-[var(--border-hairline)] pt-2.5">
                        <p className="text-[11px] font-medium text-[var(--text-muted)]">
                          Nội dung chuyển khoản (tự động nhận diện)
                        </p>
                        <div className="mt-1 flex items-center justify-between gap-2 rounded-lg border border-[#D4AF37]/50 bg-[var(--bg-surface)] px-3 py-2">
                          <code className="font-mono-tabular text-sm font-bold text-[#0F294A] dark:text-[#D4AF37]">
                            {bankInfo.transferMemo}
                          </code>
                          <button
                            type="button"
                            onClick={() => void handleCopyMemo(bankInfo.transferMemo)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B45309] hover:underline dark:text-[#D4AF37] cursor-pointer"
                          >
                            {copiedMemo ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                <span>Đã chép</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                <span>Sao chép</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {paymentData?.checkoutUrl && (
                <div className="flex justify-center">
                  <a
                    href={paymentData.checkoutUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-semibold text-[var(--text-ink)] hover:border-[#D4AF37]"
                  >
                    <ExternalLink className="h-3.5 w-3.5 text-[#D4AF37]" />
                    <span>Mở cổng thanh toán PayOS trên tab mới</span>
                  </a>
                </div>
              )}

              <p className="rounded-xl border border-[var(--border-hairline)] bg-[#FAF8F5] px-3.5 py-2.5 text-[11px] leading-relaxed text-[var(--text-muted)] dark:bg-[#171A21]">
                Khi tiến hành thanh toán hoặc kích hoạt mã, bạn xác nhận đã đọc và đồng ý với{' '}
                <span className="font-semibold text-[#0F294A] dark:text-[#D4AF37]">
                  Chính sách giao nhận sản phẩm số
                </span>{' '}
                &amp;{' '}
                <Link
                  href="/dieu-khoan-su-dung"
                  onClick={onClose}
                  className="font-semibold text-[#0F294A] underline hover:text-[#B45309] dark:text-[#D4AF37]"
                >
                  Điều khoản sử dụng
                </Link>{' '}
                của Hán Ngữ Studio.
              </p>

              {/* Admin Test Mode Button when gateway env vars are unconfigured or user is Admin */}
              {paymentData?.canAdminTest && (
                <div className="rounded-xl border border-[#D4AF37]/70 bg-[#FAF8F5] p-4 dark:bg-[#171A21]">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-0.5 text-xs">
                      <p className="inline-flex items-center gap-1.5 font-bold text-[#0F294A] dark:text-[#D4AF37]">
                        <ShieldCheck className="h-4 w-4 text-[#D4AF37]" />
                        <span>Chế độ kiểm thử dành cho Quản trị viên</span>
                      </p>
                      <p className="text-[var(--text-muted)]">
                        {paymentData.gatewayConfigured
                          ? 'Tài khoản Admin có thể bấm 1 chạm để tự kiểm tra luồng mở khóa tức thì.'
                          : 'Biến môi trường PayOS/SePay chưa cấu hình — dùng nút này để kiểm thử luồng mở khóa hoàn chỉnh.'}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={confirmingTest}
                      onClick={() => void handleConfirmAdminTest()}
                      className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#D4AF37] px-4 py-2 text-xs font-bold text-[#0F294A] transition-colors hover:bg-[#E5C158] disabled:opacity-55 whitespace-nowrap cursor-pointer"
                    >
                      {confirmingTest ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4" />
                      )}
                      <span>
                        {confirmingTest
                          ? 'Đang xác nhận...'
                          : 'Xác nhận thanh toán thử (Admin Test)'}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
