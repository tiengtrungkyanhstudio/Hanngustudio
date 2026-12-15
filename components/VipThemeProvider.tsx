'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import Link from 'next/link';
import {
  Check,
  Crown,
  Image as ImageIcon,
  Loader2,
  Lock,
  Moon,
  Palette,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import { useSiteSettings } from '@/components/SiteSettingsProvider';
import { HSK1_30_PRODUCT_SLUG } from '@/lib/digitalProducts';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import {
  DEFAULT_VIP_STUDIO_SETTINGS,
  LOCKED_VIP_PREVIEW_PRESETS,
  VIP_COLOR_PRESETS,
  VIP_STUDIO_STORAGE_KEY,
  VIP_THEME_STORAGE_KEY,
  hexToRgbaString,
  isHexColorDark,
  normalizeGlassOpacity,
  normalizeVipStudioSettings,
  sanitizeHexColor,
  type VipBackgroundRecord,
  type VipColorPreset,
  type VipStudioSettings,
} from '@/lib/vipThemes';

interface VipThemeContextValue {
  themes: VipBackgroundRecord[];
  loadingThemes: boolean;
  studioSettings: VipStudioSettings;
  isStudioCustomized: boolean;
  activeTheme: VipBackgroundRecord | null;
  canUseVipThemes: boolean;
  pickerOpen: boolean;
  openPicker: () => void;
  closePicker: () => void;
  applyPreset: (presetId: VipColorPreset['id']) => void;
  updateCustomColor: (
    field: 'textColor' | 'cardBg' | 'accentColor',
    value: string
  ) => void;
  setGlassOpacity: (value: number) => void;
  selectBackground: (bgId: string) => void;
  resetStudioDefaults: () => void;
  refreshThemes: () => Promise<void>;
}

const VipThemeContext = createContext<VipThemeContextValue>({
  themes: [],
  loadingThemes: false,
  studioSettings: DEFAULT_VIP_STUDIO_SETTINGS,
  isStudioCustomized: false,
  activeTheme: null,
  canUseVipThemes: false,
  pickerOpen: false,
  openPicker: () => {},
  closePicker: () => {},
  applyPreset: () => {},
  updateCustomColor: () => {},
  setGlassOpacity: () => {},
  selectBackground: () => {},
  resetStudioDefaults: () => {},
  refreshThemes: async () => {},
});

const PRESET_SWATCH_STYLES: Record<
  VipColorPreset['id'],
  { canvasClass: string; accentClass: string; badgeText: string }
> = {
  'royal-default': {
    canvasClass: 'bg-[#FAF8F5] text-[#0F294A] border-[#D4AF37]',
    accentClass: 'bg-[#D4AF37]',
    badgeText: 'Mặc định',
  },
  'night-study': {
    canvasClass: 'bg-[#0B1120] text-[#F1F5F9] border-[#EAB308]',
    accentClass: 'bg-[#EAB308]',
    badgeText: 'Ban đêm',
  },
  'jade-elegance': {
    canvasClass: 'bg-[#F0FDF4] text-[#064E3B] border-[#D97706]',
    accentClass: 'bg-[#D97706]',
    badgeText: 'Ngọc bích',
  },
  'tea-washi': {
    canvasClass: 'bg-[#FDF8F0] text-[#3E2723] border-[#D4AF37]',
    accentClass: 'bg-[#D4AF37]',
    badgeText: 'Giấy dó',
  },
};

function readStoredStudioSettings(): VipStudioSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_VIP_STUDIO_SETTINGS };
  try {
    const rawStudio = window.localStorage.getItem(VIP_STUDIO_STORAGE_KEY);
    if (rawStudio) {
      return normalizeVipStudioSettings(JSON.parse(rawStudio));
    }
    const legacyBgId = window.localStorage.getItem(VIP_THEME_STORAGE_KEY)?.trim();
    if (legacyBgId && legacyBgId !== 'default') {
      return {
        ...DEFAULT_VIP_STUDIO_SETTINGS,
        backgroundId: legacyBgId,
      };
    }
  } catch {
    // Ignore storage read error
  }
  return { ...DEFAULT_VIP_STUDIO_SETTINGS };
}

function writeStoredStudioSettings(next: VipStudioSettings) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(VIP_STUDIO_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage write error
  }
}

export function VipThemeProvider({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const { settings } = useSiteSettings();
  const isAdmin = Boolean(user && isOfficialAdminEmail(user.email));

  const [themes, setThemes] = useState<VipBackgroundRecord[]>([]);
  const [loadingThemes, setLoadingThemes] = useState(true);
  const [studioSettings, setStudioSettings] = useState<VipStudioSettings>(
    DEFAULT_VIP_STUDIO_SETTINGS
  );
  const [hasBundleAccess, setHasBundleAccess] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const canUseVipThemes = isAdmin || hasBundleAccess;

  const refreshThemes = useCallback(async () => {
    setLoadingThemes(true);
    try {
      const res = await fetch('/api/vip-backgrounds', { cache: 'no-store' });
      if (!res.ok) return;
      const payload = (await res.json()) as {
        ok?: boolean;
        items?: VipBackgroundRecord[];
      };
      if (payload.ok && Array.isArray(payload.items)) {
        setThemes(payload.items);
      }
    } catch {
      // Ignore transient network errors
    } finally {
      setLoadingThemes(false);
    }
  }, []);

  useEffect(() => {
    setStudioSettings(readStoredStudioSettings());
    void refreshThemes();
  }, [refreshThemes]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setHasBundleAccess(false);
      return;
    }
    if (isAdmin) {
      setHasBundleAccess(true);
      return;
    }

    let active = true;
    const verifyOwnership = async () => {
      const supabase = getBrowserSupabaseClient();
      if (!supabase) return;
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData?.session?.access_token;
        if (!token) {
          if (active) setHasBundleAccess(false);
          return;
        }
        const res = await fetch(
          `/api/payment/access?productSlug=${encodeURIComponent(HSK1_30_PRODUCT_SLUG)}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );
        if (!res.ok) return;
        const payload = (await res.json()) as { ok?: boolean; owned?: boolean };
        if (active && payload.ok) {
          setHasBundleAccess(Boolean(payload.owned));
        }
      } catch {
        // Ignore transient ownership check failure
      }
    };

    void verifyOwnership();
    return () => {
      active = false;
    };
  }, [authLoading, isAdmin, user]);

  const activeTheme = useMemo(() => {
    if (!canUseVipThemes || studioSettings.backgroundId === 'none') return null;
    return (
      themes.find((t) => t.id === studioSettings.backgroundId && t.is_active) ?? null
    );
  }, [canUseVipThemes, studioSettings.backgroundId, themes]);

  const isStudioCustomized = useMemo(() => {
    if (!canUseVipThemes) return false;
    if (activeTheme !== null) return true;
    return (
      studioSettings.presetId !== 'royal-default' ||
      studioSettings.pageBg !== DEFAULT_VIP_STUDIO_SETTINGS.pageBg ||
      studioSettings.cardBg !== DEFAULT_VIP_STUDIO_SETTINGS.cardBg ||
      studioSettings.textColor !== DEFAULT_VIP_STUDIO_SETTINGS.textColor ||
      studioSettings.accentColor !== DEFAULT_VIP_STUDIO_SETTINGS.accentColor ||
      studioSettings.glassOpacity !== DEFAULT_VIP_STUDIO_SETTINGS.glassOpacity
    );
  }, [activeTheme, canUseVipThemes, studioSettings]);

  // Apply dynamic CSS variables (--hns-bg, --hns-card-bg, --hns-text, --hns-accent, --hns-glass-opacity)
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;

    if (!isStudioCustomized) {
      delete root.dataset.vipStudio;
      delete root.dataset.vipBg;
      delete root.dataset.vipTheme;
      root.style.removeProperty('--vip-bg-url');
      root.style.setProperty('--hns-bg', DEFAULT_VIP_STUDIO_SETTINGS.pageBg);
      root.style.setProperty('--hns-card-bg', DEFAULT_VIP_STUDIO_SETTINGS.cardBg);
      root.style.setProperty('--hns-text', DEFAULT_VIP_STUDIO_SETTINGS.textColor);
      root.style.setProperty('--hns-accent', DEFAULT_VIP_STUDIO_SETTINGS.accentColor);
      root.style.setProperty('--hns-glass-opacity', '0.92');

      root.style.removeProperty('--bg-canvas');
      root.style.removeProperty('--bg-surface');
      root.style.removeProperty('--bg-subtle');
      root.style.removeProperty('--text-ink');
      root.style.removeProperty('--text-muted');
      root.style.removeProperty('--border-hairline');
      root.classList.toggle('dark', settings.theme_mode === 'dark');
      return;
    }

    const alpha = normalizeGlassOpacity(studioSettings.glassOpacity) / 100;
    const cardRgba = hexToRgbaString(studioSettings.cardBg, alpha);
    const canvasRgba = activeTheme
      ? hexToRgbaString(studioSettings.pageBg, Math.max(0.65, alpha - 0.08))
      : studioSettings.pageBg;
    const subtleRgba = hexToRgbaString(studioSettings.cardBg, Math.min(1, alpha + 0.05));
    const mutedRgba = hexToRgbaString(studioSettings.textColor, 0.78);
    const hairlineRgba = hexToRgbaString(studioSettings.accentColor, 0.42);
    const darkPalette = isHexColorDark(studioSettings.cardBg);

    root.dataset.vipStudio = 'active';
    root.style.setProperty('--hns-bg', studioSettings.pageBg);
    root.style.setProperty('--hns-card-bg', cardRgba);
    root.style.setProperty('--hns-text', studioSettings.textColor);
    root.style.setProperty('--hns-accent', studioSettings.accentColor);
    root.style.setProperty('--hns-glass-opacity', alpha.toFixed(2));

    root.style.setProperty('--bg-canvas', canvasRgba);
    root.style.setProperty('--bg-surface', cardRgba);
    root.style.setProperty('--bg-subtle', subtleRgba);
    root.style.setProperty('--text-ink', studioSettings.textColor);
    root.style.setProperty('--text-muted', mutedRgba);
    root.style.setProperty('--border-hairline', hairlineRgba);

    if (activeTheme) {
      const safeCssUrl = activeTheme.image_url.replace(/"/g, '%22');
      root.dataset.vipBg = 'true';
      root.dataset.vipTheme = activeTheme.text_contrast;
      root.style.setProperty('--vip-bg-url', `url("${safeCssUrl}")`);
    } else {
      delete root.dataset.vipBg;
      delete root.dataset.vipTheme;
      root.style.removeProperty('--vip-bg-url');
    }

    root.classList.toggle(
      'dark',
      darkPalette || activeTheme?.text_contrast === 'dark'
    );
  }, [activeTheme, isStudioCustomized, settings.theme_mode, studioSettings]);

  const commitSettings = useCallback(
    (updater: (prev: VipStudioSettings) => VipStudioSettings) => {
      if (!canUseVipThemes) return;
      setStudioSettings((prev) => {
        const next = normalizeVipStudioSettings(updater(prev));
        writeStoredStudioSettings(next);
        return next;
      });
    },
    [canUseVipThemes]
  );

  const applyPreset = useCallback(
    (presetId: VipColorPreset['id']) => {
      const preset = VIP_COLOR_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      commitSettings((prev) => ({
        ...prev,
        presetId: preset.id,
        pageBg: preset.pageBg,
        cardBg: preset.cardBg,
        textColor: preset.textColor,
        accentColor: preset.accentColor,
        glassOpacity: preset.glassOpacity,
      }));
    },
    [commitSettings]
  );

  const updateCustomColor = useCallback(
    (field: 'textColor' | 'cardBg' | 'accentColor', value: string) => {
      const safe = sanitizeHexColor(value, '');
      if (!safe) return;
      commitSettings((prev) => ({
        ...prev,
        presetId: 'custom',
        [field]: safe,
        pageBg: field === 'cardBg' ? safe : prev.pageBg,
      }));
    },
    [commitSettings]
  );

  const setGlassOpacity = useCallback(
    (value: number) => {
      const safeOpacity = normalizeGlassOpacity(value);
      commitSettings((prev) => ({
        ...prev,
        glassOpacity: safeOpacity,
      }));
    },
    [commitSettings]
  );

  const selectBackground = useCallback(
    (bgId: string) => {
      commitSettings((prev) => {
        if (bgId === 'none') {
          return { ...prev, backgroundId: 'none' };
        }
        const matched = themes.find((t) => t.id === bgId && t.is_active);
        if (!matched) {
          return { ...prev, backgroundId: 'none' };
        }
        // Automatically align text readability if switching to a dark or light background from default
        const currentlyDark = isHexColorDark(prev.cardBg);
        if (matched.text_contrast === 'dark' && !currentlyDark && prev.presetId !== 'custom') {
          const night = VIP_COLOR_PRESETS.find((p) => p.id === 'night-study')!;
          return {
            ...prev,
            presetId: night.id,
            pageBg: night.pageBg,
            cardBg: night.cardBg,
            textColor: night.textColor,
            accentColor: night.accentColor,
            glassOpacity: night.glassOpacity,
            backgroundId: matched.id,
          };
        }
        if (matched.text_contrast === 'light' && currentlyDark && prev.presetId === 'night-study') {
          const royal = VIP_COLOR_PRESETS.find((p) => p.id === 'royal-default')!;
          return {
            ...prev,
            presetId: royal.id,
            pageBg: royal.pageBg,
            cardBg: royal.cardBg,
            textColor: royal.textColor,
            accentColor: royal.accentColor,
            glassOpacity: royal.glassOpacity,
            backgroundId: matched.id,
          };
        }
        return { ...prev, backgroundId: matched.id };
      });
    },
    [commitSettings, themes]
  );

  const resetStudioDefaults = useCallback(() => {
    if (!canUseVipThemes) return;
    const next = { ...DEFAULT_VIP_STUDIO_SETTINGS };
    setStudioSettings(next);
    writeStoredStudioSettings(next);
  }, [canUseVipThemes]);

  const openPicker = useCallback(() => {
    void refreshThemes();
    setPickerOpen(true);
  }, [refreshThemes]);

  const closePicker = useCallback(() => {
    setPickerOpen(false);
  }, []);

  return (
    <VipThemeContext.Provider
      value={{
        themes,
        loadingThemes,
        studioSettings,
        isStudioCustomized,
        activeTheme,
        canUseVipThemes,
        pickerOpen,
        openPicker,
        closePicker,
        applyPreset,
        updateCustomColor,
        setGlassOpacity,
        selectBackground,
        resetStudioDefaults,
        refreshThemes,
      }}
    >
      {activeTheme && <div aria-hidden="true" className="vip-bg-backdrop no-print" />}
      {children}

      {pickerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="vip-theme-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-xs sm:p-4"
          onClick={closePicker}
        >
          <div
            className="flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#D4AF37]/80 bg-[#FAF8F5] text-[#0F294A] shadow-xl dark:bg-[#0F294A] dark:text-[#FAF8F5]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-[#D4AF37]/40 bg-[#0F294A] px-5 py-4 text-[#FAF8F5]">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
                  <Crown className="h-3.5 w-3.5" />
                  <span>Không gian học tập VIP</span>
                </div>
                <h2
                  id="vip-theme-modal-title"
                  className="font-display text-lg font-bold text-white sm:text-xl"
                >
                  Bảng Điều Khiển Giao Diện VIP
                </h2>
              </div>

              <button
                type="button"
                onClick={closePicker}
                aria-label="Đóng bảng Giao Diện VIP"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4AF37]/45 bg-white/10 text-[#FAF8F5] transition-colors hover:bg-white/20 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 space-y-6 overflow-y-auto p-5">
              {!canUseVipThemes ? (
                <>
                  {/* Locked Preview for Free / Unauthenticated Users */}
                  <div className="rounded-xl border border-[#D4AF37]/65 bg-white p-4 text-xs leading-relaxed text-[#0F294A] dark:bg-[#173054] dark:text-[#FAF8F5] sm:text-sm">
                    <div className="flex items-start gap-3">
                      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37] bg-[#0F294A] text-[#D4AF37]">
                        <Lock className="h-4 w-4" />
                      </span>
                      <div className="space-y-1">
                        <p className="font-bold text-[#0F294A] dark:text-[#D4AF37]">
                          Đặc quyền tùy biến hình nền, chế độ ban đêm và bảng màu cá nhân chỉ mở khóa cho học viên sở hữu Trọn Bộ HSK 1 (3.0)
                        </p>
                        <p className="text-xs text-[#57534E] dark:text-[#CBD5E1]">
                          Sở hữu gói 1 lần để tự phối màu chữ/nền thẻ theo sở thích, bật Dark Mode dịu mắt ban đêm và chọn bộ hình nền độc quyền trên toàn website.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Preview 4 Color Presets (Locked) */}
                  <div className="space-y-2.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
                      Xem trước 4 Hệ Màu Phối Sẵn &amp; Tự Phối Màu
                    </p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {VIP_COLOR_PRESETS.map((preset) => {
                        const swatch = PRESET_SWATCH_STYLES[preset.id];
                        return (
                          <div
                            key={preset.id}
                            className={`relative flex items-center justify-between gap-3 rounded-xl border-2 p-3.5 ${swatch.canvasClass}`}
                          >
                            <div className="min-w-0">
                              <p className="font-hanzi text-base font-bold">
                                汉字 · {preset.name}
                              </p>
                              <p className="mt-0.5 text-[11px] opacity-80">
                                {preset.subtitle}
                              </p>
                            </div>
                            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#D4AF37] bg-[#0F294A] text-[#D4AF37]">
                              <Lock className="h-3.5 w-3.5" />
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Preview VIP Wallpapers (Locked) */}
                  <div className="space-y-2.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
                      Xem trước Kho Hình Nền Độc Quyền
                    </p>
                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                      {(themes.length > 0
                        ? themes.map((item) => ({
                            id: item.id,
                            name: item.name,
                            subtitle:
                              item.text_contrast === 'dark'
                                ? 'Nền tối · Chữ sáng vàng kim'
                                : 'Nền sáng · Chữ tối thanh tao',
                            previewImage: item.image_url,
                          }))
                        : LOCKED_VIP_PREVIEW_PRESETS.map((preset) => ({
                            id: preset.id,
                            name: preset.name,
                            subtitle: preset.subtitle,
                            previewImage: preset.previewImage,
                          }))
                      ).map((card) => (
                        <article
                          key={card.id}
                          className="relative overflow-hidden rounded-xl border border-[#D4AF37]/50 bg-white dark:bg-[#173054]"
                        >
                          <div className="relative h-28 w-full overflow-hidden">
                            <img
                              src={card.previewImage}
                              alt={card.name}
                              className="h-full w-full object-cover opacity-80"
                            />
                            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0F294A]/45 text-center">
                              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#D4AF37] bg-[#0F294A] text-[#D4AF37] shadow-sm">
                                <Lock className="h-4 w-4" />
                              </span>
                              <span className="mt-1.5 rounded-md bg-[#0F294A]/90 px-2.5 py-0.5 text-[11px] font-bold text-[#D4AF37]">
                                Đặc quyền VIP HSK 1 (3.0)
                              </span>
                            </div>
                          </div>
                          <div className="p-3">
                            <p className="text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                              {card.name}
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#57534E] dark:text-[#CBD5E1]">
                              {card.subtitle}
                            </p>
                          </div>
                        </article>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#D4AF37]/30 pt-4">
                    <button
                      type="button"
                      onClick={closePicker}
                      className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-white px-4 py-2 text-xs font-semibold text-[#0F294A] hover:border-[#D4AF37] dark:bg-[#173054] dark:text-[#FAF8F5] cursor-pointer"
                    >
                      Đóng
                    </button>
                    <Link
                      href="/tai-lieu"
                      onClick={closePicker}
                      className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2 text-xs font-bold text-white hover:bg-[#0A1D36]"
                    >
                      <Sparkles className="h-4 w-4 text-[#D4AF37]" />
                      <span>Mở khóa Trọn Bộ HSK 1 (3.0)</span>
                    </Link>
                  </div>
                </>
              ) : (
                <>
                  {/* PART 1: 1-Tap Color Presets */}
                  <section aria-label="Chọn nhanh Hệ Màu Phối Sẵn" className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="flex items-center gap-2 text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                        <Palette className="h-4 w-4 text-[#D4AF37]" />
                        <span>1. Chọn nhanh Hệ Màu Phối Sẵn (1 chạm)</span>
                      </h3>
                      <button
                        type="button"
                        onClick={resetStudioDefaults}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D4AF37]/60 bg-white px-3 py-1 text-xs font-bold text-[#0F294A] hover:border-[#D4AF37] dark:bg-[#173054] dark:text-[#D4AF37] cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Khôi phục mặc định</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {VIP_COLOR_PRESETS.map((preset) => {
                        const swatch = PRESET_SWATCH_STYLES[preset.id];
                        const isSelected = studioSettings.presetId === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => applyPreset(preset.id)}
                            className={`flex items-start justify-between gap-3 rounded-xl border-2 p-3.5 text-left transition-all cursor-pointer ${swatch.canvasClass} ${
                              isSelected ? 'ring-2 ring-[#D4AF37]/55' : 'opacity-90 hover:opacity-100'
                            }`}
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`h-3.5 w-3.5 shrink-0 rounded-full ${swatch.accentClass}`}
                                />
                                <span className="font-hanzi text-sm font-bold">
                                  {preset.name}
                                </span>
                              </div>
                              <p className="font-mono-tabular text-[11px] opacity-80">
                                {preset.subtitle}
                              </p>
                            </div>

                            {isSelected && (
                              <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#0F766E] px-2 py-0.5 text-[10px] font-bold text-white">
                                <Check className="h-3 w-3" />
                                <span>Đang chọn</span>
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  {/* PART 2: Custom Color Pickers + Glass Opacity Slider */}
                  <section
                    aria-label="Tự Chỉnh Màu Tự Do"
                    className="space-y-4 rounded-xl border border-[#D4AF37]/55 bg-white p-4 dark:bg-[#173054]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="flex items-center gap-2 text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                        <SlidersHorizontal className="h-4 w-4 text-[#D4AF37]" />
                        <span>2. Tự Chỉnh Màu Tự Do &amp; Độ Mờ Lớp Kính</span>
                      </h3>
                      {studioSettings.presetId === 'custom' && (
                        <span className="rounded-md bg-[#D4AF37]/25 px-2 py-0.5 text-[11px] font-bold text-[#92400E] dark:text-[#FCD34D]">
                          Đang dùng phối màu tự chọn
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <label className="flex min-h-[54px] cursor-pointer items-center justify-between gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2">
                        <div>
                          <span className="block text-xs font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                            Màu chữ
                          </span>
                          <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                            {studioSettings.textColor}
                          </span>
                        </div>
                        <input
                          type="color"
                          aria-label="Chọn màu chữ"
                          value={studioSettings.textColor}
                          onChange={(e) => updateCustomColor('textColor', e.target.value)}
                          className="h-9 w-12 cursor-pointer rounded-lg border border-[#D4AF37]/60 bg-transparent p-0.5"
                        />
                      </label>

                      <label className="flex min-h-[54px] cursor-pointer items-center justify-between gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2">
                        <div>
                          <span className="block text-xs font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                            Màu nền thẻ
                          </span>
                          <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                            {studioSettings.cardBg}
                          </span>
                        </div>
                        <input
                          type="color"
                          aria-label="Chọn màu nền thẻ"
                          value={studioSettings.cardBg}
                          onChange={(e) => updateCustomColor('cardBg', e.target.value)}
                          className="h-9 w-12 cursor-pointer rounded-lg border border-[#D4AF37]/60 bg-transparent p-0.5"
                        />
                      </label>

                      <label className="flex min-h-[54px] cursor-pointer items-center justify-between gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2">
                        <div>
                          <span className="block text-xs font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                            Màu điểm nhấn
                          </span>
                          <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                            {studioSettings.accentColor}
                          </span>
                        </div>
                        <input
                          type="color"
                          aria-label="Chọn màu điểm nhấn"
                          value={studioSettings.accentColor}
                          onChange={(e) => updateCustomColor('accentColor', e.target.value)}
                          className="h-9 w-12 cursor-pointer rounded-lg border border-[#D4AF37]/60 bg-transparent p-0.5"
                        />
                      </label>
                    </div>

                    {/* Glassmorphism Opacity Slider (40% - 100%) */}
                    <div className="space-y-1.5 border-t border-[var(--border-hairline)] pt-3">
                      <div className="flex items-center justify-between text-xs">
                        <label
                          htmlFor="vip-glass-opacity-slider"
                          className="font-bold text-[#0F294A] dark:text-[#FAF8F5]"
                        >
                          Độ mờ lớp kính mờ thẻ học tập (backdrop-blur)
                        </label>
                        <span className="font-mono-tabular font-bold text-[#B45309] dark:text-[#D4AF37]">
                          {studioSettings.glassOpacity}%
                        </span>
                      </div>
                      <input
                        id="vip-glass-opacity-slider"
                        type="range"
                        min={40}
                        max={100}
                        step={2}
                        value={studioSettings.glassOpacity}
                        onChange={(e) => setGlassOpacity(Number(e.target.value))}
                        className="h-2.5 w-full cursor-pointer accent-[#D4AF37]"
                      />
                      <div className="flex justify-between text-[10px] text-[var(--text-muted)]">
                        <span>40% (Trong suốt nhìn rõ ảnh nền)</span>
                        <span>100% (Đặc mịn đọc chữ tối đa)</span>
                      </div>
                    </div>
                  </section>

                  {/* PART 3: Exclusive VIP Wallpapers */}
                  <section aria-label="Chọn Hình Nền Độc Quyền" className="space-y-3">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                      <ImageIcon className="h-4 w-4 text-[#D4AF37]" />
                      <span>3. Chọn Hình Nền Độc Quyền (VIP)</span>
                    </h3>

                    {loadingThemes && themes.length === 0 ? (
                      <div className="flex items-center justify-center gap-2 py-6 text-xs font-semibold">
                        <Loader2 className="h-4 w-4 animate-spin text-[#D4AF37]" />
                        <span>Đang tải danh sách hình nền VIP...</span>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                        {/* No Background Image Option */}
                        <button
                          type="button"
                          onClick={() => selectBackground('none')}
                          className={`flex flex-col overflow-hidden rounded-xl border-2 text-left transition-all cursor-pointer ${
                            !activeTheme
                              ? 'border-[#D4AF37] ring-2 ring-[#D4AF37]/35'
                              : 'border-[var(--border-hairline)] hover:border-[#D4AF37]/70'
                          }`}
                        >
                          <div className="relative flex h-24 w-full items-center justify-center bg-[#FAF8F5] text-[#0F294A]">
                            <div className="text-center">
                              <p className="font-hanzi text-xl font-bold">素雅</p>
                              <p className="text-[11px] font-semibold text-[#B45309]">
                                Chỉ dùng màu nền đơn sắc
                              </p>
                            </div>
                            {!activeTheme && (
                              <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-md bg-[#0F766E] px-2 py-0.5 text-[10px] font-bold text-white">
                                <Check className="h-3 w-3" />
                                <span>Đang dùng</span>
                              </span>
                            )}
                          </div>
                          <div className="flex-1 bg-white p-3 dark:bg-[#173054]">
                            <p className="text-xs font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                              Không dùng ảnh nền
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#57534E] dark:text-[#CBD5E1]">
                              Hiển thị trọn vẹn bảng màu bạn vừa phối ở trên.
                            </p>
                          </div>
                        </button>

                        {/* Admin-uploaded VIP Wallpapers */}
                        {themes.map((theme) => {
                          const isSelected = activeTheme?.id === theme.id;
                          return (
                            <button
                              key={theme.id}
                              type="button"
                              onClick={() => selectBackground(theme.id)}
                              className={`flex flex-col overflow-hidden rounded-xl border-2 text-left transition-all cursor-pointer ${
                                isSelected
                                  ? 'border-[#D4AF37] ring-2 ring-[#D4AF37]/35'
                                  : 'border-[var(--border-hairline)] hover:border-[#D4AF37]/70'
                              }`}
                            >
                              <div className="relative h-24 w-full overflow-hidden bg-[#0F294A]">
                                <img
                                  src={theme.image_url}
                                  alt={theme.name}
                                  className="h-full w-full object-cover"
                                />
                                <span
                                  className={`absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                    theme.text_contrast === 'dark'
                                      ? 'bg-[#0F294A]/90 text-[#FAF8F5]'
                                      : 'bg-[#FAF8F5]/95 text-[#0F294A]'
                                  }`}
                                >
                                  {theme.text_contrast === 'dark' ? (
                                    <Moon className="h-3 w-3 text-[#D4AF37]" />
                                  ) : (
                                    <Sun className="h-3 w-3 text-[#B45309]" />
                                  )}
                                  <span>
                                    {theme.text_contrast === 'dark'
                                      ? 'Gợi ý: Nền tối'
                                      : 'Gợi ý: Nền sáng'}
                                  </span>
                                </span>

                                {isSelected && (
                                  <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-md bg-[#0F766E] px-2 py-0.5 text-[10px] font-bold text-white">
                                    <Check className="h-3 w-3" />
                                    <span>Đang dùng</span>
                                  </span>
                                )}
                              </div>

                              <div className="flex-1 bg-white p-3 dark:bg-[#173054]">
                                <p className="text-xs font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                                  {theme.name}
                                </p>
                                <p className="mt-0.5 text-[11px] text-[#57534E] dark:text-[#CBD5E1]">
                                  Chạm để áp dụng làm hình nền toàn trang
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {themes.length === 0 && !loadingThemes && (
                      <div className="rounded-xl border border-dashed border-[#D4AF37]/60 bg-white/85 p-3.5 text-xs text-[#57534E] dark:bg-[#173054]/85 dark:text-[#CBD5E1]">
                        Chưa có hình nền ảnh VIP nào được bật.{' '}
                        {isAdmin && (
                          <Link
                            href="/tai-lieu#quan-ly-nen-vip"
                            onClick={closePicker}
                            className="font-bold text-[#0F294A] underline dark:text-[#D4AF37]"
                          >
                            Tải ảnh nền VIP mới tại đây
                          </Link>
                        )}
                      </div>
                    )}
                  </section>
                </>
              )}
            </div>

            {canUseVipThemes && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#D4AF37]/30 bg-white px-5 py-3 dark:bg-[#131C31]">
                <span className="text-[11px] text-[var(--text-muted)]">
                  Mọi thay đổi được lưu tự động trên thiết bị này.
                </span>
                <button
                  type="button"
                  onClick={closePicker}
                  className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-1.5 text-xs font-bold text-white hover:bg-[#0A1D36] cursor-pointer"
                >
                  Hoàn tất
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </VipThemeContext.Provider>
  );
}

export function useVipTheme() {
  return useContext(VipThemeContext);
}
