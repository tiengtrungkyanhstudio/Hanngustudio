'use client';

import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Image as ImageIcon,
  Moon,
  Palette,
  RotateCcw,
  Save,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import {
  DEFAULT_SITE_SETTINGS,
  sanitizeMediaUrl,
  slugifyVietnamese,
  type SiteSettings,
  type ThemeMode,
} from '@/lib/types';
import { sanitizeHexColor } from '@/lib/siteSettings';
import { compressHeroImageUnderLimit } from '@/lib/profileCovers';
import { AdminHeroImagesPanel } from '@/components/AdminHeroImagesPanel';
import { AdminAuthorNotePanel } from '@/components/AdminAuthorNotePanel';
import {
  SITE_SETTINGS_SQL,
  useSiteSettings,
  type SaveSiteSettingsResult,
} from '@/components/SiteSettingsProvider';

const COLOR_PRESETS = [
  { label: 'Xanh Lam Đậm', hex: '#0F294A' },
  { label: 'Vàng Kim', hex: '#D4AF37' },
  { label: 'Gốm Nung', hex: '#9A3412' },
  { label: 'Ngọc Bích', hex: '#0F766E' },
  { label: 'Hổ Phách', hex: '#B45309' },
];

export function BrandSettingsPanel() {
  const { settings, saveSettings, resetSettings } = useSiteSettings();
  const [draft, setDraft] = useState<SiteSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<'logo' | 'banner' | null>(null);
  const [saveResult, setSaveResult] = useState<SaveSiteSettingsResult | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [copiedSql, setCopiedSql] = useState(false);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const handleUploadBrandMedia = async (kind: 'logo' | 'banner', file: File | null) => {
    if (!file) return;
    setNotice(null);

    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    const allowedExts = ['jpg', 'jpeg', 'png', 'webp', 'svg'];
    if (!allowedExts.includes(ext)) {
      setNotice({
        type: 'error',
        text: 'Chỉ hỗ trợ tải ảnh định dạng JPG, PNG, WebP hoặc SVG.',
      });
      return;
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setNotice({
        type: 'error',
        text: 'Chưa kết nối được Supabase Storage.',
      });
      return;
    }

    setUploadingField(kind);
    try {
      const cleanName =
        slugifyVietnamese(file.name.replace(/\.[^/.]+$/, '')) ||
        (kind === 'logo' ? 'site-logo' : 'site-banner');

      const fallbackMime =
        ext === 'png'
          ? 'image/png'
          : ext === 'webp'
          ? 'image/webp'
          : ext === 'svg'
          ? 'image/svg+xml'
          : 'image/jpeg';

      let uploadBody: Blob | File = file;
      let uploadExt = ext;
      let uploadContentType = file.type || fallbackMime;

      if (kind === 'banner' && ext !== 'svg') {
        const compressed = await compressHeroImageUnderLimit(file, 320 * 1024);
        uploadBody = compressed.blob;
        uploadExt = compressed.ext;
        uploadContentType = compressed.contentType;
      }

      const storagePath = `branding/${kind}-${Date.now()}-${cleanName}.${uploadExt}`;

      const { error: uploadError } = await supabase.storage
        .from('vocab-media')
        .upload(storagePath, uploadBody, {
          contentType: uploadContentType,
          upsert: false,
        });

      if (uploadError) {
        setNotice({
          type: 'error',
          text: `Lỗi tải ảnh lên bucket vocab-media: ${uploadError.message}`,
        });
        return;
      }

      const { data: publicUrlData } = supabase.storage
        .from('vocab-media')
        .getPublicUrl(storagePath);

      const publicUrl = sanitizeMediaUrl(publicUrlData?.publicUrl);
      if (!publicUrl) {
        setNotice({
          type: 'error',
          text: 'Không lấy được đường dẫn công khai từ bucket vocab-media.',
        });
        return;
      }

      setDraft((prev) => ({
        ...prev,
        [kind === 'logo' ? 'logo_url' : 'banner_url']: publicUrl,
      }));
      setNotice({
        type: 'success',
        text:
          kind === 'logo'
            ? 'Đã tải Logo lên bucket vocab-media. Hãy bấm "Lưu & Áp dụng toàn trang" để kích hoạt.'
            : 'Đã tải Ảnh bìa lên bucket vocab-media. Hãy bấm "Lưu & Áp dụng toàn trang" để kích hoạt.',
      });
    } finally {
      setUploadingField(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setSaving(true);
    try {
      const payload: SiteSettings = {
        ...draft,
        site_name: draft.site_name.trim() || DEFAULT_SITE_SETTINGS.site_name,
        hero_slogan: draft.hero_slogan.trim() || DEFAULT_SITE_SETTINGS.hero_slogan,
        footer_text: draft.footer_text.trim() || DEFAULT_SITE_SETTINGS.footer_text,
        primary_color: sanitizeHexColor(draft.primary_color),
      };
      const result = await saveSettings(payload);
      setSaveResult(result);

      if (!result.usedLocalFallback) {
        setNotice({
          type: 'success',
          text: 'Đã lưu cấu hình vào bảng site_settings trên Supabase và áp dụng ra toàn bộ website.',
        });
      } else if (result.missingTable) {
        setNotice({
          type: 'success',
          text: 'Đã áp dụng giao diện & thương hiệu ngay lập tức (lưu tạm trên trình duyệt vì bảng site_settings chưa có trên Supabase).',
        });
      } else {
        setNotice({
          type: 'success',
          text: `Đã áp dụng ngay trên trình duyệt. Ghi chú đồng bộ Supabase: ${result.supabaseError || 'Đang dùng fallback localStorage.'}`,
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = async () => {
    setNotice(null);
    setSaving(true);
    try {
      const result = await resetSettings();
      setSaveResult(result);
      setDraft({ ...DEFAULT_SITE_SETTINGS });
      setNotice({
        type: 'success',
        text: 'Đã khôi phục toàn bộ Giao diện & Thương hiệu về cấu hình mặc định.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SITE_SETTINGS_SQL);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const previewLogoUrl = sanitizeMediaUrl(draft.logo_url);
  const previewBannerUrl = sanitizeMediaUrl(draft.banner_url);
  const previewAccent = sanitizeHexColor(draft.primary_color);

  return (
    <div className="space-y-6">
      <AdminHeroImagesPanel />

      <AdminAuthorNotePanel />

      <div className="split-view-grid">
      {/* Left Column: Branding & Theme Settings Form */}
      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[var(--text-ink)]">
              Giao diện & Thương hiệu (site_settings)
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Tùy chỉnh tên website, logo, ảnh bìa, slogan, thông báo, chế độ Sáng/Tối và màu chủ
              đạo. Thay đổi có hiệu lực ngay trên mọi trang.
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleResetDefaults()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Mặc định</span>
          </button>
        </div>

        {notice && (
          <div
            role="status"
            className={`rounded-lg border p-3 text-xs font-medium ${
              notice.type === 'success'
                ? 'border-[#0F766E]/30 bg-[#F0FDFA] text-[#0F766E] dark:border-[#2DD4BF]/35 dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]'
                : 'border-[#B45309]/35 bg-[#FFFBEB] text-[#9A3412] dark:border-[#D4AF37]/45 dark:bg-[#78350F]/25 dark:text-[#FCD34D]'
            }`}
          >
            {notice.text}
          </div>
        )}

        {/* 1. Brand Name & Slogan */}
        <div className="space-y-4">
          <div>
            <label
              htmlFor="setting-site-name"
              className="block text-xs font-semibold text-[var(--text-ink)]"
            >
              Tên hiển thị của trang web
            </label>
            <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
              Đồng bộ trên thanh điều hướng và tiêu đề tab trình duyệt toàn trang.
            </p>
            <input
              id="setting-site-name"
              type="text"
              required
              value={draft.site_name}
              onChange={(e) => setDraft((prev) => ({ ...prev, site_name: e.target.value }))}
              placeholder="Hán Ngữ Studio"
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-base text-[var(--text-ink)]"
            />
          </div>

          <div>
            <label
              htmlFor="setting-hero-slogan"
              className="block text-xs font-semibold text-[var(--text-ink)]"
            >
              Slogan trang chủ
            </label>
            <textarea
              id="setting-hero-slogan"
              rows={2}
              required
              value={draft.hero_slogan}
              onChange={(e) => setDraft((prev) => ({ ...prev, hero_slogan: e.target.value }))}
              placeholder="Học tiếng Trung bài bản với bài giảng chuẩn mực và từ vựng Hán tự"
              className="mt-1.5 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-base text-[var(--text-ink)]"
            />
          </div>
        </div>

        {/* 2. Logo Upload / URL */}
        <div className="space-y-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <label
                htmlFor="setting-logo-url"
                className="block text-xs font-semibold text-[var(--text-ink)]"
              >
                Logo thương hiệu (tùy chọn)
              </label>
              <p className="text-[11px] text-[var(--text-muted)]">
                Tải trực tiếp lên bucket <code className="font-mono">vocab-media</code> hoặc dán
                URL ảnh.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] cursor-pointer">
                <Upload className="h-3.5 w-3.5 text-[var(--accent-seal)]" />
                <span>{uploadingField === 'logo' ? 'Đang tải...' : 'Tải Logo'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/svg+xml,.jpg,.jpeg,.png,.webp,.svg"
                  disabled={uploadingField === 'logo'}
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    e.target.value = '';
                    void handleUploadBrandMedia('logo', file);
                  }}
                  className="hidden"
                />
              </label>
              {draft.logo_url && (
                <button
                  type="button"
                  onClick={() => setDraft((prev) => ({ ...prev, logo_url: null }))}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[#B45309] dark:text-[#FCD34D] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Xóa</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {previewLogoUrl && (
              <img
                src={previewLogoUrl}
                alt="Xem trước Logo"
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="h-11 w-11 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] object-cover shrink-0"
              />
            )}
            <input
              id="setting-logo-url"
              type="url"
              value={draft.logo_url ?? ''}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, logo_url: e.target.value || null }))
              }
              placeholder="https://.../vocab-media/branding/logo.png"
              className="min-h-[44px] flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 font-mono text-base text-[var(--text-ink)]"
            />
          </div>
        </div>

        {/* 3. Banner Upload / URL */}
        <div className="space-y-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <label
                htmlFor="setting-banner-url"
                className="block text-xs font-semibold text-[var(--text-ink)]"
              >
                Ảnh bìa trang chủ (Banner)
              </label>
              <p className="text-[11px] text-[var(--text-muted)]">
                Hiển thị ở khung Hero trên trang chủ. Khuyên dùng ảnh tỷ lệ ngang (16:9 hoặc 3:2).
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] cursor-pointer">
                <ImageIcon className="h-3.5 w-3.5 text-[var(--accent-seal)]" />
                <span>{uploadingField === 'banner' ? 'Đang tải...' : 'Tải ảnh bìa'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                  disabled={uploadingField === 'banner'}
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    e.target.value = '';
                    void handleUploadBrandMedia('banner', file);
                  }}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    banner_url: DEFAULT_SITE_SETTINGS.banner_url,
                  }))
                }
                className="inline-flex min-h-[36px] items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer"
              >
                Ảnh gốc
              </button>
            </div>
          </div>

          {previewBannerUrl && (
            <img
              src={previewBannerUrl}
              alt="Xem trước ảnh bìa"
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              className="h-32 w-full rounded-lg border border-[var(--border-hairline)] object-cover"
            />
          )}

          <input
            id="setting-banner-url"
            type="text"
            value={draft.banner_url ?? ''}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, banner_url: e.target.value || null }))
            }
            placeholder="/images/chinese-study-desk.jpg hoặc https://..."
            className="min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 font-mono text-base text-[var(--text-ink)]"
          />
        </div>

        {/* 4. Announcement Bar */}
        <div className="space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
          <label className="flex min-h-[36px] items-center gap-2.5 text-xs font-semibold text-[var(--text-ink)] cursor-pointer">
            <input
              type="checkbox"
              checked={draft.announcement_enabled}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, announcement_enabled: e.target.checked }))
              }
              className="h-4 w-4 accent-[var(--accent-seal)]"
            />
            <span>Bật thanh thông báo nổi bật ở đầu trang</span>
          </label>
          <input
            type="text"
            value={draft.announcement_text}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, announcement_text: e.target.value }))
            }
            placeholder="Ví dụ: Khai giảng khóa HSK 3.0 cấp tốc tháng mới — Miễn phí thi thử trực tuyến!"
            aria-label="Nội dung thanh thông báo"
            className="min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-base text-[var(--text-ink)]"
          />
        </div>

        {/* 5. Theme Mode (Light / Dark) & Primary Color */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
            <p className="text-xs font-semibold text-[var(--text-ink)]">Chế độ Sáng / Tối</p>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              {(['light', 'dark'] as ThemeMode[]).map((mode) => {
                const active = draft.theme_mode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, theme_mode: mode }))}
                    className={`flex min-h-[42px] items-center justify-center gap-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--accent-seal)] bg-[var(--accent-seal)] text-white'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    {mode === 'light' ? (
                      <Sun className="h-4 w-4" />
                    ) : (
                      <Moon className="h-4 w-4" />
                    )}
                    <span>{mode === 'light' ? 'Sáng' : 'Tối'}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[var(--text-ink)]">Màu chủ đạo</p>
              <span className="font-mono text-[11px] text-[var(--text-muted)]">
                {previewAccent}
              </span>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              {COLOR_PRESETS.map((preset) => {
                const selected = previewAccent.toLowerCase() === preset.hex.toLowerCase();
                return (
                  <button
                    key={preset.hex}
                    type="button"
                    title={`${preset.label} (${preset.hex})`}
                    aria-label={`Chọn màu ${preset.label}`}
                    onClick={() => setDraft((prev) => ({ ...prev, primary_color: preset.hex }))}
                    style={{ backgroundColor: preset.hex }}
                    className={`flex h-8 w-8 items-center justify-center rounded-full border-2 transition-transform cursor-pointer ${
                      selected
                        ? 'scale-110 border-[var(--text-ink)]'
                        : 'border-white/80 hover:scale-105'
                    }`}
                  >
                    {selected && <Check className="h-3.5 w-3.5 text-white" />}
                  </button>
                );
              })}

              <label
                title="Chọn màu tùy ý"
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-[11px] font-medium text-[var(--text-ink)] cursor-pointer"
              >
                <Palette className="h-3.5 w-3.5" />
                <input
                  type="color"
                  value={previewAccent}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, primary_color: e.target.value }))
                  }
                  aria-label="Bộ chọn màu chủ đạo tùy chỉnh"
                  className="h-4 w-5 cursor-pointer border-0 bg-transparent p-0"
                />
              </label>
            </div>
          </div>
        </div>

        {/* 6. Footer Text */}
        <div>
          <label
            htmlFor="setting-footer-text"
            className="block text-xs font-semibold text-[var(--text-ink)]"
          >
            Nội dung chữ ở chân trang (Footer)
          </label>
          <input
            id="setting-footer-text"
            type="text"
            required
            value={draft.footer_text}
            onChange={(e) => setDraft((prev) => ({ ...prev, footer_text: e.target.value }))}
            placeholder="Trang web được tạo bởi Trương Đức Kỳ Anh (张德棋英)"
            className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-base text-[var(--text-ink)]"
          />
        </div>

        {/* 7. Official Community Links (Zalo, Facebook Group, YouTube) */}
        <div className="space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
          <div>
            <p className="text-xs font-semibold text-[var(--text-ink)]">
              Liên kết Cộng đồng chính thức (trang /cong-dong)
            </p>
            <p className="text-[11px] text-[var(--text-muted)]">
              Tùy chỉnh đường dẫn dẫn tới nhóm Zalo, Facebook Group và kênh YouTube của bạn.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3">
            <div>
              <label
                htmlFor="setting-zalo-url"
                className="block text-[11px] font-semibold text-[var(--text-ink)]"
              >
                Link Nhóm Zalo
              </label>
              <input
                id="setting-zalo-url"
                type="url"
                value={draft.zalo_url ?? ''}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, zalo_url: e.target.value || null }))
                }
                placeholder="https://zalo.me/g/..."
                className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-base text-[var(--text-ink)]"
              />
            </div>

            <div>
              <label
                htmlFor="setting-facebook-url"
                className="block text-[11px] font-semibold text-[var(--text-ink)]"
              >
                Link Facebook Group
              </label>
              <input
                id="setting-facebook-url"
                type="url"
                value={draft.facebook_url ?? ''}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, facebook_url: e.target.value || null }))
                }
                placeholder="https://www.facebook.com/groups/..."
                className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-base text-[var(--text-ink)]"
              />
            </div>

            <div>
              <label
                htmlFor="setting-youtube-channel-url"
                className="block text-[11px] font-semibold text-[var(--text-ink)]"
              >
                Link Kênh YouTube
              </label>
              <input
                id="setting-youtube-channel-url"
                type="url"
                value={draft.youtube_channel_url ?? ''}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, youtube_channel_url: e.target.value || null }))
                }
                placeholder="https://www.youtube.com/@..."
                className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-base text-[var(--text-ink)]"
              />
            </div>
          </div>
        </div>

        {/* 8. Optional Login Providers on /dang-nhap (Google & Facebook always active) */}
        <div className="space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
          <div>
            <p className="text-xs font-semibold text-[var(--text-ink)]">
              Phương thức đăng nhập học viên (/dang-nhap)
            </p>
            <p className="text-[11px] text-[var(--text-muted)]">
              Mặc định hiển thị Google (Gmail), Facebook và Email/Mật khẩu. Bật thêm các nút dưới
              đây khi bạn đã cấu hình xong nhà cung cấp tương ứng trong Supabase Auth.
            </p>
          </div>

          <div className="space-y-2">
            <label className="flex min-h-[36px] items-center gap-2.5 text-xs font-medium text-[var(--text-ink)] cursor-pointer">
              <input
                type="checkbox"
                checked={draft.auth_enable_apple}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, auth_enable_apple: e.target.checked }))
                }
                className="h-4 w-4 accent-[var(--accent-seal)]"
              />
              <span>Hiển thị nút Đăng nhập bằng Apple (Sign in with Apple)</span>
            </label>

            <label className="flex min-h-[36px] items-center gap-2.5 text-xs font-medium text-[var(--text-ink)] cursor-pointer">
              <input
                type="checkbox"
                checked={draft.auth_enable_phone}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, auth_enable_phone: e.target.checked }))
                }
                className="h-4 w-4 accent-[var(--accent-seal)]"
              />
              <span>Hiển thị đăng nhập bằng Số điện thoại (OTP SMS)</span>
            </label>

            <label className="flex min-h-[36px] items-center gap-2.5 text-xs font-medium text-[var(--text-ink)] cursor-pointer">
              <input
                type="checkbox"
                checked={draft.auth_enable_zalo}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, auth_enable_zalo: e.target.checked }))
                }
                className="h-4 w-4 accent-[var(--accent-seal)]"
              />
              <span>Hiển thị nút Đăng nhập bằng Zalo</span>
            </label>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-seal)] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-seal-hover)] disabled:opacity-50 cursor-pointer"
        >
          <Save className="h-4 w-4" />
          <span>{saving ? 'Đang lưu cấu hình...' : 'Lưu & Áp dụng toàn trang'}</span>
        </button>
      </form>

      {/* Right Column: Live Preview & Optional SQL Schema Helper */}
      <aside className="split-view-sticky space-y-5">
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Xem trước trực quan
          </p>

          <div
            className={`mt-4 overflow-hidden rounded-xl border ${
              draft.theme_mode === 'dark'
                ? 'border-[#2C313D] bg-[#0F1115] text-[#F3F4F6]'
                : 'border-[#E5E0D8] bg-[#FAF9F6] text-[#1C1917]'
            }`}
          >
            {/* Preview TopNav */}
            <div
              className={`flex items-center justify-between border-b px-4 py-2.5 ${
                draft.theme_mode === 'dark'
                  ? 'border-[#2C313D] bg-[#171A21]'
                  : 'border-[#E5E0D8] bg-white'
              }`}
            >
              <div className="flex items-center gap-2">
                {previewLogoUrl && (
                  <img
                    src={previewLogoUrl}
                    alt="Logo xem trước"
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="h-5 w-5 rounded object-cover"
                  />
                )}
                <span className="font-display text-sm font-bold">
                  {draft.site_name || DEFAULT_SITE_SETTINGS.site_name}
                </span>
              </div>
              <span
                style={{ backgroundColor: previewAccent }}
                className="rounded px-2.5 py-1 text-[10px] font-semibold text-white"
              >
                Đăng nhập
              </span>
            </div>

            {/* Preview Announcement */}
            {draft.announcement_enabled && draft.announcement_text.trim() && (
              <div
                style={{ backgroundColor: previewAccent }}
                className="px-3 py-1.5 text-center text-[11px] font-medium text-white"
              >
                {draft.announcement_text}
              </div>
            )}

            {/* Preview Hero */}
            <div className="p-4">
              <p className="text-[10px] opacity-70">
                Chương trình Hán ngữ tiêu chuẩn HSK 3.0 (Cấp 1 – Cấp 9)
              </p>
              <p className="font-display mt-1 text-base font-bold leading-snug">
                {draft.hero_slogan || DEFAULT_SITE_SETTINGS.hero_slogan}
              </p>
              <div className="mt-3 flex items-center gap-2">
                <span
                  style={{ backgroundColor: previewAccent }}
                  className="rounded-md px-3 py-1.5 text-[11px] font-semibold text-white"
                >
                  Xem bài học công khai
                </span>
              </div>
            </div>

            {/* Preview Footer */}
            <div
              className={`border-t px-4 py-2.5 text-center text-[11px] opacity-75 ${
                draft.theme_mode === 'dark' ? 'border-[#2C313D]' : 'border-[#E5E0D8]'
              }`}
            >
              {draft.footer_text || DEFAULT_SITE_SETTINGS.footer_text}
            </div>
          </div>
        </div>

        {/* Supabase table setup helper (shown prominently when missingTable or always expandable) */}
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold text-[var(--text-ink)]">
                Đồng bộ bảng site_settings trên Supabase
              </h3>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                {saveResult?.missingTable
                  ? 'Bảng site_settings chưa tồn tại trên Supabase của bạn. Hệ thống đã lưu và áp dụng ngay qua localStorage; chạy đoạn SQL dưới đây trong Supabase SQL Editor để đồng bộ cho mọi thiết bị.'
                  : 'Nếu chưa tạo bảng site_settings trên Supabase, chạy đoạn SQL bên dưới một lần trong Supabase SQL Editor để đồng bộ cấu hình cho tất cả người dùng.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleCopySql()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedSql ? <Check className="h-3.5 w-3.5 text-[var(--accent-jade)]" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedSql ? 'Đã chép' : 'Sao chép SQL'}</span>
            </button>
          </div>

          <pre className="mt-3 max-h-56 overflow-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 font-mono text-[11px] leading-relaxed text-[var(--text-ink)]">
            {SITE_SETTINGS_SQL}
          </pre>
        </div>
      </aside>
      </div>
    </div>
  );
}
