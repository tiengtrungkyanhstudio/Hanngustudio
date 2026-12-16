'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  ImagePlus,
  Layers,
  Loader2,
  Trash2,
  Upload,
} from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import {
  GRAMMAR_DIAGRAM_OPTIONS,
  type GrammarIllustrationRecord,
} from '@/lib/grammarIllustrations';
import { GUEST_VIP_CHECKOUT_AND_GRAMMAR_SQL } from '@/lib/learningSql';
import { compressHeroImageUnderLimit } from '@/lib/profileCovers';
import { getBrowserSupabaseClient } from '@/lib/supabase';

export function AdminGrammarIllustrationsPanel() {
  const { user, profile } = useAuth();
  const isAdmin = Boolean(
    user && isOfficialAdminEmail(user.email) && profile?.role === 'admin'
  );

  const [items, setItems] = useState<GrammarIllustrationRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [missingTable, setMissingTable] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  const [selectedKey, setSelectedKey] = useState<string>(GRAMMAR_DIAGRAM_OPTIONS[0].key);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'info'; text: string } | null>(
    null
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const getAccessToken = useCallback(async () => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token ?? null;
  }, []);

  const loadAdminIllustrations = useCallback(async () => {
    if (!isAdmin) return;
    const token = await getAccessToken();
    if (!token) return;

    setLoading(true);
    try {
      const res = await fetch('/api/admin/grammar-illustrations', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const payload = (await res.json()) as {
        ok?: boolean;
        items?: GrammarIllustrationRecord[];
        missingTable?: boolean;
      };
      if (payload.missingTable) {
        setMissingTable(true);
        setItems([]);
      } else if (payload.ok && Array.isArray(payload.items)) {
        setMissingTable(false);
        setItems(payload.items);
      }
    } catch {
      // Ignore transient error
    } finally {
      setLoading(false);
    }
  }, [getAccessToken, isAdmin]);

  useEffect(() => {
    void loadAdminIllustrations();
  }, [loadAdminIllustrations]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  if (!isAdmin) return null;

  const handleFileSelected = (fileList: FileList | null) => {
    setNotice(null);
    if (!fileList || fileList.length === 0) return;
    const file = fileList[0];
    if (!file.type.startsWith('image/')) {
      setNotice({
        type: 'info',
        text: 'Vui lòng chọn tệp ảnh JPG, PNG hoặc WebP hợp lệ.',
      });
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);

    if (!selectedFile) {
      setNotice({
        type: 'info',
        text: 'Vui lòng chọn ảnh minh họa từ iPad hoặc máy tính của bạn.',
      });
      return;
    }

    const token = await getAccessToken();
    if (!token) return;

    setUploading(true);
    try {
      const compressed = await compressHeroImageUnderLimit(selectedFile, 700 * 1024);
      const uploadFile = new File(
        [compressed.blob],
        `${selectedKey}.${compressed.ext}`,
        { type: compressed.contentType }
      );

      const optionMeta = GRAMMAR_DIAGRAM_OPTIONS.find((item) => item.key === selectedKey);
      const form = new FormData();
      form.append('grammarKey', selectedKey);
      form.append('title', optionMeta?.label ?? selectedKey);
      form.append('file', uploadFile);

      const res = await fetch('/api/admin/grammar-illustrations', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });

      const payload = (await res.json()) as {
        ok?: boolean;
        item?: GrammarIllustrationRecord;
        missingTable?: boolean;
        error?: string;
      };

      if (payload.missingTable) {
        setMissingTable(true);
        setNotice({
          type: 'info',
          text: 'Chưa có bảng grammar_illustrations trên Supabase. Hãy chạy SQL nâng cấp bên dưới.',
        });
        return;
      }

      if (!res.ok || !payload.ok || !payload.item) {
        setNotice({
          type: 'info',
          text: payload.error || 'Không thể tải lên ảnh minh họa ngữ pháp.',
        });
        return;
      }

      setItems((prev) => {
        const filtered = prev.filter((row) => row.grammar_key !== payload.item!.grammar_key);
        return [...filtered, payload.item!].sort((a, b) =>
          a.grammar_key.localeCompare(b.grammar_key)
        );
      });
      setSelectedFile(null);
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        setPreviewUrl('');
      }
      if (fileInputRef.current) fileInputRef.current.value = '';
      setNotice({
        type: 'success',
        text: `Đã cập nhật ảnh minh họa cho "${optionMeta?.label ?? selectedKey}".`,
      });
    } finally {
      setUploading(false);
    }
  };

  const handleToggleActive = async (item: GrammarIllustrationRecord) => {
    const token = await getAccessToken();
    if (!token) return;
    setTogglingId(item.id);
    try {
      const res = await fetch('/api/admin/grammar-illustrations', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id: item.id, is_active: !item.is_active }),
      });
      const payload = (await res.json()) as {
        ok?: boolean;
        item?: GrammarIllustrationRecord;
      };
      if (res.ok && payload.ok && payload.item) {
        setItems((prev) => prev.map((r) => (r.id === item.id ? payload.item! : r)));
      }
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    const token = await getAccessToken();
    if (!token) return;
    setDeletingId(id);
    try {
      const res = await fetch(
        `/api/admin/grammar-illustrations?id=${encodeURIComponent(id)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (res.ok) {
        setItems((prev) => prev.filter((r) => r.id !== id));
      }
    } finally {
      setDeletingId(null);
    }
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(GUEST_VIP_CHECKOUT_AND_GRAMMAR_SQL);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2200);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <section
      id="quan-ly-minh-hoa-ngu-phap"
      aria-label="Quản lý Ảnh Minh Họa 25 Cấu Trúc Ngữ Pháp"
      className="mt-8 rounded-2xl border border-[#D4AF37]/75 bg-[var(--bg-surface)] p-5 shadow-xs sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <div className="space-y-1">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
            <Layers className="h-3.5 w-3.5" />
            <span>Quản trị Admin · Minh họa Cẩm nang E-book</span>
          </p>
          <h2 className="font-display text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-xl">
            Quản Lý Minh Họa 25 Ngữ Pháp, Biến Điệu &amp; 36 Bộ Thủ
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Mỗi ngữ pháp và 36 bộ thủ đều có sẵn Sơ đồ / Vector 2 màu. Khi Admin tải ảnh lên, Cẩm nang E-book &amp; bản Xem thử sẽ ưu tiên hiển thị ảnh tùy chỉnh (bucket <code>grammar-illustrations</code>).
          </p>
        </div>

        <span className="font-mono-tabular rounded-lg border border-[#D4AF37]/55 bg-[#FAF8F5] px-3 py-1 text-xs font-bold text-[#0F294A] dark:bg-[#1E2330] dark:text-[#D4AF37]">
          {items.length} ảnh tùy chỉnh
        </span>
      </div>

      {missingTable && (
        <div className="mt-4 space-y-3 rounded-xl border border-[#B45309]/55 bg-[#FFFBEB] p-4 text-xs text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]">
          <p className="font-bold">
            Chưa khởi tạo bảng <code>grammar_illustrations</code> &amp; bucket <code>grammar-illustrations</code> trên Supabase.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopySql}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-[#0F294A] px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer"
            >
              {copiedSql ? <Check className="h-3.5 w-3.5 text-[#D4AF37]" /> : <Copy className="h-3.5 w-3.5 text-[#D4AF37]" />}
              <span>{copiedSql ? 'Đã chép SQL' : 'Sao chép SQL nâng cấp'}</span>
            </button>
            <button
              type="button"
              onClick={() => void loadAdminIllustrations()}
              className="inline-flex min-h-[38px] items-center rounded-lg border border-[#D4AF37]/50 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F294A] cursor-pointer"
            >
              Kiểm tra lại
            </button>
          </div>
        </div>
      )}

      <form onSubmit={handleUploadSubmit} className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-6">
          <label
            htmlFor="grammar-diagram-select"
            className="block text-xs font-bold text-[#0F294A] dark:text-[#FAF8F5]"
          >
            Chọn Cấu trúc Ngữ pháp (g01_shi → g25_ba_sentence), Biến điệu hoặc Bộ thủ (rad-*)
          </label>
          <select
            id="grammar-diagram-select"
            value={selectedKey}
            onChange={(e) => setSelectedKey(e.target.value)}
            className="min-h-[46px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm font-semibold text-[var(--text-ink)] focus:border-[#D4AF37] focus:outline-none"
          >
            <optgroup label="25 Cấu trúc Ngữ pháp (g01_shi → g25_ba_sentence)">
              {GRAMMAR_DIAGRAM_OPTIONS.filter((opt) => opt.category === 'grammar').map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label} ({opt.subtitle})
                </option>
              ))}
            </optgroup>
            <optgroup label="3 Quy tắc Biến điệu Chương 1 (sandhi-*)">
              {GRAMMAR_DIAGRAM_OPTIONS.filter((opt) => opt.category === 'sandhi').map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label} ({opt.subtitle})
                </option>
              ))}
            </optgroup>
            <optgroup label="36 Bộ thủ Minh họa HSK 1 (rad-*)">
              {GRAMMAR_DIAGRAM_OPTIONS.filter((opt) => opt.category === 'radical').map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label} ({opt.subtitle})
                </option>
              ))}
            </optgroup>
          </select>

          <button
            type="submit"
            disabled={uploading}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#0A1D36] disabled:opacity-60 cursor-pointer"
          >
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#D4AF37]" />
            ) : (
              <Upload className="h-4 w-4 text-[#D4AF37]" />
            )}
            <span>{uploading ? 'Đang tải ảnh minh họa...' : 'Lưu ảnh minh họa cho mục này'}</span>
          </button>
        </div>

        <div className="lg:col-span-6">
          <span className="mb-1.5 block text-xs font-bold text-[#0F294A] dark:text-[#FAF8F5]">
            Ảnh minh họa từ iPad / Máy tính
          </span>
          <label className="flex min-h-[108px] cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border-2 border-dashed border-[#D4AF37]/65 bg-[var(--bg-canvas)] p-3 text-center hover:border-[#D4AF37]">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => handleFileSelected(e.target.files)}
              className="sr-only"
            />
            {previewUrl ? (
              <div className="flex w-full items-center gap-3 text-left">
                <img
                  src={previewUrl}
                  alt="Xem trước ảnh minh họa ngữ pháp"
                  className="h-20 w-28 shrink-0 rounded-lg border border-[#D4AF37]/60 object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                    {selectedFile?.name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#0F766E] dark:text-[#5EEAD4]">
                    Chạm để đổi ảnh khác
                  </p>
                </div>
              </div>
            ) : (
              <>
                <ImagePlus className="h-6 w-6 text-[#D4AF37]" />
                <span className="text-xs font-semibold text-[#0F294A] dark:text-[#FAF8F5]">
                  Chạm để chọn ảnh sơ đồ / ảnh bối cảnh
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">
                  JPG, PNG, WebP (tự động nén gọn nhẹ cho iPad)
                </span>
              </>
            )}
          </label>
        </div>
      </form>

      {notice && (
        <div
          role="status"
          className={`mt-4 rounded-xl border p-3.5 text-xs font-semibold ${
            notice.type === 'success'
              ? 'border-[#0F766E]/45 bg-[#F0FDFA] text-[#0F766E] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]'
              : 'border-[#B45309]/50 bg-[#FFFBEB] text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]'
          }`}
        >
          {notice.text}
        </div>
      )}

      {items.length > 0 && (
        <div className="mt-6 grid grid-cols-1 gap-3.5 border-t border-[var(--border-hairline)] pt-5 md:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <article
              key={item.id}
              className="flex flex-col justify-between overflow-hidden rounded-xl border border-[#D4AF37]/50 bg-[var(--bg-canvas)]"
            >
              <div className="relative h-32 w-full bg-[#FAF8F5]">
                <img
                  src={item.image_url}
                  alt={item.title || item.grammar_key}
                  loading="lazy"
                  className={`h-full w-full object-contain transition-opacity ${
                    item.is_active ? 'opacity-100' : 'opacity-45'
                  }`}
                />
                <span className="font-mono-tabular absolute top-2 left-2 rounded-md bg-[#0F294A] px-2 py-0.5 text-[10px] font-bold text-[#D4AF37]">
                  {item.grammar_key}
                </span>
              </div>
              <div className="space-y-2.5 p-3">
                <p className="truncate text-xs font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                  {item.title || item.grammar_key}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={togglingId === item.id}
                    onClick={() => void handleToggleActive(item)}
                    className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold cursor-pointer"
                  >
                    {item.is_active ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5 text-[#B45309]" />
                        <span>Dùng sơ đồ gốc</span>
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5 text-[#0F766E]" />
                        <span>Bật ảnh này</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={deletingId === item.id}
                    onClick={() => void handleDelete(item.id)}
                    className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-lg border border-[#B45309]/45 bg-[#FFFBEB] px-3 text-xs font-semibold text-[#92400E] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{deletingId === item.id ? '...' : 'Xóa'}</span>
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {loading && items.length === 0 && (
        <p className="mt-4 text-xs text-[var(--text-muted)]">Đang tải danh sách minh họa ngữ pháp...</p>
      )}
    </section>
  );
}
