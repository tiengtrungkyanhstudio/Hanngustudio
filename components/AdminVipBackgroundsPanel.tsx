'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  Moon,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import { useVipTheme } from '@/components/VipThemeProvider';
import { VIP_THEMES_AND_ANALYTICS_SQL } from '@/lib/learningSql';
import { compressHeroImageUnderLimit } from '@/lib/profileCovers';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import type { VipBackgroundRecord, VipTextContrast } from '@/lib/vipThemes';

export function AdminVipBackgroundsPanel() {
  const { user, profile } = useAuth();
  const { refreshThemes } = useVipTheme();
  const isAdmin = Boolean(
    user && isOfficialAdminEmail(user.email) && profile?.role === 'admin'
  );

  const [items, setItems] = useState<VipBackgroundRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [missingTable, setMissingTable] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  const [themeName, setThemeName] = useState('');
  const [textContrast, setTextContrast] = useState<VipTextContrast>('light');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [uploading, setUploading] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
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

  const loadAdminBackgrounds = useCallback(async () => {
    if (!isAdmin) return;
    const token = await getAccessToken();
    if (!token) return;

    setLoading(true);
    try {
      const res = await fetch('/api/admin/vip-backgrounds', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: 'no-store',
      });
      const payload = (await res.json()) as {
        ok?: boolean;
        items?: VipBackgroundRecord[];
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
    void loadAdminBackgrounds();
  }, [loadAdminBackgrounds]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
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
        text: 'Vui lòng chọn tệp hình ảnh hợp lệ (JPG, PNG hoặc WebP).',
      });
      return;
    }
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));

    if (!themeName.trim()) {
      const base = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ').trim();
      if (base) {
        setThemeName(base.slice(0, 60));
      }
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);

    const cleanName = themeName.trim();
    if (!cleanName) {
      setNotice({
        type: 'info',
        text: 'Vui lòng nhập Tên giao diện (ví dụ: Thư Phòng Thủy Mặc).',
      });
      return;
    }
    if (!selectedFile) {
      setNotice({
        type: 'info',
        text: 'Vui lòng chọn ảnh nền từ iPad hoặc máy tính của bạn.',
      });
      return;
    }

    const token = await getAccessToken();
    if (!token) {
      setNotice({
        type: 'info',
        text: 'Phiên đăng nhập đã hết hạn, vui lòng tải lại trang.',
      });
      return;
    }

    setUploading(true);
    try {
      const compressed = await compressHeroImageUnderLimit(selectedFile, 900 * 1024);
      const uploadBlob = compressed.blob;
      const uploadFile = new File(
        [uploadBlob],
        `vip-theme.${compressed.ext}`,
        { type: compressed.contentType }
      );

      const form = new FormData();
      form.append('name', cleanName);
      form.append('textContrast', textContrast);
      form.append('file', uploadFile);

      const res = await fetch('/api/admin/vip-backgrounds', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: form,
      });

      const payload = (await res.json()) as {
        ok?: boolean;
        item?: VipBackgroundRecord;
        missingTable?: boolean;
        error?: string;
      };

      if (payload.missingTable) {
        setMissingTable(true);
        setNotice({
          type: 'info',
          text: 'Cần chạy SQL khởi tạo bảng vip_backgrounds & bucket site-backgrounds trước.',
        });
        return;
      }

      if (!res.ok || !payload.ok || !payload.item) {
        setNotice({
          type: 'info',
          text: payload.error ?? 'Chưa tải lên được hình nền VIP.',
        });
        return;
      }

      setItems((prev) => [payload.item!, ...prev]);
      setThemeName('');
      setSelectedFile(null);
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        setPreviewUrl('');
      }
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setNotice({
        type: 'success',
        text: `Đã tải lên & kích hoạt giao diện VIP "${payload.item.name}" thành công.`,
      });
      await refreshThemes();
    } catch {
      setNotice({
        type: 'info',
        text: 'Có lỗi mạng khi tải lên hình nền. Vui lòng thử lại.',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleToggleActive = async (item: VipBackgroundRecord) => {
    const token = await getAccessToken();
    if (!token) return;

    setTogglingId(item.id);
    try {
      const res = await fetch('/api/admin/vip-backgrounds', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          id: item.id,
          is_active: !item.is_active,
        }),
      });
      const payload = (await res.json()) as {
        ok?: boolean;
        item?: VipBackgroundRecord;
      };
      if (res.ok && payload.ok && payload.item) {
        setItems((prev) =>
          prev.map((row) => (row.id === item.id ? payload.item! : row))
        );
        await refreshThemes();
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
        `/api/admin/vip-backgrounds?id=${encodeURIComponent(id)}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      if (res.ok) {
        setItems((prev) => prev.filter((row) => row.id !== id));
        setConfirmDeleteId(null);
        await refreshThemes();
      }
    } finally {
      setDeletingId(null);
    }
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(VIP_THEMES_AND_ANALYTICS_SQL);
      setCopiedSql(true);
      window.setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      // Ignore clipboard restriction
    }
  };

  return (
    <section
      id="quan-ly-nen-vip"
      aria-label="Quản Lý Hình Nền Độc Quyền VIP"
      className="mt-8 rounded-2xl border border-[#D4AF37]/75 bg-[var(--bg-surface)] p-5 shadow-xs sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <div className="space-y-1">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
            <Crown className="h-3.5 w-3.5" />
            <span>Khu vực Quản trị Admin</span>
          </p>
          <h2 className="font-display text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-xl">
            Quản Lý Hình Nền Độc Quyền (VIP)
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Chọn ảnh trực tiếp từ iPad hoặc máy tính để tải lên bucket <code>site-backgrounds</code> — học viên sở hữu Trọn Bộ HSK 1 (3.0) có thể đổi giao diện toàn trang.
          </p>
        </div>

        <span className="font-mono-tabular rounded-lg border border-[#D4AF37]/55 bg-[#FAF8F5] px-3 py-1 text-xs font-bold text-[#0F294A] dark:bg-[#1E2330] dark:text-[#D4AF37]">
          {items.length} giao diện
        </span>
      </div>

      {missingTable && (
        <div className="mt-4 space-y-3 rounded-xl border border-[#B45309]/55 bg-[#FFFBEB] p-4 text-xs text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]">
          <p className="font-bold">
            Chưa khởi tạo bảng <code>vip_backgrounds</code>, bucket <code>site-backgrounds</code> &amp; bảng <code>user_learning_analytics</code> trên Supabase.
          </p>
          <p>
            Hãy sao chép đoạn SQL bên dưới và chạy trong Supabase SQL Editor (1 lần duy nhất):
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopySql}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-[#0F294A] px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer"
            >
              {copiedSql ? <Check className="h-3.5 w-3.5 text-[#D4AF37]" /> : <Copy className="h-3.5 w-3.5 text-[#D4AF37]" />}
              <span>{copiedSql ? 'Đã sao chép SQL' : 'Sao chép SQL thiết lập VIP Themes & Lộ trình'}</span>
            </button>
            <button
              type="button"
              onClick={() => void loadAdminBackgrounds()}
              className="inline-flex min-h-[38px] items-center rounded-lg border border-[#D4AF37]/50 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F294A] cursor-pointer"
            >
              Kiểm tra lại
            </button>
          </div>
        </div>
      )}

      {/* Upload Form (Optimized for iPad touch targets) */}
      <form onSubmit={handleUploadSubmit} className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          <div>
            <label
              htmlFor="vip-theme-name-input"
              className="mb-1.5 block text-xs font-bold text-[#0F294A] dark:text-[#FAF8F5]"
            >
              Tên giao diện VIP
            </label>
            <input
              id="vip-theme-name-input"
              type="text"
              maxLength={80}
              value={themeName}
              onChange={(e) => setThemeName(e.target.value)}
              placeholder="Ví dụ: Thư Phòng Thủy Mặc, Cố Cung Hoàng Hôn..."
              className="min-h-[46px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-ink)] focus:border-[#D4AF37] focus:outline-none"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-bold text-[#0F294A] dark:text-[#FAF8F5]">
              Chế độ tương phản chữ &amp; thẻ kính mờ
            </span>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setTextContrast('light')}
                className={`flex min-h-[48px] items-center gap-2.5 rounded-xl border-2 px-3.5 py-2 text-left text-xs font-bold transition-colors cursor-pointer ${
                  textContrast === 'light'
                    ? 'border-[#D4AF37] bg-[#FAF8F5] text-[#0F294A]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)]'
                }`}
              >
                <Sun className="h-4 w-4 shrink-0 text-[#B45309]" />
                <span>
                  Nền sáng – Chữ tối
                  <span className="block text-[10px] font-normal opacity-80">
                    Kính mờ Trắng ngà #FAF8F5
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => setTextContrast('dark')}
                className={`flex min-h-[48px] items-center gap-2.5 rounded-xl border-2 px-3.5 py-2 text-left text-xs font-bold transition-colors cursor-pointer ${
                  textContrast === 'dark'
                    ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)]'
                }`}
              >
                <Moon className="h-4 w-4 shrink-0 text-[#D4AF37]" />
                <span>
                  Nền tối – Chữ sáng
                  <span className="block text-[10px] font-normal opacity-80">
                    Kính mờ Xanh lam #0F294A
                  </span>
                </span>
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-3 lg:col-span-5">
          <div>
            <span className="mb-1.5 block text-xs font-bold text-[#0F294A] dark:text-[#FAF8F5]">
              Chọn ảnh nền từ thiết bị
            </span>
            <label className="flex min-h-[112px] cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border-2 border-dashed border-[#D4AF37]/65 bg-[var(--bg-canvas)] p-3 text-center transition-colors hover:border-[#D4AF37]">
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
                    alt="Xem trước ảnh nền VIP"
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
                    Chạm để chọn ảnh từ Thư viện / Tệp trên iPad
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    Hỗ trợ JPG, PNG, WebP (tự động nén mượt nét)
                  </span>
                </>
              )}
            </label>
          </div>

          <button
            type="submit"
            disabled={uploading}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#0A1D36] disabled:opacity-60 cursor-pointer"
          >
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#D4AF37]" />
            ) : (
              <Upload className="h-4 w-4 text-[#D4AF37]" />
            )}
            <span>{uploading ? 'Đang tải ảnh nền VIP...' : 'Lưu & Xuất bản Hình nền VIP'}</span>
          </button>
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

      {/* Existing VIP Backgrounds List */}
      <div className="mt-6 space-y-3 border-t border-[var(--border-hairline)] pt-5">
        <h3 className="text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
          Danh sách Hình nền VIP đã tải lên
        </h3>

        {loading && items.length === 0 ? (
          <div className="flex items-center gap-2 py-4 text-xs text-[var(--text-muted)]">
            <Loader2 className="h-4 w-4 animate-spin text-[#D4AF37]" />
            <span>Đang tải danh sách hình nền...</span>
          </div>
        ) : items.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            Chưa có hình nền VIP nào. Hãy tải lên ảnh đầu tiên bằng biểu mẫu phía trên.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <article
                key={item.id}
                className="flex flex-col justify-between overflow-hidden rounded-xl border border-[#D4AF37]/50 bg-[var(--bg-canvas)]"
              >
                <div className="relative h-32 w-full overflow-hidden bg-[#0F294A]">
                  <img
                    src={item.image_url}
                    alt={item.name}
                    className={`h-full w-full object-cover transition-opacity ${
                      item.is_active ? 'opacity-100' : 'opacity-45'
                    }`}
                  />
                  <span
                    className={`absolute top-2 left-2 inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                      item.is_active
                        ? 'bg-[#0F766E] text-white'
                        : 'bg-[#0F294A]/90 text-[#FCD34D]'
                    }`}
                  >
                    {item.is_active ? 'Đang bật' : 'Đang ẩn'}
                  </span>
                </div>

                <div className="space-y-3 p-3.5">
                  <div>
                    <p className="truncate text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                      {item.name}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                      {item.text_contrast === 'dark'
                        ? 'Nền tối – Chữ sáng'
                        : 'Nền sáng – Chữ tối'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-2.5">
                    <button
                      type="button"
                      disabled={togglingId === item.id}
                      onClick={() => void handleToggleActive(item)}
                      className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer"
                    >
                      {item.is_active ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5 text-[#B45309]" />
                          <span>Tắt</span>
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5 text-[#0F766E]" />
                          <span>Bật</span>
                        </>
                      )}
                    </button>

                    {confirmDeleteId === item.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={deletingId === item.id}
                          onClick={() => void handleDelete(item.id)}
                          className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-[#B45309] bg-[#B45309] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                        >
                          {deletingId === item.id ? 'Đang xóa...' : 'Xác nhận xóa'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                        >
                          Hủy
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-[#B45309]/45 bg-[#FFFBEB] px-3 py-1.5 text-xs font-semibold text-[#92400E] hover:border-[#B45309] dark:bg-[#2A2212] dark:text-[#FCD34D] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Xóa</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
