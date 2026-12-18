'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Headphones,
  KeyRound,
  Link2,
  Loader2,
  Lock,
  Search,
  Sparkles,
  Tag,
  Unlock,
} from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import { AdminActivationCodesPanel } from '@/components/AdminActivationCodesPanel';
import { AdminDigitalCommercePanel } from '@/components/AdminDigitalCommercePanel';
import { AdminGrammarIllustrationsPanel } from '@/components/AdminGrammarIllustrationsPanel';
import { AdminGuideVideosPanel } from '@/components/AdminGuideVideosPanel';
import { AdminNddvExercisesPanel } from '@/components/AdminNddvExercisesPanel';
import { AdminVipAccessPanel } from '@/components/AdminVipAccessPanel';
import { AdminVipBackgroundsPanel } from '@/components/AdminVipBackgroundsPanel';
import { DeviceLimitModal } from '@/components/DeviceLimitModal';
import { GuestVipCodeLookupModal } from '@/components/GuestVipCodeLookupModal';
import { Hsk1PreviewModal } from '@/components/Hsk1PreviewModal';
import { QuickSignInModal } from '@/components/QuickSignInModal';
import { VietQrCheckoutModal } from '@/components/VietQrCheckoutModal';
import {
  GROUP_PRICING_TIERS,
  parseRedeemRpcResult,
  sanitizeActivationCodeText,
} from '@/lib/activationCodes';
import {
  MAX_DEVICES,
  getOrCreateClientDeviceInfo,
  type DeviceSyncResponse,
  type UserDeviceRecord,
} from '@/lib/deviceTracking';
import {
  DEFAULT_HSK1_PRODUCT,
  HSK1_30_PRODUCT_SLUG,
  HSK1_EBOOK_ROUTE,
  calculateDiscountPercent,
  formatVndCurrency,
  normalizeDigitalProductRecord,
  type DigitalProductRecord,
} from '@/lib/digitalProducts';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import { LIFETIME_PLANS, LIFETIME_PRICING_HEADLINE } from '@/lib/nddvPricing';
import {
  STUDY_MATERIAL_CATEGORIES,
  normalizeStudyMaterialRecord,
  type StudyMaterialCategory,
  type StudyMaterialFormat,
  type StudyMaterialRecord,
} from '@/lib/types';

type CategoryFilter = 'all' | StudyMaterialCategory;
const HSK_FILTER_LEVELS = [1, 2, 3, 4, 5, 6] as const;

function FormatIcon({ format }: { format: StudyMaterialFormat }) {
  if (format === 'mp3') {
    return <Headphones className="h-5 w-5 text-[#D4AF37]" />;
  }
  if (format === 'link') {
    return <Link2 className="h-5 w-5 text-[#D4AF37]" />;
  }
  return <FileText className="h-5 w-5 text-[#D4AF37]" />;
}

function getFormatLabel(format: StudyMaterialFormat): string {
  if (format === 'mp3') return 'MP3';
  if (format === 'link') return 'Link';
  return 'PDF';
}

function Hsk1BookCoverVisual() {
  return (
    <div className="relative flex h-full min-h-[250px] flex-col justify-between overflow-hidden rounded-xl border border-[#D4AF37]/45 bg-[#0F294A] p-6 text-[#FAF8F5]">
      <div className="space-y-2">
        <p className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#D4AF37]">
          Hán Ngữ Studio · Ấn Bản Độc Quyền
        </p>
        <div className="h-px w-16 bg-[#D4AF37]/60" />
      </div>

      <div className="my-5 space-y-2">
        <p className="font-hanzi text-4xl font-bold tracking-wide text-[#D4AF37]">
          汉语水平考试
        </p>
        <p className="font-display text-2xl font-bold leading-tight text-white">
          HSK 1 · Chuẩn 3.0
        </p>
        <p className="text-xs leading-relaxed text-[#FAF8F5]/80">
          300 Từ vựng cốt lõi · 25 Cấu trúc ngữ pháp · Phòng luyện tập 4 chuyên đề
        </p>
      </div>

      <div className="flex items-center justify-between border-t border-[#D4AF37]/25 pt-3 text-[11px] text-[#FAF8F5]/85">
        <span>Cẩm nang Tương tác + Thực chiến Web</span>
        <span className="font-mono-tabular font-semibold text-[#D4AF37]">HSK 3.0</span>
      </div>
    </div>
  );
}

export function StudyMaterialsHub() {
  const { user } = useAuth();
  const isAdmin = Boolean(user && isOfficialAdminEmail(user.email));
  const [materials, setMaterials] = useState<StudyMaterialRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('all');
  const [selectedHsk, setSelectedHsk] = useState<number | 'all'>('all');
  const [signInModalOpen, setSignInModalOpen] = useState(false);

  // Digital product & checkout states
  const [featuredProduct, setFeaturedProduct] =
    useState<DigitalProductRecord>(DEFAULT_HSK1_PRODUCT);
  const [isOwned, setIsOwned] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  // 5-device limit tracking
  const [currentDeviceId, setCurrentDeviceId] = useState('');
  const [linkedDevices, setLinkedDevices] = useState<UserDeviceRecord[]>([]);
  const [removalsUsed, setRemovalsUsed] = useState(0);
  const [deviceLimitReached, setDeviceLimitReached] = useState(false);
  const [deviceModalOpen, setDeviceModalOpen] = useState(false);

  // Student activation / group code redemption & lookup states
  const [codeDrawerOpen, setCodeDrawerOpen] = useState(false);
  const [lookupModalOpen, setLookupModalOpen] = useState(false);
  const [activationCodeInput, setActivationCodeInput] = useState('');
  const [redeemingCode, setRedeemingCode] = useState(false);
  const [redeemNotice, setRedeemNotice] = useState<{
    type: 'success' | 'info';
    text: string;
  } | null>(null);

  const openCodeDrawerAfterLoginRef = useRef(false);

  const loadMaterials = useCallback(async () => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const { data, error } = await supabase
        .from('study_materials')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        const msg = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase();
        if (
          error.code === '42P01' ||
          error.code === 'PGRST205' ||
          msg.includes('study_materials') ||
          msg.includes('does not exist')
        ) {
          setMaterials([]);
          return;
        }
        setErrorMsg(error.message);
        return;
      }

      const parsed = (data ?? [])
        .map((row) => normalizeStudyMaterialRecord(row as Record<string, unknown>))
        .filter((item): item is StudyMaterialRecord => Boolean(item));
      setMaterials(parsed);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadFeaturedProduct = useCallback(async () => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;
    try {
      const { data, error } = await supabase
        .from('digital_products')
        .select('*')
        .eq('slug', HSK1_30_PRODUCT_SLUG)
        .maybeSingle();

      if (!error && data) {
        const normalized = normalizeDigitalProductRecord(data as Record<string, unknown>);
        if (normalized) {
          setFeaturedProduct(normalized);
        }
      }
    } catch {
      // Fallback safely to DEFAULT_HSK1_PRODUCT
    }
  }, []);

  const checkOwnership = useCallback(async () => {
    if (!user) {
      setIsOwned(false);
      return;
    }

    if (isAdmin) {
      setIsOwned(true);
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setCheckingAccess(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) {
        setIsOwned(isAdmin);
        return;
      }

      const res = await fetch(
        `/api/payment/access?productSlug=${encodeURIComponent(featuredProduct.slug)}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      if (!res.ok) return;
      const payload = (await res.json()) as { ok?: boolean; owned?: boolean };
      if (payload.ok) {
        setIsOwned(Boolean(payload.owned || isAdmin));
      }
    } catch {
      // Ignore transient check failure
    } finally {
      setCheckingAccess(false);
    }
  }, [featuredProduct.slug, isAdmin, user]);

  const syncCurrentDevice = useCallback(async () => {
    const info = getOrCreateClientDeviceInfo();
    if (info.deviceId) {
      setCurrentDeviceId(info.deviceId);
    }

    if (!user) {
      setLinkedDevices([]);
      setRemovalsUsed(0);
      setDeviceLimitReached(false);
      return;
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token || !info.deviceId) return;

      const res = await fetch('/api/devices/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          deviceId: info.deviceId,
          deviceName: info.deviceName,
        }),
      });
      if (!res.ok) return;
      const payload = (await res.json()) as DeviceSyncResponse;
      if (payload.ok) {
        setLinkedDevices(payload.devices ?? []);
        setRemovalsUsed(payload.removalsUsedLast30Days ?? 0);
        setDeviceLimitReached(Boolean(payload.limitReached));
      }
    } catch {
      // Ignore transient device sync failure
    }
  }, [user]);

  useEffect(() => {
    void loadMaterials();
    void loadFeaturedProduct();
  }, [loadFeaturedProduct, loadMaterials]);

  useEffect(() => {
    void checkOwnership();
    void syncCurrentDevice();
  }, [checkOwnership, syncCurrentDevice]);

  useEffect(() => {
    if (user && openCodeDrawerAfterLoginRef.current) {
      openCodeDrawerAfterLoginRef.current = false;
      setSignInModalOpen(false);
      setCodeDrawerOpen(true);
      if (typeof window !== 'undefined') {
        window.requestAnimationFrame(() => {
          document
            .getElementById('khung-nhap-ma-kich-hoat')
            ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
      }
    }
  }, [user]);

  const handleRequestPurchase = useCallback(() => {
    // Guest-first checkout: open modal immediately without requiring prior login
    setCheckoutOpen(true);
  }, []);

  const handleRequestRedeemWithCode = useCallback(
    (code: string) => {
      const cleaned = sanitizeActivationCodeText(code);
      if (cleaned) {
        setActivationCodeInput(cleaned);
      }
      setCodeDrawerOpen(true);
      setRedeemNotice(null);

      if (!user) {
        openCodeDrawerAfterLoginRef.current = true;
        setSignInModalOpen(true);
        return;
      }

      if (typeof window !== 'undefined') {
        window.requestAnimationFrame(() => {
          document
            .getElementById('khung-nhap-ma-kich-hoat')
            ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
      }
    },
    [user]
  );

  const handleRedeemActivationCode = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const cleaned = sanitizeActivationCodeText(activationCodeInput);
      if (!cleaned) {
        setRedeemNotice({
          type: 'info',
          text: 'Vui lòng nhập mã kích hoạt hoặc mã học nhóm trước khi xác nhận.',
        });
        return;
      }

      if (!user) {
        openCodeDrawerAfterLoginRef.current = true;
        setRedeemNotice({
          type: 'info',
          text: 'Vui lòng đăng nhập tài khoản Gmail trước để gắn quyền sở hữu trọn bộ HSK 1 (3.0) vào tài khoản của bạn.',
        });
        setSignInModalOpen(true);
        return;
      }

      const supabase = getBrowserSupabaseClient();
      if (!supabase) {
        setRedeemNotice({
          type: 'info',
          text: 'Không thể kết nối máy chủ xác thực lúc này. Vui lòng thử lại sau.',
        });
        return;
      }

      setRedeemingCode(true);
      setRedeemNotice(null);
      try {
        const { data, error } = await supabase.rpc('redeem_activation_code', {
          p_code: cleaned,
        });

        if (error) {
          const msg = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase();
          if (msg.includes('redeem_activation_code') || msg.includes('does not exist')) {
            setRedeemNotice({
              type: 'info',
              text: 'Hệ thống kích hoạt mã đang chờ cập nhật bảng dữ liệu trên Supabase. Vui lòng báo Quản trị viên chạy SQL cập nhật.',
            });
          } else {
            setRedeemNotice({
              type: 'info',
              text: error.message || 'Không thể kiểm tra mã kích hoạt lúc này.',
            });
          }
          return;
        }

        const parsed = parseRedeemRpcResult(data);
        if (!parsed.ok) {
          setRedeemNotice({
            type: 'info',
            text: parsed.message,
          });
          return;
        }

        setIsOwned(true);
        setCodeDrawerOpen(false);
        setActivationCodeInput('');
        setRedeemNotice({
          type: 'success',
          text: parsed.message,
        });
        void checkOwnership();
        void syncCurrentDevice();
      } catch {
        setRedeemNotice({
          type: 'info',
          text: 'Kết nối bị gián đoạn khi kiểm tra mã kích hoạt. Vui lòng thử lại.',
        });
      } finally {
        setRedeemingCode(false);
      }
    },
    [activationCodeInput, checkOwnership, syncCurrentDevice, user]
  );

  const filteredMaterials = useMemo(() => {
    return materials.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) {
        return false;
      }
      if (selectedHsk !== 'all' && item.hsk_level !== selectedHsk) {
        return false;
      }
      return true;
    });
  }, [materials, selectedCategory, selectedHsk]);

  const handleTrackDownload = useCallback(async (item: StudyMaterialRecord) => {
    setMaterials((prev) =>
      prev.map((m) =>
        m.id === item.id ? { ...m, download_count: m.download_count + 1 } : m
      )
    );

    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    try {
      const { error } = await supabase.rpc('increment_material_download', {
        material_id: item.id,
      });
      if (error) {
        await supabase.rpc('increment_material_download', {
          p_material_id: item.id,
        });
      }
    } catch {
      // Ignore RPC failures if database function is still being provisioned
    }
  }, []);

  const hasUnlockedBundle = isOwned || isAdmin;

  const discountPct = calculateDiscountPercent(
    featuredProduct.price_vnd,
    featuredProduct.original_price_vnd
  );

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-medium text-[#0F294A] transition-colors hover:border-[#D4AF37] dark:text-[#FAF8F5] whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4 text-[#D4AF37]" />
            <span>Trang chủ</span>
          </Link>
          <Link
            href="/nhap-mon"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-medium text-[#0F294A] transition-colors hover:border-[#D4AF37] dark:text-[#FAF8F5] whitespace-nowrap"
          >
            <span>Học Từ số 0 (Miễn phí)</span>
          </Link>
        </div>

        <span className="font-mono-tabular text-xs font-medium text-[var(--text-muted)]">
          1 bộ học liệu VIP HSK 1 (3.0) · {materials.length} tài liệu miễn phí
        </span>
      </div>

      {/* Header */}
      <header className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
              Lộ Trình Tiếng Trung Thực Chiến Từ Số 0 → Vững HSK 1 (3.0)
            </p>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F294A] dark:text-[#FAF8F5] sm:text-3xl">
              Tài Liệu VIP &amp; Thư Viện Học Viên
            </h1>
            <p className="text-sm leading-relaxed text-[var(--text-muted)]">
              Hoàn thiện từ nền tảng con số 0 lên vững HSK 1 (3.0) với Cẩm nang E-book tương tác,
              lộ trình nghề nghiệp cá nhân hóa, phòng luyện thi 75 câu và kho PDF/MP3 chọn lọc.
            </p>
          </div>

          {!user && (
            <button
              type="button"
              onClick={() => setSignInModalOpen(true)}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0A1D36] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>Đăng nhập Gmail mở khóa tài liệu</span>
            </button>
          )}
        </div>
      </header>

      {/* ===================================================================== */}
      {/* FEATURED DIGITAL PRODUCT SHOWCASE: HSK 1 (CHUẨN HSK 3.0)              */}
      {/* ===================================================================== */}
      <section
        aria-label="Bộ tài liệu số trọng tâm HSK 1 chuẩn HSK 3.0"
        className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-7"
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[300px_minmax(0,1fr)] lg:items-stretch">
          <Hsk1BookCoverVisual />

          <div className="flex flex-col justify-between gap-5">
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#B45309] dark:text-[#D4AF37]">
                  Học liệu số mới · Chuẩn khung HSK 3.0
                </span>

                {hasUnlockedBundle ? (
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#0F766E] dark:text-[#2DD4BF]">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{isAdmin ? 'Admin · Mở khóa trọn bộ' : 'Đã sở hữu trọn bộ'}</span>
                  </span>
                ) : checkingAccess ? (
                  <span className="text-[var(--text-muted)]">Đang kiểm tra quyền sở hữu...</span>
                ) : (
                  discountPct > 0 && (
                    <span className="font-mono-tabular font-semibold text-[#0F766E] dark:text-[#2DD4BF]">
                      Ưu đãi tiết kiệm {discountPct}%
                    </span>
                  )
                )}
              </div>

              <div>
                <h2 className="font-display text-xl font-bold leading-snug text-[#0F294A] dark:text-[#FAF8F5] sm:text-2xl">
                  {featuredProduct.title}
                </h2>
                <p className="mt-2 inline-flex items-start gap-2 rounded-xl border border-[#D4AF37]/55 bg-[#FAF8F5] px-3 py-2 text-xs font-semibold leading-relaxed text-[#0F294A] dark:bg-[#171A21] dark:text-[#FAF8F5]">
                  <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D4AF37]" />
                  <span>
                    Học liệu số trực tuyến (Đọc Cẩm nang E-book tương tác &amp; Luyện tập trực tiếp trên web — không bao gồm sách giấy)
                  </span>
                </p>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                  {featuredProduct.description}
                </p>
              </div>

              {/* Price Strip */}
              <div className="flex flex-wrap items-baseline gap-3 border-y border-[var(--border-hairline)] py-3">
                <span className="font-mono-tabular text-2xl font-bold text-[#0F294A] dark:text-[#D4AF37] sm:text-3xl">
                  {formatVndCurrency(featuredProduct.price_vnd)}
                </span>
                {featuredProduct.original_price_vnd > featuredProduct.price_vnd && (
                  <span className="font-mono-tabular text-sm text-[var(--text-muted)] line-through">
                    {formatVndCurrency(featuredProduct.original_price_vnd)}
                  </span>
                )}
                <span className="text-xs text-[var(--text-muted)]">
                  · Thanh toán VietQR 1 lần · Mở khóa trọn đời
                </span>
              </div>

              {/* Group Pricing Tiers Box */}
              <div className="rounded-xl border border-[#D4AF37]/50 bg-[#FAF8F5] p-3.5 dark:bg-[#171A21]">
                <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
                  <Tag className="h-3.5 w-3.5" />
                  <span>Bảng giá ưu đãi Cá nhân &amp; Gói Học Nhóm</span>
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {GROUP_PRICING_TIERS.map((tier) => (
                    <div
                      key={tier.id}
                      className="rounded-lg border border-[#D4AF37]/35 bg-[var(--bg-surface)] px-3 py-2"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xs font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                          {tier.name}
                        </span>
                        <span className="font-mono-tabular text-xs font-bold text-[#B45309] dark:text-[#D4AF37]">
                          {tier.priceLabel}
                        </span>
                      </div>
                      {tier.savingsNote && (
                        <p className="mt-1 text-[11px] leading-snug text-[#0F766E] dark:text-[#5EEAD4]">
                          {tier.savingsNote}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Benefits List */}
              <ul className="space-y-2 text-xs leading-relaxed text-[var(--text-ink)] sm:text-sm">
                {featuredProduct.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E] dark:text-[#2DD4BF]" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            {hasUnlockedBundle && deviceLimitReached && !isAdmin && (
              <div
                role="alert"
                className="flex flex-col gap-2.5 rounded-xl border border-[#B45309]/55 bg-[#FFFBEB] p-3.5 text-xs leading-relaxed text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D] sm:flex-row sm:items-center sm:justify-between"
              >
                <p className="font-medium">
                  Tài khoản đã đạt giới hạn tối đa {MAX_DEVICES} thiết bị đăng nhập. Vui lòng gỡ bớt thiết bị cũ để đọc Cẩm Nang Tương Tác và vào Phòng Luyện Tập.
                </p>
                <button
                  type="button"
                  onClick={() => setDeviceModalOpen(true)}
                  className="inline-flex min-h-[36px] shrink-0 items-center justify-center rounded-lg border border-[#B45309] bg-[#0F294A] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0A1D36] whitespace-nowrap cursor-pointer"
                >
                  Gỡ thiết bị cũ ({linkedDevices.length}/{MAX_DEVICES})
                </button>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {hasUnlockedBundle ? (
                deviceLimitReached && !isAdmin ? (
                  <button
                    type="button"
                    onClick={() => setDeviceModalOpen(true)}
                    className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#B45309] bg-[#FFFBEB] px-5 py-2.5 text-xs font-bold text-[#92400E] transition-colors hover:bg-[#FEF3C7] dark:bg-[#2A2212] dark:text-[#FCD34D] whitespace-nowrap cursor-pointer sm:text-sm"
                  >
                    <Lock className="h-4 w-4" />
                    <span>Đã đủ 5 thiết bị · Quản lý để mở khóa</span>
                  </button>
                ) : (
                  <>
                    <Link
                      href={HSK1_EBOOK_ROUTE}
                      className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#D4AF37] px-5 py-2.5 text-xs font-bold text-[#0F294A] transition-colors hover:bg-[#E5C158] whitespace-nowrap sm:text-sm"
                    >
                      <BookOpen className="h-4 w-4" />
                      <span>Đọc Cẩm Nang Tương Tác</span>
                    </Link>

                    <Link
                      href={featuredProduct.practice_route}
                      className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#FAF8F5] px-5 py-2.5 text-xs font-bold text-[#0F294A] transition-colors hover:bg-[var(--bg-subtle)] dark:bg-[#20242D] dark:text-[#FAF8F5] whitespace-nowrap sm:text-sm"
                    >
                      <Sparkles className="h-4 w-4 text-[#D4AF37]" />
                      <span>Vào Phòng Luyện Tập HSK 1 (3.0)</span>
                    </Link>
                  </>
                )
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setPreviewOpen(true)}
                    className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#FAF8F5] px-4 py-2.5 text-xs font-bold text-[#0F294A] transition-colors hover:bg-[var(--bg-subtle)] dark:bg-[#20242D] dark:text-[#FAF8F5] whitespace-nowrap cursor-pointer sm:text-sm"
                  >
                    <Eye className="h-4 w-4 text-[#D4AF37]" />
                    <span>Xem thử miễn phí</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleRequestPurchase}
                    className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#0A1D36] whitespace-nowrap cursor-pointer sm:text-sm"
                  >
                    <Lock className="h-4 w-4 text-[#D4AF37]" />
                    <span>Mua trọn bộ &amp; Nhận mã VIP</span>
                  </button>
                </>
              )}
            </div>

            {!hasUnlockedBundle && (
              <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                Khi tiến hành thanh toán hoặc kích hoạt mã, bạn xác nhận đã đọc và đồng ý với{' '}
                <span className="font-medium text-[#0F294A] dark:text-[#D4AF37]">
                  Chính sách giao nhận sản phẩm số
                </span>{' '}
                &amp;{' '}
                <Link
                  href="/dieu-khoan-su-dung"
                  className="font-medium text-[#0F294A] underline hover:text-[#B45309] dark:text-[#D4AF37]"
                >
                  Điều khoản sử dụng
                </Link>{' '}
                của Hán Ngữ Studio.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* TRANSPARENT LIFETIME PRICING: HSK 1 (149k) / HSK 2 (199k) / HSK 3 (249k) / COMBO (329k) */}
      {/* ===================================================================== */}
      <section
        id="bang-gia-tron-doi"
        aria-label="Bảng giá trọn đời HSK 1 2 3 chuẩn 3.0"
        className="rounded-xl border border-[#D4AF37]/55 bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
              Minh bạch chi phí · Không thu phí tháng
            </p>
            <h2 className="font-display text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-xl">
              {LIFETIME_PRICING_HEADLINE}
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Mở khóa theo từng cấp HSK 1–3 (3.0) hoặc chọn Combo trọn gói kèm video hướng dẫn &amp; giới
              hạn hợp lý <strong>20 lượt chấm AI chuyên sâu/ngày</strong> để hệ thống vận hành ổn định lâu dài.
            </p>
          </div>
          <Link
            href="/luyen-tap-nddv"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-[#FAF8F5] px-3.5 text-xs font-bold text-[#0F294A] hover:bg-[#D4AF37]/15 dark:bg-[#1E232E] dark:text-[#D4AF37]"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span>Học thử NDĐV miễn phí</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {LIFETIME_PLANS.map((plan) => (
            <div
              key={plan.id}
              className={`flex flex-col justify-between rounded-xl border p-4 ${
                plan.recommended
                  ? 'border-[#D4AF37] bg-[#0F294A] text-[#FAF8F5]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[#0F294A] dark:text-[#FAF8F5]'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[11px] font-bold uppercase tracking-wider ${
                      plan.recommended ? 'text-[#D4AF37]' : 'text-[#B45309] dark:text-[#D4AF37]'
                    }`}
                  >
                    {plan.levelLabel}
                  </span>
                  {plan.recommended && (
                    <span className="rounded bg-[#D4AF37] px-2 py-0.5 text-[10px] font-bold text-[#0F294A]">
                      Khuyên dùng
                    </span>
                  )}
                </div>

                <h3 className="font-display text-sm font-bold leading-snug">{plan.title}</h3>
                <p
                  className={`font-mono-tabular text-2xl font-bold ${
                    plan.recommended ? 'text-[#D4AF37]' : 'text-[#0F294A] dark:text-[#D4AF37]'
                  }`}
                >
                  {plan.priceLabel}
                </p>
                <p
                  className={`text-[11px] leading-relaxed ${
                    plan.recommended ? 'text-[#FAF8F5]/80' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {plan.shortDesc}
                </p>

                <ul className="space-y-1.5 pt-1 text-[11px] leading-snug">
                  {plan.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-1.5">
                      <CheckCircle2
                        className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                          plan.recommended ? 'text-[#5EEAD4]' : 'text-[#0D9488]'
                        }`}
                      />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={handleRequestPurchase}
                className={`mt-4 inline-flex min-h-[40px] w-full items-center justify-center rounded-lg px-3 text-xs font-bold transition-colors cursor-pointer ${
                  plan.recommended
                    ? 'bg-[#D4AF37] text-[#0F294A] hover:bg-[#E5C158]'
                    : 'bg-[#0F294A] text-[#FAF8F5] hover:bg-[#0A1D36]'
                }`}
              >
                {plan.recommended ? 'Chọn Combo 329.000đ' : `Mở khóa ${plan.levelLabel}`}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* ===================================================================== */}
      {/* STUDENT ACTIVATION / GROUP STUDY CODE REDEMPTION BAR                  */}
      {/* ===================================================================== */}
      {(!hasUnlockedBundle || redeemNotice) && (
        <section
          id="khung-nhap-ma-kich-hoat"
          aria-label="Nhập mã kích hoạt hoặc mã học nhóm"
          className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
        >
          {!hasUnlockedBundle && (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/65 bg-[#0F294A] text-[#D4AF37]">
                  <KeyRound className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                    Bạn có mã kích hoạt hoặc mã học nhóm?
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    Nhập mã nhận từ giảng viên hoặc nhóm học chung để mở khóa ngay Trọn Bộ HSK 1 (3.0).
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLookupModalOpen(true)}
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/75 bg-[var(--bg-surface)] px-4 py-2 text-xs font-bold text-[#B45309] transition-colors hover:border-[#D4AF37] dark:text-[#D4AF37] whitespace-nowrap cursor-pointer"
                >
                  <Search className="h-4 w-4" />
                  <span>Tra cứu lại mã VIP đã mua</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCodeDrawerOpen((prev) => !prev);
                    setRedeemNotice(null);
                  }}
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[var(--bg-surface)] px-4 py-2 text-xs font-bold text-[#0F294A] transition-colors hover:bg-[var(--bg-subtle)] dark:text-[#FAF8F5] whitespace-nowrap cursor-pointer"
                >
                  <KeyRound className="h-4 w-4 text-[#D4AF37]" />
                  <span>
                    {codeDrawerOpen
                      ? 'Thu gọn khung nhập mã'
                      : 'Nhập mã kích hoạt tại đây'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {!isOwned && codeDrawerOpen && (
            <div className="mt-4 space-y-2.5 border-t border-[var(--border-hairline)] pt-4">
              <form
                onSubmit={handleRedeemActivationCode}
                className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
              >
                <input
                  type="text"
                  value={activationCodeInput}
                  onChange={(e) => setActivationCodeInput(sanitizeActivationCodeText(e.target.value))}
                  placeholder="Nhập mã kích hoạt (VD: HNS-DOI-2026)"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  className="min-h-[46px] min-w-0 flex-1 rounded-xl border border-[#D4AF37]/70 bg-[var(--bg-surface)] px-4 py-2 font-mono-tabular text-base font-bold tracking-wider text-[#0F294A] uppercase outline-none focus:border-[#0F294A] dark:text-[#FAF8F5] dark:focus:border-[#D4AF37]"
                />
                <button
                  type="submit"
                  disabled={redeemingCode}
                  className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#0A1D36] disabled:opacity-60 whitespace-nowrap cursor-pointer"
                >
                  {redeemingCode ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[#D4AF37]" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 text-[#D4AF37]" />
                  )}
                  <span>{redeemingCode ? 'Đang kích hoạt...' : 'Kích hoạt ngay'}</span>
                </button>
              </form>
              <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                Khi tiến hành thanh toán hoặc kích hoạt mã, bạn xác nhận đã đọc và đồng ý với{' '}
                <span className="font-medium text-[#0F294A] dark:text-[#D4AF37]">
                  Chính sách giao nhận sản phẩm số
                </span>{' '}
                &amp;{' '}
                <Link
                  href="/dieu-khoan-su-dung"
                  className="font-medium text-[#0F294A] underline hover:text-[#B45309] dark:text-[#D4AF37]"
                >
                  Điều khoản sử dụng
                </Link>{' '}
                của Hán Ngữ Studio.
              </p>
            </div>
          )}

          {redeemNotice && (
            <div
              role="status"
              className={`${!isOwned ? 'mt-3 ' : ''}rounded-xl border p-3.5 text-xs font-semibold leading-relaxed sm:text-sm ${
                redeemNotice.type === 'success'
                  ? 'border-[#0F766E]/40 bg-[#F0FDFA] text-[#0F766E] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]'
                  : 'border-[#B45309]/50 bg-[#FFFBEB] text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]'
              }`}
            >
              {redeemNotice.text}
            </div>
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* 2-COLUMN VISUAL COMPARISON: FREE ACCOUNT VS HSK 1 (3.0) BUNDLE        */}
      {/* ===================================================================== */}
      <section
        aria-label="So sánh quyền lợi Tài khoản Miễn phí và Trọn Bộ HSK 1 Chuẩn 3.0"
        className="mb-8 space-y-4"
      >
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
              Minh bạch quyền lợi học tập
            </p>
            <h2 className="font-display mt-0.5 text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-2xl">
              So sánh Tài khoản Miễn phí &amp; Trọn Bộ HSK 1 (Chuẩn 3.0)
            </h2>
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            Học tự do miễn phí mãi mãi — chỉ nâng cấp khi muốn lộ trình HSK 1 (3.0) bài bản
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-stretch">
          {/* Column 1: Free Account */}
          <article className="flex flex-col justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-hairline)] pb-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Học tự do hữu ích
                  </p>
                  <h3 className="font-display mt-1 text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-xl">
                    Tài Khoản Miễn Phí (Học tự do)
                  </h3>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    Luôn mở miễn phí cho mọi học viên tự ôn luyện mỗi ngày.
                  </p>
                </div>
                <span className="font-mono-tabular text-lg font-bold text-[#0F766E] dark:text-[#5EEAD4]">
                  0 đ
                </span>
              </div>

              <ul className="space-y-2.5 text-xs leading-relaxed text-[var(--text-ink)] sm:text-sm">
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E] dark:text-[#2DD4BF]" />
                  <span>
                    <strong>AI Chấm phát âm:</strong> Thu âm trực tiếp, chấm thanh điệu và luyện hội thoại thực tế.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E] dark:text-[#2DD4BF]" />
                  <span>
                    <strong>AR Luyện viết chữ Hán:</strong> Chiếu mẫu chữ &amp; thứ tự nét chuẩn ngay trên giấy hoặc màn hình.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E] dark:text-[#2DD4BF]" />
                  <span>
                    <strong>Flashcard &amp; Luyện tập cơ bản:</strong> Thẻ từ vựng lật 3D, bài học công khai &amp; đề cơ bản.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E] dark:text-[#2DD4BF]" />
                  <span>
                    <strong>Cộng đồng thảo luận:</strong> Hỏi đáp kinh nghiệm ôn thi &amp; chia sẻ tài liệu miễn phí.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E] dark:text-[#2DD4BF]" />
                  <span>
                    <strong>Học thử 10 từ, 10 bộ thủ, 5 câu HSK 1 (3.0) &amp; 2 câu mẫu mỗi ngành (8+ ngành):</strong> Trải nghiệm trực tiếp E-book, Bộ thủ &amp; nghe thử mẫu giao tiếp Văn phòng, Công xưởng, Bảo trì, Đầu bếp, Phục vụ, XKLĐ, Thương lượng...
                  </span>
                </li>
              </ul>
            </div>

            <div className="mt-5 border-t border-[var(--border-hairline)] pt-4">
              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-bold text-[#0F294A] transition-colors hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer sm:text-sm"
              >
                <Eye className="h-4 w-4 text-[#D4AF37]" />
                <span>Trải nghiệm Học thử miễn phí ngay</span>
              </button>
            </div>
          </article>

          {/* Column 2: Pro HSK 1 (3.0) Bundle */}
          <article className="relative flex flex-col justify-between rounded-xl border border-[#D4AF37]/75 bg-[var(--bg-surface)] p-5 sm:p-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-hairline)] pb-4">
                <div>
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
                    <Award className="h-3.5 w-3.5" />
                    <span>Lựa chọn tối ưu nhất</span>
                  </p>
                  <h3 className="font-display mt-1 text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-xl">
                    Trọn Bộ HSK 1 Chuẩn 3.0 (Mở khóa trọn đời)
                  </h3>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    Thanh toán VietQR 1 lần hoặc kích hoạt mã nhóm · Dùng trên tối đa {MAX_DEVICES} thiết bị.
                  </p>
                </div>
                <div className="text-right">
                  <span className="font-mono-tabular block text-xl font-bold text-[#B45309] dark:text-[#D4AF37]">
                    {formatVndCurrency(featuredProduct.price_vnd)}
                  </span>
                  {featuredProduct.original_price_vnd > featuredProduct.price_vnd && (
                    <span className="font-mono-tabular text-xs text-[var(--text-muted)] line-through">
                      {formatVndCurrency(featuredProduct.original_price_vnd)}
                    </span>
                  )}
                </div>
              </div>

              <ul className="space-y-2.5 text-xs leading-relaxed text-[var(--text-ink)] sm:text-sm">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309] dark:text-[#D4AF37]" />
                  <span>
                    Toàn bộ <strong>Cẩm nang E-book Tương tác 300 từ vựng HSK 1 (3.0)</strong> phân nhóm chủ đề + quy tắc biến điệu.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309] dark:text-[#D4AF37]" />
                  <span>
                    <strong>36 Flashcard Bộ Thủ Minh Họa Trực Quan (Học thử 10 bộ miễn phí):</strong> Chia 4 chương có hình tượng hình 2 màu, mẹo nhớ Hán-Việt &amp; từ ghép HSK 1 có loa đọc Bắc Kinh.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309] dark:text-[#D4AF37]" />
                  <span>
                    <strong>Phân tích Ngữ pháp 4 Lớp &amp; Bẫy dịch sai tiếng Việt:</strong> Trọn vẹn 25 cấu trúc với công thức khối màu, tư duy Việt–Trung &amp; ví dụ bóc tách từng cụm từ.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309] dark:text-[#D4AF37]" />
                  <span>
                    Chế độ <strong>Ẩn/Hiện Pinyin &amp; Nghĩa tiếng Việt</strong> thông minh để tự kiểm tra trí nhớ ngay trên E-book.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309] dark:text-[#D4AF37]" />
                  <span>
                    <strong>Ngân Hàng 75 Câu Thực Chiến (Làm thử 5 câu đầu miễn phí):</strong> 45 câu chia 3 chuyên đề kỹ năng (Từ vựng – Bộ thủ, Nghe hiểu Bắc Kinh 0.75x/1.0x, Ngữ pháp – Trật tự câu) + 2 Bộ Đề Thi Thử Tổng Hợp 30 câu bấm giờ.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309] dark:text-[#D4AF37]" />
                  <span>
                    <strong>Lộ Trình Cá Nhân Hóa 2 Bước &amp; Luyện Giao Tiếp 8+ Ngành Nghề (Văn phòng, Công xưởng, Bảo trì, Đầu bếp, Phục vụ, XKLĐ, Thương lượng...):</strong> Mở khóa toàn bộ câu cửa miệng theo ngành (có chế độ chỉ hiện Pinyin nói nhanh), 6 tình huống ghép câu thực tế &amp; Nhập vai Đối đáp AI.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309] dark:text-[#D4AF37]" />
                  <span>
                    <strong>Giải thích đáp án chi tiết từng câu</strong> &amp; lưu lịch sử tiến độ học tập cá nhân trọn đời.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309] dark:text-[#D4AF37]" />
                  <span>
                    <strong>Lộ trình cá nhân hóa, Sổ tay lỗi sai &amp; Gia sư AI nhận xét đề thi:</strong> Tự chẩn đoán điểm mạnh/yếu, gom câu từng làm sai để ôn lại và nhận đánh giá riêng sau khi nộp đề thi thử.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309] dark:text-[#D4AF37]" />
                  <span>
                    <strong>Đặc quyền Giao diện VIP: đổi hình nền, Dark Mode &amp; tự phối màu chữ/hệ màu:</strong> Tùy biến không gian học tập kính mờ theo sở thích trên toàn website.
                  </span>
                </li>
              </ul>
            </div>

            <div className="mt-5 border-t border-[#D4AF37]/35 pt-4">
              {hasUnlockedBundle ? (
                <div className="flex flex-wrap items-center gap-2.5">
                  <Link
                    href={HSK1_EBOOK_ROUTE}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#D4AF37] px-4 py-2 text-xs font-bold text-[#0F294A] hover:bg-[#E5C158] whitespace-nowrap sm:text-sm"
                  >
                    <BookOpen className="h-4 w-4" />
                    <span>Đọc Cẩm Nang Tương Tác</span>
                  </Link>
                  <Link
                    href={featuredProduct.practice_route}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 py-2 text-xs font-bold text-white hover:bg-[#0A1D36] whitespace-nowrap sm:text-sm"
                  >
                    <Sparkles className="h-4 w-4 text-[#D4AF37]" />
                    <span>Vào Phòng Luyện Tập</span>
                  </Link>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleRequestPurchase}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#0A1D36] cursor-pointer sm:text-sm"
                >
                  <Sparkles className="h-4 w-4 text-[#D4AF37]" />
                  <span>Mở khóa trọn bộ HSK 1 (3.0) ngay</span>
                </button>
              )}
            </div>
          </article>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* FREE STUDY MATERIALS FILTER & GRID (EXISTING SUPABASE DATA)           */}
      {/* ===================================================================== */}
      <section
        aria-label="Kho tài liệu miễn phí và tài liệu thành viên"
        className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5]">
              Thư viện Giáo trình PDF, File Nghe MP3 &amp; Đề thi HSK
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Lọc theo định dạng tài liệu hoặc cấp độ từ HSK 1 đến HSK 6.
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="space-y-3 border-t border-[var(--border-hairline)] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs font-semibold text-[var(--text-muted)]">
              Loại tài liệu:
            </span>
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`min-h-[40px] rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                selectedCategory === 'all'
                  ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]'
              }`}
            >
              Tất cả
            </button>
            {STUDY_MATERIAL_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[40px] rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  selectedCategory === cat
                    ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs font-semibold text-[var(--text-muted)]">
              Cấp độ HSK:
            </span>
            <button
              type="button"
              onClick={() => setSelectedHsk('all')}
              className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                selectedHsk === 'all'
                  ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0F294A]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]'
              }`}
            >
              Tất cả
            </button>
            {HSK_FILTER_LEVELS.map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setSelectedHsk(lvl)}
                className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  selectedHsk === lvl
                    ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0F294A]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]'
                }`}
              >
                HSK {lvl}
              </button>
            ))}
          </div>
        </div>
      </section>

      {errorMsg && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-[#B45309]/40 bg-[#FFFBEB] p-4 text-sm font-medium text-[#92400E] dark:border-[#F59E0B]/40 dark:bg-[#2A2212] dark:text-[#FCD34D]"
        >
          Không thể tải danh sách tài liệu: {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-56 animate-pulse rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
            />
          ))}
        </div>
      ) : materials.length === 0 ? (
        <div className="rounded-2xl border border-[#D4AF37]/50 bg-[#FAF8F5] p-10 text-center dark:bg-[#171A21]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#D4AF37]/60 bg-[#0F294A] text-[#D4AF37]">
            <BookOpen className="h-5 w-5" />
          </div>
          <h2 className="font-display mt-4 text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5]">
            Kho tài liệu miễn phí đang được cập nhật thêm giáo trình mới
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--text-muted)]">
            Giáo trình PDF, file luyện nghe MP3 và bộ đề thi HSK chọn lọc sẽ sớm được đăng tải
            tại đây.
          </p>
        </div>
      ) : filteredMaterials.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center">
          <p className="text-sm font-medium text-[var(--text-muted)]">
            Chưa có tài liệu nào phù hợp với bộ lọc hiện tại.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('all');
              setSelectedHsk('all');
            }}
            className="mt-4 inline-flex min-h-[42px] items-center rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A1D36] cursor-pointer"
          >
            Xem tất cả tài liệu
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredMaterials.map((item) => {
            const isLocked = item.require_login && !user;
            const isMp3 = item.file_format === 'mp3';

            return (
              <article
                key={item.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-[#D4AF37]/55 bg-[var(--bg-surface)] p-5 shadow-2xs transition-colors hover:border-[#D4AF37]"
              >
                <div className="space-y-3">
                  {/* Top icon & Access label */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/70 bg-[#0F294A]">
                        <FormatIcon format={item.file_format} />
                      </span>
                      <div>
                        <p className="text-xs font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                          {getFormatLabel(item.file_format)}
                        </p>
                        <p className="text-[11px] font-semibold text-[#B45309] dark:text-[#D4AF37]">
                          HSK {item.hsk_level}
                        </p>
                      </div>
                    </div>

                    {item.require_login ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#92400E] dark:text-[#FCD34D]">
                        <Lock className="h-3.5 w-3.5" />
                        <span>Thành viên</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                        <Unlock className="h-3.5 w-3.5" />
                        <span>Miễn phí</span>
                      </span>
                    )}
                  </div>

                  {/* Clean unboxed metadata */}
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                    <span>{item.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">
                      {item.download_count.toLocaleString('vi-VN')} lượt tải
                    </span>
                  </div>

                  {/* Title & Short Description */}
                  <div>
                    <h3 className="font-display text-lg font-bold leading-snug text-[#0F294A] dark:text-[#FAF8F5]">
                      {item.title}
                    </h3>
                    {item.description && (
                      <p className="mt-1.5 line-clamp-3 text-sm leading-relaxed text-[var(--text-muted)]">
                        {item.description}
                      </p>
                    )}
                  </div>

                  {/* Compact Inline Audio Player for MP3 */}
                  {isMp3 && (
                    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5">
                      {isLocked ? (
                        <p className="text-xs text-[var(--text-muted)]">
                          Đăng nhập bằng Gmail để nghe thử file Audio MP3 và tải về.
                        </p>
                      ) : (
                        <div className="space-y-1">
                          <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                            Nghe thử trực tiếp (MP3)
                          </p>
                          <audio controls preload="none" src={item.file_url} className="h-9 w-full">
                            Trình duyệt không hỗ trợ phát audio trực tiếp.
                          </audio>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Action Footer */}
                <div className="border-t border-[var(--border-hairline)] pt-3.5">
                  {isLocked ? (
                    <button
                      type="button"
                      onClick={() => setSignInModalOpen(true)}
                      data-track-type="document"
                      data-track-key={`material:${item.id}`}
                      data-track-label={`Mở khóa tài liệu: ${item.title}`}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0A1D36] cursor-pointer"
                    >
                      <Lock className="h-3.5 w-3.5 text-[#D4AF37]" />
                      <span>Xem &amp; Tải tài liệu</span>
                    </button>
                  ) : (
                    <a
                      href={item.file_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => void handleTrackDownload(item)}
                      data-track-type="document"
                      data-track-key={`material:${item.id}`}
                      data-track-label={`Tải tài liệu: ${item.title}`}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0A1D36]"
                    >
                      {item.file_format === 'link' ? (
                        <ExternalLink className="h-3.5 w-3.5 text-[#D4AF37]" />
                      ) : (
                        <Download className="h-3.5 w-3.5 text-[#D4AF37]" />
                      )}
                      <span>Xem &amp; Tải tài liệu</span>
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Admin VIP Access & Test Accounts Management Panel directly on /tai-lieu (Admin only) */}
      <AdminVipAccessPanel />

      {/* Admin VIP Exclusive Backgrounds Manager directly on /tai-lieu (Admin only) */}
      <AdminVipBackgroundsPanel />

      {/* Admin 25 Grammar Visual Illustrations Manager directly on /tai-lieu (Admin only) */}
      <AdminGrammarIllustrationsPanel />

      {/* Admin Activation & Group Study Codes Management Panel directly on /tai-lieu (Admin only) */}
      <AdminActivationCodesPanel />

      {/* Admin Guide Videos Manager (/huong-dan) directly on /tai-lieu (Admin only) */}
      <AdminGuideVideosPanel />

      {/* Admin HSK 1-3 NDĐV Exercises & Reverse Pairs Manager directly on /tai-lieu (Admin only) */}
      <AdminNddvExercisesPanel />

      {/* Admin Digital Commerce & Orders Panel directly on /tai-lieu (Admin only) */}
      <AdminDigitalCommercePanel
        onProductUpdated={(updated) => setFeaturedProduct(updated)}
      />

      <Hsk1PreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        product={featuredProduct}
        isOwned={hasUnlockedBundle}
        onRequestPurchase={handleRequestPurchase}
        onRequestRedeemCode={() => {
          setCodeDrawerOpen(true);
          setRedeemNotice(null);
          if (typeof window !== 'undefined') {
            window.requestAnimationFrame(() => {
              document
                .getElementById('khung-nhap-ma-kich-hoat')
                ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            });
          }
        }}
      />

      <VietQrCheckoutModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        product={featuredProduct}
        onPaidSuccess={() => {
          if (user) {
            void checkOwnership();
          }
        }}
        onRequestRedeemWithCode={handleRequestRedeemWithCode}
      />

      <GuestVipCodeLookupModal
        open={lookupModalOpen}
        onClose={() => setLookupModalOpen(false)}
        onUseCode={handleRequestRedeemWithCode}
      />

      <QuickSignInModal
        open={signInModalOpen}
        onClose={() => {
          openCodeDrawerAfterLoginRef.current = false;
          setSignInModalOpen(false);
        }}
        title="Đăng nhập để kích hoạt mã VIP"
        subtitle="Gắn quyền sở hữu trọn bộ vào tài khoản học viên"
        description="Vui lòng đăng nhập nhanh bằng Gmail hoặc tạo tài khoản Hán Ngữ Studio để nhập mã kích hoạt VIP và mở khóa Cẩm Nang Tương Tác trên tối đa 5 thiết bị."
      />

      <DeviceLimitModal
        open={deviceModalOpen}
        onClose={() => setDeviceModalOpen(false)}
        devices={linkedDevices}
        currentDeviceId={currentDeviceId}
        removalsUsedLast30Days={removalsUsed}
        limitReached={deviceLimitReached}
        onDevicesUpdated={({ devices: nextDevices, removalsUsedLast30Days: nextUsed, allowed }) => {
          setLinkedDevices(nextDevices);
          setRemovalsUsed(nextUsed);
          setDeviceLimitReached(!allowed);
        }}
      />
    </div>
  );
}
