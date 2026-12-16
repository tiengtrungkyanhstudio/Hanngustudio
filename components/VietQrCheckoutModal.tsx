'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  KeyRound,
  Loader2,
  Mail,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { GROUP_PRICING_TIERS, type GroupPricingTier } from '@/lib/activationCodes';
import {
  formatVndCurrency,
  type DigitalProductRecord,
} from '@/lib/digitalProducts';
import { getBrowserSupabaseClient } from '@/lib/supabase';

interface GuestOrderSummary {
  order_code: number;
  amount_vnd: number;
  package_tier: string;
  max_uses: number;
  status: string;
  issued_code: string;
  buyer_contact: string;
  paid_at?: string | null;
}

interface GuestPaymentResponse {
  ok: boolean;
  error?: string;
  order?: GuestOrderSummary;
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
}

interface CreateVipOrderRpcPayload {
  ok?: boolean;
  order_code?: number;
  amount_vnd?: number;
  package_tier?: string;
  max_uses?: number;
  buyer_contact?: string;
  transfer_memo?: string;
  message?: string;
}

interface VietQrCheckoutModalProps {
  open: boolean;
  onClose: () => void;
  product: DigitalProductRecord;
  onPaidSuccess: () => void;
  onRequestRedeemWithCode?: (code: string) => void;
}

export function VietQrCheckoutModal({
  open,
  onClose,
  product,
  onPaidSuccess,
  onRequestRedeemWithCode,
}: VietQrCheckoutModalProps) {
  const { user } = useAuth();
  const [mounted, setMounted] = useState(false);

  // Step 1 -> Step 2 -> Step 3
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedTier, setSelectedTier] = useState<GroupPricingTier['id']>('solo');
  const [buyerContact, setBuyerContact] = useState('');

  const [creating, setCreating] = useState(false);
  const [checkingManual, setCheckingManual] = useState(false);
  const [confirmingAdmin, setConfirmingAdmin] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const [paymentData, setPaymentData] = useState<GuestPaymentResponse | null>(null);
  const [issuedCode, setIssuedCode] = useState('');
  const [issuedMaxUses, setIssuedMaxUses] = useState(1);
  const [copiedMemo, setCopiedMemo] = useState(false);
  const [copiedVipCode, setCopiedVipCode] = useState(false);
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

  useEffect(() => {
    if (!open) {
      stopPolling();
      setStep(1);
      setCreating(false);
      setCheckingManual(false);
      setConfirmingAdmin(false);
      setErrorMsg(null);
      setStatusNote(null);
      setPaymentData(null);
      setIssuedCode('');
      setIssuedMaxUses(1);
      setQrImgFailed(false);
      hasTriggeredPaidRef.current = false;
      return;
    }

    if (user?.email) {
      setBuyerContact((prev) => prev || user.email || '');
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      stopPolling();
    };
  }, [open, onClose, stopPolling, user?.email]);

  const handleMarkPaidAndShowCode = useCallback(
    (code: string, maxUses: number) => {
      stopPolling();
      setIssuedCode(code);
      setIssuedMaxUses(Math.max(1, maxUses || 1));
      setStatusNote(null);
      setStep(3);
      if (!hasTriggeredPaidRef.current) {
        hasTriggeredPaidRef.current = true;
        onPaidSuccess();
      }
    },
    [onPaidSuccess, stopPolling]
  );

  const handleCreateGuestOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanContact = buyerContact.trim();
    if (!cleanContact) {
      setErrorMsg('Vui lòng nhập Gmail hoặc Số điện thoại để nhận mã kích hoạt VIP.');
      return;
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setErrorMsg('Chưa cấu hình kết nối Supabase.');
      return;
    }

    setCreating(true);
    setErrorMsg(null);
    setStatusNote(null);
    setQrImgFailed(false);
    hasTriggeredPaidRef.current = false;

    try {
      const { data: rpcData, error: rpcErr } = await supabase.rpc('create_vip_checkout_order', {
        p_buyer_contact: cleanContact,
        p_package_tier: selectedTier,
      });

      if (rpcErr) {
        const msg = `${rpcErr.code ?? ''} ${rpcErr.message ?? ''}`.toLowerCase();
        if (msg.includes('create_vip_checkout_order') || msg.includes('does not exist')) {
          setErrorMsg(
            'Hệ thống tạo đơn hàng VIP đang chờ Quản trị viên chạy SQL nâng cấp trên Supabase.'
          );
        } else {
          setErrorMsg(rpcErr.message || 'Không thể khởi tạo đơn hàng VIP.');
        }
        return;
      }

      const rpcPayload = (rpcData && typeof rpcData === 'object' ? rpcData : {}) as CreateVipOrderRpcPayload;
      if (!rpcPayload.ok || !rpcPayload.order_code) {
        setErrorMsg(
          rpcPayload.message || 'Thông tin liên hệ chưa hợp lệ. Vui lòng kiểm tra lại Gmail hoặc SĐT.'
        );
        return;
      }

      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;

      const res = await fetch('/api/payment/guest', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          orderCode: rpcPayload.order_code,
          buyerContact: rpcPayload.buyer_contact || cleanContact,
        }),
      });

      const payload = (await res.json()) as GuestPaymentResponse;
      if (!res.ok || !payload.ok || !payload.order) {
        setErrorMsg(payload.error || 'Không thể tạo mã thanh toán VietQR.');
        return;
      }

      setPaymentData(payload);

      if (payload.order.status === 'paid' && payload.order.issued_code) {
        handleMarkPaidAndShowCode(payload.order.issued_code, payload.order.max_uses);
      } else {
        setStep(2);
      }
    } catch {
      setErrorMsg('Kết nối máy chủ tạm gián đoạn. Vui lòng thử lại.');
    } finally {
      setCreating(false);
    }
  };

  const pollGuestStatus = useCallback(
    async (isManualClick = false) => {
      const orderCode = paymentData?.order?.order_code;
      const contact = paymentData?.order?.buyer_contact || buyerContact.trim();
      if (!orderCode || !contact) return;

      if (isManualClick) {
        setCheckingManual(true);
        setStatusNote(null);
      }

      try {
        const res = await fetch(
          `/api/payment/guest?orderCode=${encodeURIComponent(
            String(orderCode)
          )}&buyerContact=${encodeURIComponent(contact)}`
        );
        const data = (await res.json()) as {
          ok?: boolean;
          status?: string;
          issuedCode?: string;
          maxUses?: number;
          message?: string;
        };

        if (res.ok && data.ok && data.status === 'paid' && data.issuedCode) {
          handleMarkPaidAndShowCode(data.issuedCode, data.maxUses ?? 1);
          return;
        }

        if (isManualClick) {
          setStatusNote(
            data.message ||
              `Đơn #${orderCode} vẫn đang chờ hệ thống ngân hàng hoặc Admin xác nhận. Nếu bạn vừa chuyển khoản xong, vui lòng chờ thêm vài giây hoặc bấm kiểm tra lại.`
          );
        }
      } catch {
        if (isManualClick) {
          setStatusNote('Không thể kiểm tra trạng thái lúc này. Vui lòng thử lại sau vài giây.');
        }
      } finally {
        if (isManualClick) {
          setCheckingManual(false);
        }
      }
    },
    [buyerContact, handleMarkPaidAndShowCode, paymentData?.order?.buyer_contact, paymentData?.order?.order_code]
  );

  // Automatic 3-second polling while waiting on Step 2
  useEffect(() => {
    const orderCode = paymentData?.order?.order_code;
    if (!open || step !== 2 || !orderCode || issuedCode) {
      stopPolling();
      return;
    }

    pollTimerRef.current = window.setInterval(() => {
      void pollGuestStatus(false);
    }, 3000);

    return () => {
      stopPolling();
    };
  }, [issuedCode, open, paymentData?.order?.order_code, pollGuestStatus, step, stopPolling]);

  const handleConfirmAdminApprove = async () => {
    const orderCode = paymentData?.order?.order_code;
    if (!orderCode) return;

    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData?.session?.access_token;
    if (!token) return;

    setConfirmingAdmin(true);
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
      const payload = (await res.json()) as {
        ok?: boolean;
        status?: string;
        issuedCode?: string;
        maxUses?: number;
        error?: string;
      };
      if (!res.ok || !payload.ok) {
        setErrorMsg(payload.error || 'Không thể xác nhận đơn hàng.');
        return;
      }

      if (payload.issuedCode) {
        handleMarkPaidAndShowCode(payload.issuedCode, payload.maxUses ?? 1);
      } else {
        await pollGuestStatus(true);
      }
    } catch {
      setErrorMsg('Không thể kết nối máy chủ khi duyệt đơn Admin.');
    } finally {
      setConfirmingAdmin(false);
    }
  };

  const handleCopyText = async (text: string, target: 'memo' | 'vip') => {
    try {
      await navigator.clipboard.writeText(text);
      if (target === 'memo') {
        setCopiedMemo(true);
        setTimeout(() => setCopiedMemo(false), 1800);
      } else {
        setCopiedVipCode(true);
        setTimeout(() => setCopiedVipCode(false), 2000);
      }
    } catch {
      // Ignore clipboard permission errors
    }
  };

  if (!open || !mounted) return null;

  const activeOrder = paymentData?.order;
  const bankInfo = paymentData?.bankInfo;
  const activeQrSrc =
    !qrImgFailed && paymentData?.qrImageUrl
      ? paymentData.qrImageUrl
      : paymentData?.qrDataUrl || '';
  const selectedTierMeta =
    GROUP_PRICING_TIERS.find((tier) => tier.id === selectedTier) ?? GROUP_PRICING_TIERS[0];

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="vietqr-checkout-title"
      className="fixed inset-0 z-[10000] flex items-start justify-center overflow-y-auto bg-black/60 p-3 backdrop-blur-xs sm:items-center sm:p-5"
      onClick={onClose}
    >
      <div
        className="my-auto w-full max-w-2xl max-h-[92dvh] overflow-y-auto rounded-2xl border border-[#D4AF37]/65 bg-[var(--bg-surface)] shadow-2xl"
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
                Bước {step}/3 · Mua nhanh không cần đăng nhập trước
              </p>
              <h2 id="vietqr-checkout-title" className="font-display text-base font-bold text-[#FAF8F5]">
                {step === 1
                  ? 'Chọn gói VIP & Nhập thông tin nhận mã'
                  : step === 2
                  ? 'Quét VietQR thanh toán & Nhận mã VIP'
                  : 'Thanh toán thành công! Mã Kích Hoạt VIP của bạn'}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ thanh toán"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#D4AF37]/45 bg-white/10 text-[#FAF8F5] hover:bg-white/20 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 sm:p-6">
          {/* Step Progress Indicator */}
          <div className="grid grid-cols-3 gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2 text-[11px] font-semibold">
            <div
              className={`rounded-lg px-2.5 py-2 text-center ${
                step === 1
                  ? 'bg-[#0F294A] text-[#FAF8F5]'
                  : 'bg-[#F0FDFA] text-[#0F766E] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]'
              }`}
            >
              1. Chọn gói &amp; Liên hệ
            </div>
            <div
              className={`rounded-lg px-2.5 py-2 text-center ${
                step === 2
                  ? 'bg-[#0F294A] text-[#FAF8F5]'
                  : step > 2
                  ? 'bg-[#F0FDFA] text-[#0F766E] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              2. Thanh toán VietQR
            </div>
            <div
              className={`rounded-lg px-2.5 py-2 text-center ${
                step === 3
                  ? 'bg-[#D4AF37] font-bold text-[#0F294A]'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              3. Nhận Mã VIP
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-[#B45309]/50 bg-[#FFFBEB] p-3.5 text-xs font-medium leading-relaxed text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]"
            >
              {errorMsg}
            </div>
          )}

          {/* STEP 1: SELECT TIER + BUYER CONTACT */}
          {step === 1 && (
            <form onSubmit={handleCreateGuestOrder} className="space-y-4">
              <div>
                <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                  <Users className="h-4 w-4 text-[#D4AF37]" />
                  <span>Chọn gói Trọn Bộ HSK 1 (Chuẩn HSK 3.0)</span>
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {GROUP_PRICING_TIERS.map((tier) => {
                    const active = selectedTier === tier.id;
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => setSelectedTier(tier.id)}
                        className={`flex min-h-[88px] flex-col justify-between rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                          active
                            ? 'border-2 border-[#D4AF37] bg-[#FAF8F5] shadow-xs dark:bg-[#171A21]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[#D4AF37]/70'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                            {tier.name}
                          </span>
                          {active && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0F766E]" />}
                        </div>
                        <div className="mt-2">
                          <p className="font-mono-tabular text-base font-bold text-[#B45309] dark:text-[#D4AF37]">
                            {tier.priceLabel}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                            {tier.maxUses === 1
                              ? 'Cấp 1 mã cho 1 tài khoản'
                              : `Cấp mã dùng cho ${tier.maxUses} tài khoản`}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                <label
                  htmlFor="guest-buyer-contact"
                  className="flex items-center gap-1.5 text-xs font-bold text-[#0F294A] dark:text-[#FAF8F5]"
                >
                  <Mail className="h-4 w-4 text-[#D4AF37]" />
                  <span>Gmail hoặc Số điện thoại (SĐT) nhận mã kích hoạt VIP</span>
                </label>
                <input
                  id="guest-buyer-contact"
                  type="text"
                  required
                  value={buyerContact}
                  onChange={(e) => setBuyerContact(e.target.value)}
                  placeholder="VD: hocvien@gmail.com hoặc 0912345678"
                  className="min-h-[46px] w-full rounded-xl border border-[#D4AF37]/65 bg-[var(--bg-surface)] px-3.5 text-sm text-[var(--text-ink)] outline-none focus:border-[#0F294A] dark:focus:border-[#D4AF37]"
                />
                <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                  Bạn không cần đăng nhập trước. Sau khi chuyển khoản VietQR, hệ thống cấp ngay{' '}
                  <strong>Mã Kích Hoạt VIP</strong> dùng được cho{' '}
                  <strong>{selectedTierMeta.maxUses} tài khoản</strong> và lưu gắn với thông tin liên hệ này để tra cứu lại bất cứ lúc nào.
                </p>
              </div>

              <div className="rounded-xl border border-[var(--border-hairline)] bg-[#FAF8F5] px-3.5 py-2.5 text-[11px] leading-relaxed text-[var(--text-muted)] dark:bg-[#171A21]">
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
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-xs font-semibold text-[var(--text-muted)]">
                  Tổng thanh toán:{' '}
                  <strong className="font-mono-tabular text-base text-[#B45309] dark:text-[#D4AF37]">
                    {selectedTierMeta.priceLabel}
                  </strong>
                </span>

                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#0A1D36] disabled:opacity-60 cursor-pointer sm:text-sm"
                >
                  {creating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin text-[#D4AF37]" />
                      <span>Đang khởi tạo mã VietQR...</span>
                    </>
                  ) : (
                    <>
                      <span>Tiếp tục · Lấy mã VietQR</span>
                      <ArrowRight className="h-4 w-4 text-[#D4AF37]" />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* STEP 2: VIETQR DISPLAY & PAYMENT POLLING */}
          {step === 2 && activeOrder && (
            <>
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D4AF37]/60 bg-[#FFFBEB] px-4 py-3 text-xs font-semibold text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]"
              >
                <div className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#B45309] dark:text-[#D4AF37]" />
                  <span>Đang chờ xác nhận thanh toán... (tự động kiểm tra mỗi 3 giây)</span>
                </div>
                <span className="font-mono-tabular font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                  Mã đơn #{activeOrder.order_code}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-[220px_minmax(0,1fr)] sm:items-center">
                <div className="flex flex-col items-center justify-center rounded-2xl border border-[#D4AF37]/65 bg-white p-3.5 shadow-2xs">
                  {activeQrSrc ? (
                    <img
                      src={activeQrSrc}
                      alt={`Mã QR chuyển khoản đơn hàng ${activeOrder.order_code}`}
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
                    <p className="text-[11px] font-medium text-[var(--text-muted)]">Gói đã chọn</p>
                    <p className="mt-0.5 font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                      {product.title} · Gói {activeOrder.max_uses} người
                    </p>
                    <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                      Nhận mã qua: <strong className="text-[var(--text-ink)]">{activeOrder.buyer_contact}</strong>
                    </p>
                  </div>

                  <div className="border-t border-[var(--border-hairline)] pt-2.5">
                    <p className="text-[11px] font-medium text-[var(--text-muted)]">Số tiền chuyển khoản</p>
                    <p className="font-mono-tabular mt-0.5 text-xl font-bold text-[#B45309] dark:text-[#D4AF37]">
                      {formatVndCurrency(activeOrder.amount_vnd)}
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
                          Nội dung chuyển khoản (giữ nguyên để tự động cấp mã)
                        </p>
                        <div className="mt-1 flex items-center justify-between gap-2 rounded-lg border border-[#D4AF37]/50 bg-[var(--bg-surface)] px-3 py-2">
                          <code className="font-mono-tabular text-sm font-bold text-[#0F294A] dark:text-[#D4AF37]">
                            {bankInfo.transferMemo}
                          </code>
                          <button
                            type="button"
                            onClick={() => void handleCopyText(bankInfo.transferMemo, 'memo')}
                            className="inline-flex min-h-[32px] items-center gap-1 text-[11px] font-semibold text-[#B45309] hover:underline dark:text-[#D4AF37] cursor-pointer"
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

              {statusNote && (
                <div className="rounded-xl border border-[#D4AF37]/60 bg-[#FAF8F5] px-4 py-3 text-xs leading-relaxed text-[#0F294A] dark:bg-[#171A21] dark:text-[#FAF8F5]">
                  {statusNote}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    stopPolling();
                    setStep(1);
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-semibold text-[var(--text-muted)] hover:border-[#D4AF37] cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Đổi gói / Sửa liên hệ</span>
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  {paymentData?.checkoutUrl && (
                    <a
                      href={paymentData.checkoutUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-semibold text-[var(--text-ink)] hover:border-[#D4AF37]"
                    >
                      <ExternalLink className="h-3.5 w-3.5 text-[#D4AF37]" />
                      <span>Mở PayOS</span>
                    </a>
                  )}

                  <button
                    type="button"
                    disabled={checkingManual}
                    onClick={() => void pollGuestStatus(true)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2 text-xs font-bold text-white hover:bg-[#0A1D36] disabled:opacity-60 cursor-pointer"
                  >
                    {checkingManual ? (
                      <Loader2 className="h-4 w-4 animate-spin text-[#D4AF37]" />
                    ) : (
                      <RefreshCw className="h-4 w-4 text-[#D4AF37]" />
                    )}
                    <span>{checkingManual ? 'Đang kiểm tra...' : 'Xác nhận đã thanh toán'}</span>
                  </button>
                </div>
              </div>

              {paymentData?.isAdmin && (
                <div className="rounded-xl border border-[#D4AF37]/70 bg-[#FAF8F5] p-4 dark:bg-[#171A21]">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-0.5 text-xs">
                      <p className="inline-flex items-center gap-1.5 font-bold text-[#0F294A] dark:text-[#D4AF37]">
                        <ShieldCheck className="h-4 w-4 text-[#D4AF37]" />
                        <span>Quyền Quản trị viên: Duyệt nhanh &amp; Xuất mã VIP</span>
                      </p>
                      <p className="text-[var(--text-muted)]">
                        Bấm 1 chạm để hoàn tất đơn #{activeOrder.order_code} và sinh Mã Kích Hoạt VIP kiểm thử ngay.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={confirmingAdmin}
                      onClick={() => void handleConfirmAdminApprove()}
                      className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#D4AF37] px-4 py-2 text-xs font-bold text-[#0F294A] hover:bg-[#E5C158] disabled:opacity-60 cursor-pointer"
                    >
                      {confirmingAdmin ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4" />
                      )}
                      <span>{confirmingAdmin ? 'Đang duyệt...' : 'Duyệt & Xuất mã VIP (Admin)'}</span>
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {/* STEP 3: ISSUED VIP ACTIVATION CODE */}
          {step === 3 && (
            <div className="space-y-5 rounded-2xl border border-[#0F766E]/45 bg-[#F0FDFA] p-5 text-center dark:bg-[#0F766E]/15">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#0F766E]/40 bg-[#0F766E] text-white">
                <CheckCircle2 className="h-7 w-7" />
              </div>

              <div className="space-y-1.5">
                <h3 className="font-display text-xl font-bold text-[#0F766E] dark:text-[#5EEAD4]">
                  Đã xác nhận thanh toán! Đây là Mã Kích Hoạt VIP của bạn
                </h3>
                <p className="text-xs leading-relaxed text-[#0F294A] dark:text-[#E2E8F0]">
                  Đơn hàng <strong className="font-mono-tabular">#{activeOrder?.order_code}</strong> đã
                  được cấp mã dùng cho{' '}
                  <strong>{issuedMaxUses} tài khoản</strong>. Hãy lưu lại mã này và Mã đơn hàng để sử dụng hoặc tra cứu lại sau.
                </p>
              </div>

              <div className="mx-auto max-w-md rounded-2xl border-2 border-[#D4AF37] bg-[#0F294A] p-4 text-white shadow-sm">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#D4AF37]">
                  Mã Kích Hoạt VIP · Tối đa {issuedMaxUses} tài khoản
                </p>
                <p className="font-mono-tabular mt-1.5 text-2xl font-bold tracking-widest text-[#FAF8F5] sm:text-3xl">
                  {issuedCode}
                </p>
                <div className="mt-3 flex justify-center">
                  <button
                    type="button"
                    onClick={() => void handleCopyText(issuedCode, 'vip')}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D4AF37] bg-[#D4AF37] px-4 py-1.5 text-xs font-bold text-[#0F294A] hover:bg-[#E5C158] cursor-pointer"
                  >
                    {copiedVipCode ? (
                      <>
                        <Check className="h-4 w-4" />
                        <span>Đã sao chép mã VIP</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" />
                        <span>Sao chép mã VIP</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-center">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRequestRedeemWithCode?.(issuedCode);
                  }}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#0A1D36] cursor-pointer sm:text-sm"
                >
                  <KeyRound className="h-4 w-4 text-[#D4AF37]" />
                  <span>
                    {user
                      ? 'Nhập mã kích hoạt cho tài khoản này ngay'
                      : 'Tạo tài khoản / Đăng nhập để nhập mã kích hoạt ngay'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-2.5 text-xs font-bold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer"
                >
                  <Sparkles className="h-4 w-4 text-[#D4AF37]" />
                  <span>Đóng cửa sổ</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
