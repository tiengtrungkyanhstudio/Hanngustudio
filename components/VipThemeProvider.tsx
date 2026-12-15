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
  Loader2,
  Lock,
  Moon,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import { useSiteSettings } from '@/components/SiteSettingsProvider';
import { HSK1_30_PRODUCT_SLUG } from '@/lib/digitalProducts';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import {
  LOCKED_VIP_PREVIEW_PRESETS,
  VIP_THEME_STORAGE_KEY,
  type VipBackgroundRecord,
} from '@/lib/vipThemes';

interface VipThemeContextValue {
  themes: VipBackgroundRecord[];
  loadingThemes: boolean;
  selectedThemeId: string;
  activeTheme: VipBackgroundRecord | null;
  canUseVipThemes: boolean;
  pickerOpen: boolean;
  openPicker: () => void;
  closePicker: () => void;
  selectTheme: (themeId: string) => void;
  refreshThemes: () => Promise<void>;
}

const VipThemeContext = createContext<VipThemeContextValue>({
  themes: [],
  loadingThemes: false,
  selectedThemeId: 'default',
  activeTheme: null,
  canUseVipThemes: false,
  pickerOpen: false,
  openPicker: () => {},
  closePicker: () => {},
  selectTheme: () => {},
  refreshThemes: async () => {},
});

function readStoredVipThemeId(): string {
  if (typeof window === 'undefined') return 'default';
  try {
    return window.localStorage.getItem(VIP_THEME_STORAGE_KEY)?.trim() || 'default';
  } catch {
    return 'default';
  }
}

function writeStoredVipThemeId(id: string) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(VIP_THEME_STORAGE_KEY, id);
  } catch {
    // Ignore storage errors in restricted iframes
  }
}

export function VipThemeProvider({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const { settings } = useSiteSettings();
  const isAdmin = Boolean(user && isOfficialAdminEmail(user.email));

  const [themes, setThemes] = useState<VipBackgroundRecord[]>([]);
  const [loadingThemes, setLoadingThemes] = useState(true);
  const [selectedThemeId, setSelectedThemeId] = useState<string>('default');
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
    setSelectedThemeId(readStoredVipThemeId());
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
    if (!canUseVipThemes || selectedThemeId === 'default') return null;
    return themes.find((t) => t.id === selectedThemeId && t.is_active) ?? null;
  }, [canUseVipThemes, selectedThemeId, themes]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;

    if (activeTheme) {
      const safeCssUrl = activeTheme.image_url.replace(/"/g, '%22');
      root.dataset.vipTheme = activeTheme.text_contrast;
      root.style.setProperty('--vip-bg-url', `url("${safeCssUrl}")`);
      root.classList.toggle('dark', activeTheme.text_contrast === 'dark');
    } else {
      delete root.dataset.vipTheme;
      root.style.removeProperty('--vip-bg-url');
      root.classList.toggle('dark', settings.theme_mode === 'dark');
    }
  }, [activeTheme, settings.theme_mode]);

  const selectTheme = useCallback(
    (themeId: string) => {
      if (!canUseVipThemes && themeId !== 'default') return;
      const nextId = themeId === 'default' ? 'default' : themeId;
      setSelectedThemeId(nextId);
      writeStoredVipThemeId(nextId);
    },
    [canUseVipThemes]
  );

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
        selectedThemeId,
        activeTheme,
        canUseVipThemes,
        pickerOpen,
        openPicker,
        closePicker,
        selectTheme,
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          onClick={closePicker}
        >
          <div
            className="flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#D4AF37]/80 bg-[#FAF8F5] text-[#0F294A] shadow-xl dark:bg-[#0F294A] dark:text-[#FAF8F5]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-[#D4AF37]/40 bg-[#0F294A] px-5 py-4 text-[#FAF8F5]">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
                  <Crown className="h-3.5 w-3.5" />
                  <span>Không gian học tập độc quyền</span>
                </div>
                <h2
                  id="vip-theme-modal-title"
                  className="font-display text-lg font-bold text-white sm:text-xl"
                >
                  Hình Nền Giao Diện VIP
                </h2>
              </div>

              <button
                type="button"
                onClick={closePicker}
                aria-label="Đóng cửa sổ chọn nền VIP"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4AF37]/45 bg-white/10 text-[#FAF8F5] transition-colors hover:bg-white/20 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {!canUseVipThemes ? (
                <>
                  <div className="rounded-xl border border-[#D4AF37]/65 bg-white/90 p-4 text-xs leading-relaxed text-[#0F294A] dark:bg-[#173054]/90 dark:text-[#FAF8F5] sm:text-sm">
                    <div className="flex items-start gap-3">
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37] bg-[#0F294A] text-[#D4AF37]">
                        <Lock className="h-4 w-4" />
                      </span>
                      <div className="space-y-1">
                        <p className="font-bold text-[#0F294A] dark:text-[#D4AF37]">
                          Tính năng thay đổi không gian học tập độc quyền chỉ mở khóa cho học viên sở hữu Trọn Bộ HSK 1 (3.0)
                        </p>
                        <p className="text-xs text-[#57534E] dark:text-[#CBD5E1]">
                          Sở hữu trọn bộ chỉ 1 lần để tùy biến nền thư phòng thủy mặc, hiệu ứng kính mờ đọc chữ Hán rõ nét cùng Cẩm nang Tương tác &amp; Phòng Luyện Tập 4 chuyên đề.
                        </p>
                      </div>
                    </div>
                  </div>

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
                        <div className="relative h-32 w-full overflow-hidden">
                          <img
                            src={card.previewImage}
                            alt={card.name}
                            className="h-full w-full object-cover opacity-80"
                          />
                          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0F294A]/45 text-center">
                            <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#D4AF37] bg-[#0F294A] text-[#D4AF37] shadow-sm">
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
                  <p className="text-xs leading-relaxed text-[#57534E] dark:text-[#CBD5E1]">
                    Chọn phông nền yêu thích bên dưới. Khung nội dung, bảng từ vựng chữ Hán &amp; Pinyin sẽ tự động chuyển sang lớp kính mờ dịu mắt giữ độ tương phản cao nhất.
                  </p>

                  {loadingThemes && themes.length === 0 ? (
                    <div className="flex items-center justify-center gap-2 py-8 text-xs font-semibold">
                      <Loader2 className="h-4 w-4 animate-spin text-[#D4AF37]" />
                      <span>Đang tải danh sách hình nền VIP...</span>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                      {/* Default Ivory Option */}
                      <button
                        type="button"
                        onClick={() => {
                          selectTheme('default');
                          closePicker();
                        }}
                        className={`flex flex-col overflow-hidden rounded-xl border-2 text-left transition-all cursor-pointer ${
                          !activeTheme
                            ? 'border-[#D4AF37] ring-2 ring-[#D4AF37]/35'
                            : 'border-[var(--border-hairline)] hover:border-[#D4AF37]/70'
                        }`}
                      >
                        <div className="relative flex h-28 w-full items-center justify-center bg-[#FAF8F5] text-[#0F294A]">
                          <div className="text-center">
                            <p className="font-hanzi text-2xl font-bold">素雅</p>
                            <p className="text-[11px] font-semibold text-[#B45309]">
                              Trắng ngà Thanh lịch
                            </p>
                          </div>
                          {!activeTheme && (
                            <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-md bg-[#0F766E] px-2 py-0.5 text-[11px] font-bold text-white">
                              <Check className="h-3 w-3" />
                              <span>Đang dùng</span>
                            </span>
                          )}
                        </div>
                        <div className="flex-1 bg-white p-3 dark:bg-[#173054]">
                          <p className="text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                            Mặc định (Trắng ngà Thanh lịch)
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#57534E] dark:text-[#CBD5E1]">
                            Giao diện chuẩn Hán Ngữ Studio không dùng ảnh nền.
                          </p>
                        </div>
                      </button>

                      {/* Admin-uploaded VIP Themes */}
                      {themes.map((theme) => {
                        const isSelected = activeTheme?.id === theme.id;
                        return (
                          <button
                            key={theme.id}
                            type="button"
                            onClick={() => {
                              selectTheme(theme.id);
                              closePicker();
                            }}
                            className={`flex flex-col overflow-hidden rounded-xl border-2 text-left transition-all cursor-pointer ${
                              isSelected
                                ? 'border-[#D4AF37] ring-2 ring-[#D4AF37]/35'
                                : 'border-[var(--border-hairline)] hover:border-[#D4AF37]/70'
                            }`}
                          >
                            <div className="relative h-28 w-full overflow-hidden bg-[#0F294A]">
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
                                    ? 'Nền tối · Chữ sáng'
                                    : 'Nền sáng · Chữ tối'}
                                </span>
                              </span>

                              {isSelected && (
                                <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-md bg-[#0F766E] px-2 py-0.5 text-[11px] font-bold text-white">
                                  <Check className="h-3 w-3" />
                                  <span>Đang dùng</span>
                                </span>
                              )}
                            </div>

                            <div className="flex-1 bg-white p-3 dark:bg-[#173054]">
                              <p className="text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                                {theme.name}
                              </p>
                              <p className="mt-0.5 text-[11px] text-[#57534E] dark:text-[#CBD5E1]">
                                Chạm để áp dụng kính mờ toàn trang ngay
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {themes.length === 0 && !loadingThemes && (
                    <div className="rounded-xl border border-dashed border-[#D4AF37]/60 bg-white/85 p-4 text-xs text-[#57534E] dark:bg-[#173054]/85 dark:text-[#CBD5E1]">
                      Chưa có hình nền VIP bổ sung nào được bật.{' '}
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
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </VipThemeContext.Provider>
  );
}

export function useVipTheme() {
  return useContext(VipThemeContext);
}
