'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  Search,
  X,
} from 'lucide-react';
import { getBrowserSupabaseClient } from '@/lib/supabase';

interface LookupResult {
  ok: boolean;
  status?: string;
  order_code?: number;
  code?: string;
  max_uses?: number;
  package_tier?: string;
  message?: string;
}

interface GuestVipCodeLookupModalProps {
  open: boolean;
  onClose: () => void;
  onUseCode: (code: string) => void;
}

export function GuestVipCodeLookupModal({
  open,
  onClose,
  onUseCode,
}: GuestVipCodeLookupModalProps) {
  const [mounted, setMounted] = useState(false);
  const [contact, setContact] = useState('');
  const [orderCodeInput, setOrderCodeInput] = useState('');
  const [searching, setSearching] = useState(false);
  const [result, setResult] = useState<LookupResult | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) {
      setResult(null);
      setSearching(false);
      setCopied(false);
      return;
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanContact = contact.trim();
    const parsedCode = Number(orderCodeInput.replace(/[^0-9]/g, ''));

    if (!cleanContact || !Number.isFinite(parsedCode) || parsedCode <= 0) {
      setResult({
        ok: false,
        message: 'Vui lòng nhập Gmail hoặc Số điện thoại cùng Mã đơn hàng (VD: 482910375).',
      });
      return;
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setResult({ ok: false, message: 'Chưa cấu hình kết nối Supabase.' });
      return;
    }

    setSearching(true);
    setResult(null);
    try {
      const { data, error } = await supabase.rpc('lookup_purchased_vip_code', {
        p_buyer_contact: cleanContact,
        p_order_code: Math.round(parsedCode),
      });

      if (error) {
        setResult({
          ok: false,
          message: error.message || 'Không thể tra cứu mã đơn hàng lúc này.',
        });
        return;
      }

      const payload = (data && typeof data === 'object' ? data : {}) as LookupResult;
      setResult(payload);
    } catch {
      setResult({
        ok: false,
        message: 'Kết nối máy chủ tạm gián đoạn. Vui lòng thử lại.',
      });
    } finally {
      setSearching(false);
    }
  };

  const handleCopy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  if (!open || !mounted) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lookup-vip-code-title"
      className="fixed inset-0 z-[10000] flex items-start justify-center overflow-y-auto bg-black/60 p-3 backdrop-blur-xs sm:items-center sm:p-5"
      onClick={onClose}
    >
      <div
        className="my-auto w-full max-w-lg rounded-2xl border border-[#D4AF37]/65 bg-[var(--bg-surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[#0F294A] px-5 py-4 text-white rounded-t-2xl">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/60 bg-white/10 text-[#D4AF37]">
              <Search className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[11px] font-semibold text-[#D4AF37]">
                Tra cứu đơn hàng đã thanh toán
              </p>
              <h2 id="lookup-vip-code-title" className="font-display text-base font-bold text-[#FAF8F5]">
                Tra cứu lại Mã Kích Hoạt VIP đã mua
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ tra cứu"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4AF37]/45 bg-white/10 text-[#FAF8F5] hover:bg-white/20 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <form onSubmit={handleLookup} className="space-y-3">
            <div>
              <label
                htmlFor="lookup-contact"
                className="mb-1 block text-xs font-bold text-[#0F294A] dark:text-[#FAF8F5]"
              >
                Gmail hoặc Số điện thoại đã dùng khi mua
              </label>
              <input
                id="lookup-contact"
                type="text"
                required
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="VD: hocvien@gmail.com hoặc 0912345678"
                className="min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-ink)] outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label
                htmlFor="lookup-order-code"
                className="mb-1 block text-xs font-bold text-[#0F294A] dark:text-[#FAF8F5]"
              >
                Mã đơn hàng (9 chữ số)
              </label>
              <input
                id="lookup-order-code"
                type="text"
                inputMode="numeric"
                required
                value={orderCodeInput}
                onChange={(e) => setOrderCodeInput(e.target.value)}
                placeholder="VD: 482910375"
                className="font-mono-tabular min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm font-bold text-[var(--text-ink)] outline-none focus:border-[#D4AF37]"
              />
            </div>

            <button
              type="submit"
              disabled={searching}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#0A1D36] disabled:opacity-60 cursor-pointer sm:text-sm"
            >
              {searching ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-[#D4AF37]" />
                  <span>Đang kiểm tra...</span>
                </>
              ) : (
                <>
                  <Search className="h-4 w-4 text-[#D4AF37]" />
                  <span>Tra cứu mã VIP</span>
                </>
              )}
            </button>
          </form>

          {result && (
            result.ok && result.code ? (
              <div className="space-y-3 rounded-2xl border border-[#0F766E]/45 bg-[#F0FDFA] p-4 text-center dark:bg-[#0F766E]/15">
                <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F766E] dark:text-[#5EEAD4]">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Đã tìm thấy mã VIP (Tối đa {result.max_uses ?? 1} tài khoản)</span>
                </p>
                <p className="font-mono-tabular text-2xl font-bold tracking-widest text-[#0F294A] dark:text-[#FAF8F5]">
                  {result.code}
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopy(result.code ?? '')}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D4AF37] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-bold text-[#0F294A] dark:text-[#FAF8F5] cursor-pointer"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-[#0F766E]" /> : <Copy className="h-3.5 w-3.5 text-[#D4AF37]" />}
                    <span>{copied ? 'Đã chép mã' : 'Sao chép'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const foundCode = result.code ?? '';
                      onClose();
                      if (foundCode) onUseCode(foundCode);
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D4AF37] bg-[#D4AF37] px-4 py-1.5 text-xs font-bold text-[#0F294A] hover:bg-[#E5C158] cursor-pointer"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    <span>Dùng mã này kích hoạt ngay</span>
                  </button>
                </div>
              </div>
            ) : (
              <div
                role="status"
                className="rounded-xl border border-[#B45309]/45 bg-[#FFFBEB] p-3.5 text-xs font-medium leading-relaxed text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]"
              >
                {result.message || 'Không tìm thấy đơn hàng khớp thông tin vừa nhập.'}
              </div>
            )
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
