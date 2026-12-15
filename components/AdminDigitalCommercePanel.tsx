'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  FileUp,
  Lock,
  PackageCheck,
  RefreshCw,
  Save,
  ShoppingBag,
} from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import { AdminDevicesSection } from '@/components/AdminDevicesSection';
import {
  DEFAULT_HSK1_PRODUCT,
  formatVndCurrency,
  type DigitalOrderRecord,
  type DigitalProductRecord,
} from '@/lib/digitalProducts';
import { DIGITAL_COMMERCE_SETUP_SQL } from '@/lib/learningSql';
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
  const [storageFiles, setStorageFiles] = useState<
    Array<{ name: string; size: number; updatedAt: string | null }>
  >([]);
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
  const [selectedPdf, setSelectedPdf] = useState<File | null>(null);

  const [savingProduct, setSavingProduct] = useState(false);
  const [uploadingPdf, setUploadingPdf] = useState(false);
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
      setStorageFiles(data.storageFiles ?? []);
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

  const handleUploadPdf = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPdf) {
      setNotice({ type: 'error', text: 'Vui lòng chọn tệp PDF để tải lên Private Bucket.' });
      return;
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData?.session?.access_token;
    if (!token) return;

    setUploadingPdf(true);
    setNotice(null);
    try {
      const formData = new FormData();
      formData.append('file', selectedPdf);
      formData.append('productSlug', product.slug);

      const res = await fetch('/api/admin/digital-commerce', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      const payload = (await res.json()) as {
        ok?: boolean;
        storagePath?: string;
        error?: string;
      };

      if (!res.ok || !payload.ok || !payload.storagePath) {
        setNotice({ type: 'error', text: payload.error || 'Tải tệp PDF lên thất bại.' });
        return;
      }

      setPdfPathInput(payload.storagePath);
      setSelectedPdf(null);
      setNotice({
        type: 'success',
        text: `Đã tải file PDF lên Private Bucket "premium-materials" (${payload.storagePath}) và cập nhật đường dẫn tải bảo mật.`,
      });
      await loadCommerceData();
    } finally {
      setUploadingPdf(false);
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
            <span>Quản trị Admin · Bảng digital_products, orders &amp; Private Bucket premium-materials</span>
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
              · Signed URL Service Key:{' '}
              <strong>{gatewayStatus.hasServiceRoleKey ? 'Sẵn sàng' : 'Chưa cấu hình'}</strong>
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopySql()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4AF37]/70 bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer"
          >
            {copiedSql ? <Check className="h-3.5 w-3.5 text-[#0F766E]" /> : <Copy className="h-3.5 w-3.5 text-[#D4AF37]" />}
            <span>{copiedSql ? 'Đã chép SQL' : 'Sao chép SQL bảng & Bucket'}</span>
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
            Supabase chưa có bảng digital_products / orders hoặc Private Bucket premium-materials.
          </p>
          <p className="mt-1">
            Hãy bấm nút <strong>&ldquo;Sao chép SQL bảng &amp; Bucket&rdquo;</strong> ở góc trên và chạy trong Supabase SQL Editor để kích hoạt đầy đủ luồng đơn hàng &amp; tải file bảo mật.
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

          <div>
            <label
              htmlFor="dc-pdf-path"
              className="mb-1 block text-xs font-semibold text-[var(--text-ink)]"
            >
              Đường dẫn file trong Private Bucket (premium-materials)
            </label>
            <input
              id="dc-pdf-path"
              type="text"
              required
              value={pdfPathInput}
              onChange={(e) => setPdfPathInput(e.target.value)}
              className="font-mono min-h-[42px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-ink)]"
            />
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

        {/* Right: Direct PDF Upload to Private Bucket premium-materials */}
        <form
          onSubmit={handleUploadPdf}
          className="flex flex-col justify-between space-y-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 sm:p-5"
        >
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
              <Lock className="h-4 w-4 text-[#D4AF37]" />
              <span>Tải Cẩm nang PDF lên Private Bucket (premium-materials)</span>
            </div>

            <p className="text-xs leading-relaxed text-[var(--text-muted)]">
              File tải lên được khóa kín quyền công khai. Chỉ học viên có đơn hàng{' '}
              <code className="font-mono">paid</code> mới được cấp link tải Signed URL 60 giây.
            </p>

            <div>
              <label
                htmlFor="dc-pdf-file"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-ink)]"
              >
                Chọn file PDF Cẩm nang HSK 1 (3.0) (tối đa 50MB)
              </label>
              <input
                id="dc-pdf-file"
                type="file"
                accept=".pdf,application/pdf"
                onChange={(e) => setSelectedPdf(e.target.files?.[0] ?? null)}
                className="block w-full cursor-pointer rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-ink)]"
              />
            </div>

            {storageFiles.length > 0 && (
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 text-xs">
                <p className="font-semibold text-[#0F294A] dark:text-[#D4AF37]">
                  File hiện có trong Private Bucket:
                </p>
                <ul className="mt-1.5 space-y-1 text-[var(--text-muted)]">
                  {storageFiles.slice(0, 4).map((f) => (
                    <li key={f.name} className="flex items-center justify-between gap-2 font-mono text-[11px]">
                      <span className="truncate">{f.name}</span>
                      <span className="shrink-0 font-mono-tabular">
                        {f.size > 0 ? `${(f.size / 1024 / 1024).toFixed(2)} MB` : 'PDF'}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={uploadingPdf || !selectedPdf}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#D4AF37] px-4 py-2 text-xs font-bold text-[#0F294A] hover:bg-[#E5C158] disabled:opacity-50 cursor-pointer"
            >
              <FileUp className="h-3.5 w-3.5" />
              <span>{uploadingPdf ? 'Đang tải lên Storage...' : 'Tải PDF lên Private Bucket'}</span>
            </button>
          </div>
        </form>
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
            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
              <thead className="bg-[#0F294A] text-[#FAF8F5]">
                <tr>
                  <th className="px-3.5 py-2.5 font-semibold">Mã đơn</th>
                  <th className="px-3.5 py-2.5 font-semibold">Email học viên</th>
                  <th className="px-3.5 py-2.5 font-semibold">Số tiền</th>
                  <th className="px-3.5 py-2.5 font-semibold">Kênh</th>
                  <th className="px-3.5 py-2.5 font-semibold">Trạng thái</th>
                  <th className="px-3.5 py-2.5 font-semibold">Thời gian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                {orders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-[var(--bg-subtle)]/50">
                    <td className="font-mono-tabular px-3.5 py-2.5 font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                      #{ord.order_code}
                    </td>
                    <td className="px-3.5 py-2.5 text-[var(--text-ink)]">
                      {ord.user_email || ord.user_id.slice(0, 8)}
                    </td>
                    <td className="font-mono-tabular px-3.5 py-2.5 font-semibold text-[#B45309] dark:text-[#D4AF37]">
                      {formatVndCurrency(ord.amount_vnd)}
                    </td>
                    <td className="px-3.5 py-2.5 text-[var(--text-muted)]">
                      {ord.payment_provider}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <span
                        className={`font-semibold ${
                          ord.status === 'paid'
                            ? 'text-[#0F766E] dark:text-[#2DD4BF]'
                            : 'text-[#B45309] dark:text-[#FCD34D]'
                        }`}
                      >
                        {ord.status === 'paid' ? 'Đã thanh toán' : 'Chờ thanh toán'}
                      </span>
                    </td>
                    <td className="font-mono-tabular px-3.5 py-2.5 text-[var(--text-muted)]">
                      {new Date(ord.paid_at || ord.created_at).toLocaleString('vi-VN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <AdminDevicesSection />
    </section>
  );
}
