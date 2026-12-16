'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Check,
  Copy,
  Dumbbell,
  PackageCheck,
  RefreshCw,
  Save,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import { AdminDevicesSection } from '@/components/AdminDevicesSection';
import {
  DEFAULT_HSK1_PRODUCT,
  HSK1_EBOOK_ROUTE,
  formatVndCurrency,
  type DigitalOrderRecord,
  type DigitalProductRecord,
} from '@/lib/digitalProducts';
import { CheckCircle2 } from 'lucide-react';
import {
  DIGITAL_COMMERCE_SETUP_SQL,
  GUEST_VIP_CHECKOUT_AND_GRAMMAR_SQL,
  VIP_2STEP_PERSONALIZATION_SQL,
} from '@/lib/learningSql';
import { getBrowserSupabaseClient } from '@/lib/supabase';

interface AdminDigitalCommercePanelProps {
  onProductUpdated?: (product: DigitalProductRecord) => void;
}

export function AdminDigitalCommercePanel({
  onProductUpdated,
}: AdminDigitalCommercePanelProps) {
  const { user, profile } = useAuth();
  const isAdmin = Boolean(
    user && isOfficialAdminEmail(user.email) && profile?.role === 'admin'
  );

  const [loading, setLoading] = useState(true);
  const [missingTables, setMissingTables] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [product, setProduct] = useState<DigitalProductRecord>(DEFAULT_HSK1_PRODUCT);
  const [orders, setOrders] = useState<DigitalOrderRecord[]>([]);
  const [gatewayStatus, setGatewayStatus] = useState<{
    payosConfigured: boolean;
    sepayConfigured: boolean;
    hasServiceRoleKey: boolean;
  } | null>(null);

  // Editable fields
  const [titleInput, setTitleInput] = useState(DEFAULT_HSK1_PRODUCT.title);
  const [priceInput, setPriceInput] = useState(String(DEFAULT_HSK1_PRODUCT.price_vnd));
  const [originalPriceInput, setOriginalPriceInput] = useState(
    String(DEFAULT_HSK1_PRODUCT.original_price_vnd)
  );
  const [pdfPathInput, setPdfPathInput] = useState(DEFAULT_HSK1_PRODUCT.pdf_storage_path);

  const [savingProduct, setSavingProduct] = useState(false);
  const [approvingOrderCode, setApprovingOrderCode] = useState<number | null>(null);
  const [copiedUpgradeSql, setCopiedUpgradeSql] = useState(false);
  const [copied2StepSql, setCopied2StepSql] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const loadCommerceData = useCallback(async () => {
    if (!isAdmin) return;
    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setLoading(false);
      return;
    }

    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData?.session?.access_token;
    if (!token) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/admin/digital-commerce', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const data = (await res.json()) as {
        ok?: boolean;
        missingTables?: boolean;
        products?: DigitalProductRecord[];
        orders?: DigitalOrderRecord[];
        storageFiles?: Array<{ name: string; size: number; updatedAt: string | null }>;
        gatewayStatus?: {
          payosConfigured: boolean;
          sepayConfigured: boolean;
          hasServiceRoleKey: boolean;
        };
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setNotice({
          type: 'error',
          text: data.error || 'Không thể tải dữ liệu quản trị bán tài liệu số.',
        });
        return;
      }

      setMissingTables(Boolean(data.missingTables));
      if (data.products && data.products[0]) {
        const activeProd = data.products[0];
        setProduct(activeProd);
        setTitleInput(activeProd.title);
        setPriceInput(String(activeProd.price_vnd));
        setOriginalPriceInput(String(activeProd.original_price_vnd));
        setPdfPathInput(activeProd.pdf_storage_path);
      }
      setOrders(data.orders ?? []);
      setGatewayStatus(data.gatewayStatus ?? null);
    } catch {
      setNotice({
        type: 'error',
        text: 'Không thể kết nối máy chủ quản trị bán tài liệu.',
      });
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin) {
      void loadCommerceData();
    }
  }, [isAdmin, loadCommerceData]);

  if (!isAdmin) return null;

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(DIGITAL_COMMERCE_SETUP_SQL);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleCopyUpgradeSql = async () => {
    try {
      await navigator.clipboard.writeText(GUEST_VIP_CHECKOUT_AND_GRAMMAR_SQL);
      setCopiedUpgradeSql(true);
      setTimeout(() => setCopiedUpgradeSql(false), 2200);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleCopy2StepSql = async () => {
    try {
      await navigator.clipboard.writeText(VIP_2STEP_PERSONALIZATION_SQL);
      setCopied2StepSql(true);
      setTimeout(() => setCopied2StepSql(false), 2200);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleApproveOrderAndIssueCode = async (ord: DigitalOrderRecord) => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setApprovingOrderCode(ord.order_code);
    setNotice(null);
    try {
      const { data, error } = await supabase.rpc('complete_order_and_issue_vip_code', {
        p_order_code: ord.order_code,
      });

      if (error) {
        const msg = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase();
        if (msg.includes('complete_order_and_issue_vip_code') || msg.includes('does not exist')) {
          setNotice({
            type: 'error',
            text: 'Chưa có hàm SQL complete_order_and_issue_vip_code trên Supabase. Hãy bấm "Sao chép SQL nâng cấp Khách VIP & 25 Ngữ pháp" và chạy 1 lần trong Supabase SQL Editor.',
          });
        } else {
          setNotice({ type: 'error', text: error.message });
        }
        return;
      }

      const payload = (data && typeof data === 'object' ? data : {}) as {
        ok?: boolean;
        code?: string;
        message?: string;
      };

      if (!payload.ok) {
        setNotice({
          type: 'error',
          text: payload.message || `Không thể duyệt đơn #${ord.order_code}.`,
        });
        return;
      }

      setNotice({
        type: 'success',
        text:
          payload.message ||
          `Đã duyệt đơn #${ord.order_code} và cấp mã VIP ${payload.code ?? ''}.`,
      });
      await loadCommerceData();
    } finally {
      setApprovingOrderCode(null);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData?.session?.access_token;
    if (!token) return;

    setSavingProduct(true);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/digital-commerce', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          slug: product.slug,
          title: titleInput.trim(),
          price_vnd: Number(priceInput),
          original_price_vnd: Number(originalPriceInput),
          pdf_storage_path: pdfPathInput.trim(),
        }),
      });
      const payload = (await res.json()) as {
        ok?: boolean;
        product?: DigitalProductRecord;
        error?: string;
      };
      if (!res.ok || !payload.ok || !payload.product) {
        setNotice({ type: 'error', text: payload.error || 'Không thể lưu thông tin gói.' });
        return;
      }

      setProduct(payload.product);
      setPdfPathInput(payload.product.pdf_storage_path);
      onProductUpdated?.(payload.product);
      setNotice({
        type: 'success',
        text: 'Đã cập nhật giá bán và thông tin gói tài liệu HSK 1 (3.0).',
      });
    } finally {
      setSavingProduct(false);
    }
  };

  const paidOrdersCount = orders.filter((o) => o.status === 'paid').length;
  const totalRevenue = orders
    .filter((o) => o.status === 'paid')
    .reduce((acc, cur) => acc + cur.amount_vnd, 0);

  return (
    <section
      aria-labelledby="admin-digital-commerce-heading"
      className="mt-10 rounded-2xl border border-[#D4AF37]/70 bg-[var(--bg-surface)] p-5 shadow-2xs sm:p-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
            <ShoppingBag className="h-4 w-4" />
            <span>Quản trị Admin · Bảng digital_products, orders &amp; Sách Điện Tử Tương Tác</span>
          </p>
          <h2
            id="admin-digital-commerce-heading"
            className="font-display mt-1 text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5]"
          >
            Quản lý Gói Tài Liệu Số &amp; Đơn Hàng VietQR
          </h2>
          {gatewayStatus && (
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Cổng thanh toán:{' '}
              <strong>
                {gatewayStatus.payosConfigured
                  ? 'PayOS (Đã cấu hình)'
                  : gatewayStatus.sepayConfigured
                  ? 'SePay (Đã cấu hình)'
                  : 'Chế độ kiểm thử Admin (Chưa gắn key PayOS/SePay)'}
              </strong>{' '}
              · Quyền quản trị Service Key:{' '}
              <strong>{gatewayStatus.hasServiceRoleKey ? 'Sẵn sàng' : 'Chưa cấu hình'}</strong>
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopy2StepSql()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-[#0F294A] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0A1D36] cursor-pointer"
          >
            {copied2StepSql ? (
              <Check className="h-3.5 w-3.5 text-[#D4AF37]" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-[#D4AF37]" />
            )}
            <span>{copied2StepSql ? 'Đã chép SQL 2 Bước' : 'SQL Lộ trình 2 Bước VIP'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopyUpgradeSql()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-[#D4AF37] px-3 py-1.5 text-xs font-bold text-[#0F294A] hover:bg-[#E5C158] cursor-pointer"
          >
            {copiedUpgradeSql ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>
              {copiedUpgradeSql ? 'Đã chép SQL nâng cấp' : 'Sao chép SQL Khách VIP & 25 Ngữ pháp'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopySql()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4AF37]/70 bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer"
          >
            {copiedSql ? <Check className="h-3.5 w-3.5 text-[#0F766E]" /> : <Copy className="h-3.5 w-3.5 text-[#D4AF37]" />}
            <span>{copiedSql ? 'Đã chép SQL' : 'SQL bảng cơ bản'}</span>
          </button>

          <button
            type="button"
            onClick={() => void loadCommerceData()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] hover:border-[#D4AF37] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {missingTables && (
        <div className="mt-4 rounded-xl border border-[#D4AF37] bg-[#FFFBEB] p-4 text-xs leading-relaxed text-[#92400E] dark:bg-[#2A2212] dark:text-[#FDE68A]">
          <p className="font-bold">
            Supabase chưa có bảng digital_products hoặc orders.
          </p>
          <p className="mt-1">
            Hãy bấm nút <strong>&ldquo;Sao chép SQL cấu trúc bảng&rdquo;</strong> ở góc trên và chạy trong Supabase SQL Editor để kích hoạt đầy đủ luồng đơn hàng &amp; mở khóa Sách Điện Tử Tương Tác.
          </p>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className={`mt-4 rounded-xl border px-4 py-3 text-xs font-medium ${
            notice.type === 'success'
              ? 'border-[#0F766E]/35 bg-[#F0FDFA] text-[#0F766E] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]'
              : 'border-[#B45309]/45 bg-[#FFFBEB] text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]'
          }`}
        >
          {notice.text}
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Left: Product Pricing & Metadata Form */}
        <form
          onSubmit={handleSaveProduct}
          className="space-y-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 sm:p-5"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
            <PackageCheck className="h-4 w-4 text-[#D4AF37]" />
            <span>Cấu hình gói sản phẩm ({product.slug})</span>
          </div>

          <div>
            <label
              htmlFor="dc-title"
              className="mb-1 block text-xs font-semibold text-[var(--text-ink)]"
            >
              Tên hiển thị gói sản phẩm
            </label>
            <input
              id="dc-title"
              type="text"
              required
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-ink)]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="dc-price"
                className="mb-1 block text-xs font-semibold text-[var(--text-ink)]"
              >
                Giá bán ưu đãi (VNĐ)
              </label>
              <input
                id="dc-price"
                type="number"
                min={1000}
                step={1000}
                required
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                className="font-mono-tabular min-h-[42px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-ink)]"
              />
            </div>

            <div>
              <label
                htmlFor="dc-orig-price"
                className="mb-1 block text-xs font-semibold text-[var(--text-ink)]"
              >
                Giá gốc gạch ngang (VNĐ)
              </label>
              <input
                id="dc-orig-price"
                type="number"
                min={1000}
                step={1000}
                required
                value={originalPriceInput}
                onChange={(e) => setOriginalPriceInput(e.target.value)}
                className="font-mono-tabular min-h-[42px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-ink)]"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingProduct}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 py-2 text-xs font-bold text-white hover:bg-[#0A1D36] disabled:opacity-55 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>{savingProduct ? 'Đang lưu...' : 'Lưu giá & thông tin gói'}</span>
            </button>
          </div>
        </form>

        {/* Right: Interactive Web E-book & Practice Room Overview */}
        <div className="flex flex-col justify-between space-y-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 sm:p-5">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
              <Sparkles className="h-4 w-4 text-[#D4AF37]" />
              <span>Mô hình Sách Điện Tử Tương Tác Trực Tiếp Trên Web</span>
            </div>

            <p className="text-xs leading-relaxed text-[var(--text-muted)]">
              Phần tài liệu HSK 1 (3.0) đã được chuyển sang <strong>Cẩm Nang Tương Tác</strong> chạy trực tiếp trên trình duyệt — bỏ hoàn toàn việc tải file PDF thô. Tài khoản Admin và học viên đã kích hoạt gói được mở khóa cả 2 khu vực dưới đây (áp dụng giới hạn 5 thiết bị/tài khoản thường):
            </p>

            <ul className="space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 text-xs text-[var(--text-ink)]">
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F766E]" />
                <span>
                  <strong>Cẩm Nang Tương Tác (/tai-lieu/cam-nang-hsk1):</strong> Lộ trình 4 bước, bảng thanh điệu &amp; biến điệu, từ vựng 8 chủ đề, 25 cấu trúc ngữ pháp kèm giọng Bắc Kinh 1.0x / 0.75x và nút In / Lưu PDF có watermark cá nhân.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F766E]" />
                <span>
                  <strong>Phòng Luyện Tập HSK 1 (/tai-lieu/luyen-tap-hsk1):</strong> 4 chuyên đề thực chiến tương tác &amp; tự chấm điểm lưu lịch sử học tập.
                </span>
              </li>
            </ul>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <Link
              href={HSK1_EBOOK_ROUTE}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#D4AF37] px-4 py-2 text-xs font-bold text-[#0F294A] hover:bg-[#E5C158]"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Mở Cẩm Nang Tương Tác</span>
            </Link>
            <Link
              href="/tai-lieu/luyen-tap-hsk1"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#0F294A] bg-[#0F294A] px-4 py-2 text-xs font-bold text-white hover:bg-[#0A1D36]"
            >
              <Dumbbell className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>Vào Phòng Luyện Tập</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Orders Table */}
      <div className="mt-6 border-t border-[var(--border-hairline)] pt-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
            Danh sách đơn hàng (orders · {orders.length} đơn)
          </h3>
          <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
            <span>
              Đã thanh toán:{' '}
              <strong className="font-mono-tabular text-[#0F766E] dark:text-[#2DD4BF]">
                {paidOrdersCount}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Doanh thu:{' '}
              <strong className="font-mono-tabular text-[#B45309] dark:text-[#D4AF37]">
                {formatVndCurrency(totalRevenue)}
              </strong>
            </span>
          </div>
        </div>

        {loading ? (
          <p className="py-4 text-xs text-[var(--text-muted)]">Đang tải bảng đơn hàng...</p>
        ) : orders.length === 0 ? (
          <p className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-xs text-[var(--text-muted)]">
            Chưa có đơn hàng nào trong bảng orders.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[var(--border-hairline)]">
            <table className="w-full min-w-[820px] border-collapse text-left text-xs">
              <thead className="bg-[#0F294A] text-[#FAF8F5]">
                <tr>
                  <th className="px-3.5 py-2.5 font-semibold">Mã đơn</th>
                  <th className="px-3.5 py-2.5 font-semibold">Liên hệ nhận mã / Email</th>
                  <th className="px-3.5 py-2.5 font-semibold">Gói &amp; Số tiền</th>
                  <th className="px-3.5 py-2.5 font-semibold">Mã VIP đã cấp</th>
                  <th className="px-3.5 py-2.5 font-semibold">Trạng thái</th>
                  <th className="px-3.5 py-2.5 font-semibold">Thời gian</th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                {orders.map((ord) => {
                  const isPending = ord.status === 'pending';
                  const isApproving = approvingOrderCode === ord.order_code;
                  return (
                    <tr
                      key={ord.id}
                      className={
                        isPending
                          ? 'bg-[#FFFBEB]/70 hover:bg-[#FEF3C7]/60 dark:bg-[#2A2212]/40'
                          : 'hover:bg-[var(--bg-subtle)]/50'
                      }
                    >
                      <td className="font-mono-tabular px-3.5 py-2.5 font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                        #{ord.order_code}
                      </td>
                      <td className="px-3.5 py-2.5 text-[var(--text-ink)]">
                        <p className="font-medium">
                          {ord.buyer_contact || ord.user_email || (ord.user_id ? ord.user_id.slice(0, 8) : 'Khách')}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          Kênh: {ord.payment_provider}
                        </p>
                      </td>
                      <td className="px-3.5 py-2.5">
                        <p className="font-mono-tabular font-semibold text-[#B45309] dark:text-[#D4AF37]">
                          {formatVndCurrency(ord.amount_vnd)}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {ord.max_uses > 1 ? `Gói ${ord.max_uses} người` : 'Gói 1 người'}
                        </p>
                      </td>
                      <td className="px-3.5 py-2.5">
                        {ord.issued_code ? (
                          <code className="font-mono-tabular rounded border border-[#D4AF37]/60 bg-[var(--bg-surface)] px-2 py-0.5 font-bold text-[#0F294A] dark:text-[#D4AF37]">
                            {ord.issued_code}
                          </code>
                        ) : (
                          <span className="text-[var(--text-muted)]">—</span>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <span
                          className={`font-semibold ${
                            ord.status === 'paid'
                              ? 'text-[#0F766E] dark:text-[#2DD4BF]'
                              : 'text-[#B45309] dark:text-[#FCD34D]'
                          }`}
                        >
                          {ord.status === 'paid' ? 'Đã thanh toán' : 'Chờ xác nhận'}
                        </span>
                      </td>
                      <td className="font-mono-tabular px-3.5 py-2.5 text-[var(--text-muted)]">
                        {new Date(ord.paid_at || ord.created_at).toLocaleString('vi-VN')}
                      </td>
                      <td className="px-3.5 py-2.5 text-right">
                        {isPending ? (
                          <button
                            type="button"
                            disabled={isApproving}
                            onClick={() => void handleApproveOrderAndIssueCode(ord)}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-[#D4AF37] px-3 py-1 text-[11px] font-bold text-[#0F294A] hover:bg-[#E5C158] disabled:opacity-60 whitespace-nowrap cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>
                              {isApproving ? 'Đang cấp mã...' : 'Duyệt đơn & Cấp mã VIP'}
                            </span>
                          </button>
                        ) : (
                          <span className="text-[11px] font-medium text-[#0F766E] dark:text-[#5EEAD4]">
                            Hoàn tất
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <AdminDevicesSection />
    </section>
  );
}
