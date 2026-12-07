'use client';

import React, { useEffect, useState } from 'react';
import {
  Image as ImageIcon,
  Link2,
  Plus,
  Save,
  Shuffle,
  Trash2,
  Upload,
} from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import { useSiteSettings } from '@/components/SiteSettingsProvider';
import { blobToDataUrl, compressHeroImageUnderLimit } from '@/lib/profileCovers';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import {
  DEFAULT_HERO_IMAGES,
  parseHeroImages,
  sanitizeHeroImageUrl,
  slugifyVietnamese,
} from '@/lib/types';

export function AdminHeroImagesPanel() {
  const { user, profile } = useAuth();
  const { settings, saveHeroImages } = useSiteSettings();
  const isAdmin = Boolean(
    user && isOfficialAdminEmail(user.email) && profile?.role === 'admin'
  );

  const [draftUrls, setDraftUrls] = useState<string[]>(() =>
    parseHeroImages(settings.hero_images)
  );
  const [urlInput, setUrlInput] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  useEffect(() => {
    setDraftUrls(parseHeroImages(settings.hero_images));
  }, [settings.hero_images]);

  if (!isAdmin) return null;

  const handleAddUrl = (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);

    const safeUrl = sanitizeHeroImageUrl(urlInput);
    if (!safeUrl) {
      setNotice({
        type: 'error',
        text: 'Đường dẫn ảnh không hợp lệ. Hãy nhập URL https://... hoặc đường dẫn /images/...',
      });
      return;
    }

    if (draftUrls.includes(safeUrl)) {
      setNotice({
        type: 'error',
        text: 'Ảnh này đã có trong danh sách kho ảnh bìa.',
      });
      return;
    }

    if (draftUrls.length >= 24) {
      setNotice({
        type: 'error',
        text: 'Kho ảnh bìa hỗ trợ tối đa 24 ảnh để đảm bảo tốc độ tải trang.',
      });
      return;
    }

    setDraftUrls((prev) => [...prev, safeUrl]);
    setUrlInput('');
    setNotice({
      type: 'success',
      text: 'Đã thêm ảnh vào danh sách xem trước. Hãy bấm "Lưu kho ảnh bìa" để áp dụng ra trang chủ.',
    });
  };

  const handleUploadFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setNotice(null);

    const files = Array.from(fileList);
    const availableSlots = Math.max(0, 24 - draftUrls.length);
    if (availableSlots === 0) {
      setNotice({
        type: 'error',
        text: 'Kho ảnh bìa đã đạt tối đa 24 ảnh. Hãy xóa bớt trước khi tải thêm.',
      });
      return;
    }

    const selectedFiles = files.slice(0, availableSlots);
    const supabase = getBrowserSupabaseClient();
    setUploading(true);

    try {
      const addedUrls: string[] = [];
      let compressedCount = 0;

      for (let i = 0; i < selectedFiles.length; i += 1) {
        const file = selectedFiles[i];
        if (!file.type.startsWith('image/')) {
          continue;
        }

        const compressed = await compressHeroImageUnderLimit(file, 320 * 1024);
        compressedCount += 1;

        let finalUrl: string | undefined;

        if (supabase) {
          const cleanName =
            slugifyVietnamese(file.name.replace(/\.[^/.]+$/, '')) || 'hero-cover';
          const storagePath = `hero-covers/${Date.now()}-${i}-${cleanName}.${compressed.ext}`;
          const { error: uploadErr } = await supabase.storage
            .from('vocab-media')
            .upload(storagePath, compressed.blob, {
              contentType: compressed.contentType,
              upsert: false,
            });

          if (!uploadErr) {
            const { data: pubData } = supabase.storage
              .from('vocab-media')
              .getPublicUrl(storagePath);
            finalUrl = sanitizeHeroImageUrl(pubData?.publicUrl);
          }
        }

        if (!finalUrl) {
          const dataUrl = await blobToDataUrl(compressed.blob);
          finalUrl = sanitizeHeroImageUrl(dataUrl);
        }

        if (finalUrl && !draftUrls.includes(finalUrl) && !addedUrls.includes(finalUrl)) {
          addedUrls.push(finalUrl);
        }
      }

      if (addedUrls.length === 0) {
        setNotice({
          type: 'error',
          text: 'Vui lòng chọn tệp hình ảnh hợp lệ (JPG, PNG hoặc WebP).',
        });
        return;
      }

      setDraftUrls((prev) => [...prev, ...addedUrls].slice(0, 24));
      setNotice({
        type: 'success',
        text: `Đã nén tối ưu ${compressedCount} ảnh và thêm vào danh sách xem trước. Bấm "Lưu kho ảnh bìa" để kích hoạt trên trang chủ.`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Không thể xử lý tệp hình ảnh.',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveImage = (index: number) => {
    setNotice(null);
    setDraftUrls((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSavePool = async () => {
    setNotice(null);
    setSaving(true);
    try {
      const result = await saveHeroImages(draftUrls);
      if (!result.usedLocalFallback) {
        setNotice({
          type: 'success',
          text:
            draftUrls.length > 0
              ? `Đã lưu ${draftUrls.length} ảnh bìa vào Supabase (site_settings · key: hero_images). Trang chủ sẽ xoay vòng ngẫu nhiên mỗi lượt tải trang.`
              : 'Đã lưu danh sách trống vào Supabase. Trang chủ sẽ tự động sử dụng bộ 4 ảnh bìa Hán Ngữ mặc định.',
        });
      } else {
        setNotice({
          type: 'success',
          text: `Đã cập nhật kho ảnh bìa trên trình duyệt (${
            result.supabaseError || 'lưu cục bộ vì chưa sẵn sàng đồng bộ site_settings'
          }).`,
        });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-2xl border border-[#D4AF37]/45 bg-[var(--bg-surface)] p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
            <Shuffle className="h-4 w-4" />
            <span>Trang chủ động · site_settings (key: hero_images)</span>
          </div>
          <h2 className="font-display mt-1 text-xl font-bold text-[var(--text-ink)]">
            Kho ảnh bìa đảo ngẫu nhiên
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
            Mỗi lần học viên truy cập hoặc tải lại trang chủ, hệ thống sẽ chọn ngẫu nhiên một ảnh
            bìa khác với lần xem trước đó. Khi danh sách dưới đây trống, hệ thống dùng bộ 4 ảnh
            thư pháp mặc định.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleSavePool()}
          disabled={saving || uploading}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/70 bg-[#0F294A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0A1D36] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Save className="h-4 w-4 text-[#D4AF37]" />
          <span>{saving ? 'Đang lưu...' : 'Lưu kho ảnh bìa'}</span>
        </button>
      </div>

      {notice && (
        <div
          role="status"
          className={`mt-4 rounded-xl border px-4 py-3 text-xs font-medium ${
            notice.type === 'success'
              ? 'border-[#0F766E]/30 bg-[#F0FDFA] text-[#0F766E] dark:border-[#2DD4BF]/35 dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]'
              : 'border-[#B45309]/35 bg-[#FFFBEB] text-[#9A3412] dark:border-[#D4AF37]/45 dark:bg-[#78350F]/25 dark:text-[#FCD34D]'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Upload + Add URL Controls */}
      <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <label className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#D4AF37]/70 bg-[var(--bg-canvas)] px-4 py-2.5 text-sm font-semibold text-[#0F294A] transition-colors hover:bg-[var(--bg-subtle)] dark:text-[#FAF8F5] cursor-pointer">
            <Upload className="h-4 w-4 text-[#D4AF37]" />
            <span>
              {uploading ? 'Đang nén & tải ảnh lên...' : 'Tải ảnh từ thiết bị (tự động nén)'}
            </span>
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
              disabled={uploading || saving}
              onChange={(e) => {
                const files = e.target.files;
                void handleUploadFiles(files);
                e.target.value = '';
              }}
              className="hidden"
            />
          </label>
        </div>

        <form
          onSubmit={handleAddUrl}
          className="flex flex-col gap-2 sm:flex-row sm:items-center lg:col-span-7"
        >
          <div className="relative flex-1">
            <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="Hoặc dán URL ảnh (https://... hoặc /images/...)"
              aria-label="Đường dẫn ảnh bìa mới"
              className="min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pl-9 pr-3 text-base text-[var(--text-ink)]"
            />
          </div>
          <button
            type="submit"
            disabled={uploading || saving}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-sm font-semibold text-[var(--text-ink)] transition-colors hover:bg-[var(--bg-subtle)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4 text-[#D4AF37]" />
            <span>Thêm URL</span>
          </button>
        </form>
      </div>

      {/* Preview Grid */}
      <div className="mt-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-ink)]">
            <ImageIcon className="h-4 w-4 text-[#D4AF37]" />
            <span>
              {draftUrls.length > 0
                ? `Danh sách ảnh của Quản trị viên (${draftUrls.length} ảnh)`
                : `Bộ 4 ảnh mặc định đang hoạt động (chưa có ảnh tùy chỉnh)`}
            </span>
          </span>
        </div>

        {draftUrls.length > 0 ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {draftUrls.map((url, idx) => (
              <div
                key={`${url.slice(0, 48)}-${idx}`}
                className="group overflow-hidden rounded-xl border border-[#D4AF37]/60 bg-[var(--bg-canvas)]"
              >
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-[var(--bg-subtle)]">
                  <img
                    src={url}
                    alt={`Ảnh bìa tùy chỉnh số ${idx + 1}`}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                  <span className="font-mono-tabular absolute left-2 top-2 rounded-md bg-[#0F294A]/85 px-2 py-0.5 text-[11px] font-bold text-[#D4AF37]">
                    #{idx + 1}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 px-3 py-2">
                  <span className="truncate font-mono text-[11px] text-[var(--text-muted)]">
                    {url.startsWith('data:image/') ? 'Ảnh đã nén từ thiết bị' : url}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveImage(idx)}
                    aria-label={`Xóa ảnh bìa số ${idx + 1}`}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#B45309]/35 bg-[#FFFBEB] px-2.5 text-xs font-semibold text-[#B45309] transition-colors hover:bg-[#FEF3C7] dark:border-[#D4AF37]/40 dark:bg-[#78350F]/25 dark:text-[#FCD34D] shrink-0 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Xóa</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {DEFAULT_HERO_IMAGES.map((src, idx) => (
              <div
                key={src}
                className="overflow-hidden rounded-xl border border-[#D4AF37]/45 bg-[var(--bg-canvas)] opacity-90"
              >
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-[var(--bg-subtle)]">
                  <img
                    src={src}
                    alt={`Ảnh bìa mặc định số ${idx + 1}`}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute left-2 top-2 rounded-md bg-[#0F294A]/80 px-2 py-0.5 text-[10px] font-semibold text-[#FAF8F5]">
                    Mặc định #{idx + 1}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
