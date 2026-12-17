'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mic,
  Printer,
  Search,
  Sparkles,
  Type,
  Unlock,
  Volume2,
  X,
} from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import {
  BeijingPhoneticModal,
  type PhoneticTargetItem,
} from '@/components/BeijingPhoneticModal';
import { DeviceLimitModal } from '@/components/DeviceLimitModal';
import { GrammarIllustrationFrame } from '@/components/GrammarIllustrationFrame';
import { Hsk1PreviewModal } from '@/components/Hsk1PreviewModal';
import { QuickSignInModal } from '@/components/QuickSignInModal';
import { RadicalFlashcardDeck } from '@/components/RadicalFlashcardDeck';
import { SpeakerWaveIcon } from '@/components/SpeakerWaveIcon';
import { VietQrCheckoutModal } from '@/components/VietQrCheckoutModal';
import { VipRoadmapWizardModal } from '@/components/VipRoadmapWizardModal';
import type { GrammarIllustrationRecord } from '@/lib/grammarIllustrations';
import type { UserLearningAnalyticsRecord } from '@/lib/hsk1Analytics';
import { FOUNDATION_LEVEL_MAP, type FoundationLevelId, type PresetVipContextKey } from '@/lib/vipContexts';
import { useBeijingTTS } from '@/hooks/useBeijingTTS';
import {
  MAX_DEVICES,
  getOrCreateClientDeviceInfo,
  type DeviceSyncResponse,
  type UserDeviceRecord,
} from '@/lib/deviceTracking';
import {
  DEFAULT_HSK1_PRODUCT,
  HSK1_30_PRODUCT_SLUG,
  calculateDiscountPercent,
  formatVndCurrency,
  normalizeDigitalProductRecord,
  type DigitalProductRecord,
} from '@/lib/digitalProducts';
import {
  HSK1_GRAMMAR_25_RULES,
  HSK1_ROADMAP_STEPS,
  HSK1_SANDHI_RULES,
  HSK1_TONE_RULES,
  HSK1_VOCAB_ITEMS,
  HSK1_VOCAB_TOPICS,
  type EbookVocabTopicId,
} from '@/lib/hsk1EbookData';
import {
  HSK1_GRAMMAR_4_LAYERS_BY_ID,
  type FormulaBlockTone,
} from '@/lib/hsk1Grammar4LayerData';
import { HSK1_RADICALS_36 } from '@/lib/hsk1RadicalsData';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import { warmUpMandarinVoices } from '@/lib/vocabAudio';

type ChapterFilter = 'all' | 'ch1' | 'radicals' | 'ch2' | 'ch3';

const BEGINNER_PINYIN_MODE_STORAGE_KEY = 'hanngu_beginner_pinyin_mode_v1';

const FORMULA_BLOCK_STYLES: Record<Exclude<FormulaBlockTone, 'operator'>, string> = {
  navy: 'border-[#0F294A] bg-[#0F294A] text-white dark:border-[#D4AF37]/70',
  gold: 'border-[#D4AF37] bg-[#FAF8F5] text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]',
  emerald:
    'border-[#0F766E]/60 bg-[#F0FDFA] text-[#0F766E] dark:bg-[#0F766E]/25 dark:text-[#5EEAD4]',
  amber:
    'border-[#B45309]/55 bg-[#FFFBEB] text-[#B45309] dark:bg-[#2A2212] dark:text-[#FCD34D]',
};

function normalizeSearchText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

export function Hsk1InteractiveEbook() {
  const { user, profile, loading: authLoading } = useAuth();
  const isAdmin = Boolean(user && isOfficialAdminEmail(user.email));
  const {
    isLoading: ttsLoading,
    isPlaying: ttsPlaying,
    activeTag,
    speak,
    stop: stopTTS,
  } = useBeijingTTS();

  const [product, setProduct] = useState<DigitalProductRecord>(DEFAULT_HSK1_PRODUCT);
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [isOwned, setIsOwned] = useState(false);

  // Modals for locked state
  const [previewOpen, setPreviewOpen] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  // 5-device tracking state
  const [currentDeviceId, setCurrentDeviceId] = useState('');
  const [linkedDevices, setLinkedDevices] = useState<UserDeviceRecord[]>([]);
  const [removalsUsed, setRemovalsUsed] = useState(0);
  const [deviceLimitReached, setDeviceLimitReached] = useState(false);
  const [deviceModalOpen, setDeviceModalOpen] = useState(false);

  // E-book smart toolbar controls
  const [chapterFilter, setChapterFilter] = useState<ChapterFilter>('all');
  const [topicFilter, setTopicFilter] = useState<EbookVocabTopicId | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [hidePinyin, setHidePinyin] = useState(false);
  const [hideMeaning, setHideMeaning] = useState(false);
  const [beginnerMode, setBeginnerMode] = useState(false);
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});
  const [illustrationsByKey, setIllustrationsByKey] = useState<
    Record<string, GrammarIllustrationRecord>
  >({});
  const [phoneticTarget, setPhoneticTarget] = useState<PhoneticTargetItem | null>(null);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [foundationLevel, setFoundationLevel] = useState<FoundationLevelId>('zero');
  const [selectedContexts, setSelectedContexts] = useState<PresetVipContextKey[]>([]);
  const [customContextGoal, setCustomContextGoal] = useState('');
  const [wizardSavedToast, setWizardSavedToast] = useState(false);

  useEffect(() => {
    warmUpMandarinVoices();
    if (typeof window !== 'undefined') {
      try {
        const storedBeginner = window.localStorage.getItem(BEGINNER_PINYIN_MODE_STORAGE_KEY);
        if (storedBeginner === '1') {
          setBeginnerMode(true);
        }
      } catch {
        // Ignore storage restrictions
      }
      const chuongParam = new URLSearchParams(window.location.search).get('chuong');
      if (
        chuongParam === 'ch1' ||
        chuongParam === 'radicals' ||
        chuongParam === 'ch2' ||
        chuongParam === 'ch3'
      ) {
        setChapterFilter(chuongParam);
      }
    }
    return () => {
      stopTTS();
    };
  }, [stopTTS]);

  const loadProductInfo = useCallback(async () => {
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
          setProduct(normalized);
        }
      }
    } catch {
      // Fallback safely to DEFAULT_HSK1_PRODUCT
    }
  }, []);

  const checkAccessAndDevices = useCallback(async () => {
    if (authLoading) return;
    const devInfo = getOrCreateClientDeviceInfo();
    if (devInfo.deviceId) {
      setCurrentDeviceId(devInfo.deviceId);
    }

    if (!user) {
      setIsOwned(false);
      setLinkedDevices([]);
      setRemovalsUsed(0);
      setDeviceLimitReached(false);
      setCheckingAccess(false);
      return;
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setIsOwned(isAdmin);
      setCheckingAccess(false);
      return;
    }

    setCheckingAccess(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) {
        setIsOwned(isAdmin);
        return;
      }

      const [accessRes, deviceRes] = await Promise.all([
        fetch(`/api/payment/access?productSlug=${encodeURIComponent(HSK1_30_PRODUCT_SLUG)}`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        devInfo.deviceId
          ? fetch('/api/devices/sync', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({
                deviceId: devInfo.deviceId,
                deviceName: devInfo.deviceName,
              }),
            })
          : Promise.resolve(null),
      ]);

      if (accessRes.ok) {
        const payload = (await accessRes.json()) as { ok?: boolean; owned?: boolean };
        setIsOwned(Boolean((payload.ok && payload.owned) || isAdmin));
      } else {
        setIsOwned(isAdmin);
      }

      if (deviceRes && deviceRes.ok) {
        const devPayload = (await deviceRes.json()) as DeviceSyncResponse;
        if (devPayload.ok) {
          setLinkedDevices(devPayload.devices ?? []);
          setRemovalsUsed(devPayload.removalsUsedLast30Days ?? 0);
          setDeviceLimitReached(Boolean(devPayload.limitReached) && !isAdmin);
        }
      }
    } catch {
      setIsOwned(isAdmin);
    } finally {
      setCheckingAccess(false);
    }
  }, [authLoading, isAdmin, user]);

  useEffect(() => {
    void loadProductInfo();
  }, [loadProductInfo]);

  useEffect(() => {
    void checkAccessAndDevices();
  }, [checkAccessAndDevices]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/grammar-illustrations')
      .then((res) => res.json())
      .then((payload: { ok?: boolean; items?: GrammarIllustrationRecord[] }) => {
        if (cancelled || !payload.ok || !Array.isArray(payload.items)) return;
        const map: Record<string, GrammarIllustrationRecord> = {};
        for (const item of payload.items) {
          map[item.grammar_key] = item;
        }
        setIllustrationsByKey(map);
      })
      .catch(() => null);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!user || (!isOwned && !isAdmin)) return;
    let cancelled = false;
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;
    supabase.auth.getSession().then(({ data: sessionData }) => {
      const token = sessionData?.session?.access_token;
      if (!token || cancelled) return;
      fetch('/api/hsk1/analytics', {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((res) => res.json())
        .then((payload: { ok?: boolean; analytics?: UserLearningAnalyticsRecord }) => {
          if (cancelled || !payload.ok || !payload.analytics) return;
          setFoundationLevel(payload.analytics.foundation_level);
          setSelectedContexts(payload.analytics.selected_contexts);
          setCustomContextGoal(payload.analytics.custom_context_goal);
        })
        .catch(() => null);
    });
    return () => {
      cancelled = true;
    };
  }, [isAdmin, isOwned, user]);

  const toggleRevealItem = useCallback((key: string) => {
    setRevealedKeys((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  }, []);

  const handleToggleHidePinyin = useCallback(() => {
    setHidePinyin((prev) => !prev);
    setRevealedKeys((prev) => {
      const next: Record<string, boolean> = {};
      for (const [k, v] of Object.entries(prev)) {
        if (!k.startsWith('pinyin:')) next[k] = v;
      }
      return next;
    });
  }, []);

  const handleToggleHideMeaning = useCallback(() => {
    setHideMeaning((prev) => !prev);
    setRevealedKeys((prev) => {
      const next: Record<string, boolean> = {};
      for (const [k, v] of Object.entries(prev)) {
        if (!k.startsWith('meaning:')) next[k] = v;
      }
      return next;
    });
  }, []);

  const handleToggleBeginnerMode = useCallback(() => {
    const next = !beginnerMode;
    setBeginnerMode(next);
    if (next) {
      setHidePinyin(false);
    }
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(BEGINNER_PINYIN_MODE_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage error
      }
    }
  }, [beginnerMode]);

  const handlePrintEbook = useCallback(() => {
    if (typeof window === 'undefined') return;
    stopTTS();
    // Temporarily ensure everything visible when printing? Wait: keep learner's current view or print cleanly!
    window.print();
  }, [stopTTS]);

  const normalizedQuery = useMemo(() => normalizeSearchText(searchQuery), [searchQuery]);

  const filteredVocabByTopic = useMemo(() => {
    const activeTopics =
      topicFilter === 'all'
        ? HSK1_VOCAB_TOPICS
        : HSK1_VOCAB_TOPICS.filter((t) => t.id === topicFilter);

    return activeTopics
      .map((topic) => {
        const items = HSK1_VOCAB_ITEMS.filter((item) => {
          if (item.topicId !== topic.id) return false;
          if (!normalizedQuery) return true;
          const haystack = normalizeSearchText(
            `${item.order} #${String(item.order).padStart(3, '0')} ${item.hanzi} ${item.pinyin} ${item.hanViet} ${item.meaning} ${item.exampleHanzi} ${item.examplePinyin} ${item.exampleMeaning}`
          );
          return haystack.includes(normalizedQuery);
        });
        return { topic, items };
      })
      .filter((group) => group.items.length > 0);
  }, [normalizedQuery, topicFilter]);

  const topicCountsById = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of HSK1_VOCAB_ITEMS) {
      counts[item.topicId] = (counts[item.topicId] ?? 0) + 1;
    }
    return counts;
  }, []);

  const filteredGrammarRules = useMemo(() => {
    if (!normalizedQuery) return HSK1_GRAMMAR_25_RULES;
    return HSK1_GRAMMAR_25_RULES.filter((rule) => {
      const layer = HSK1_GRAMMAR_4_LAYERS_BY_ID[rule.id];
      const layerText = layer
        ? `${layer.mindsetNote} ${layer.trapComparison.wrongHanzi} ${layer.trapComparison.correctHanzi} ${layer.trapComparison.reason} ${layer.chunkedExamples
            .map((e) => `${e.hanzi} ${e.pinyin} ${e.meaning}`)
            .join(' ')}`
        : '';
      const haystack = normalizeSearchText(
        `${rule.id} ${rule.index} ${rule.title} ${rule.formula} ${rule.explanation} ${rule.vietnameseMistake} ${layerText} ${rule.examples
          .map((e) => `${e.hanzi} ${e.pinyin} ${e.meaning}`)
          .join(' ')}`
      );
      return haystack.includes(normalizedQuery);
    });
  }, [normalizedQuery]);

  const filteredSandhiRules = useMemo(() => {
    if (!normalizedQuery) return HSK1_SANDHI_RULES;
    return HSK1_SANDHI_RULES.filter((s) => {
      const haystack = normalizeSearchText(
        `${s.title} ${s.formula} ${s.rule} ${s.vietnameseTip} ${s.examples
          .map((e) => `${e.hanzi} ${e.writtenPinyin} ${e.spokenPinyin} ${e.ruleGroupLabel ?? ''} ${e.meaning}`)
          .join(' ')}`
      );
      return haystack.includes(normalizedQuery);
    });
  }, [normalizedQuery]);

  const filteredVocabTotal = useMemo(
    () => filteredVocabByTopic.reduce((sum, g) => sum + g.items.length, 0),
    [filteredVocabByTopic]
  );

  const licenseHolderLabel = useMemo(() => {
    const fullName = profile?.full_name?.trim();
    const email = user?.email?.trim();
    if (fullName && email) return `${fullName} (${email})`;
    return fullName || email || 'Học viên Hán Ngữ Studio';
  }, [profile?.full_name, user?.email]);

  const discountPct = calculateDiscountPercent(
    product.price_vnd,
    product.original_price_vnd
  );

  const hasUnlocked = isOwned || isAdmin;

  // Loading state
  if (authLoading || checkingAccess) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-[#D4AF37]/45 bg-[var(--bg-surface)] py-16 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#D4AF37]" />
          <p className="text-sm font-semibold text-[#0F294A] dark:text-[#FAF8F5]">
            Đang xác thực quyền đọc Cẩm Nang Tương Tác HSK 1 (3.0)...
          </p>
        </div>
      </main>
    );
  }

  // Locked gate for non-owners / unauthenticated visitors
  if (!hasUnlocked) {
    return (
      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/tai-lieu"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4AF37]/65 bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[#0F294A] transition-colors hover:bg-[var(--bg-subtle)] dark:text-[#FAF8F5]"
          >
            <ArrowLeft className="h-4 w-4 text-[#D4AF37]" />
            <span>Quay lại Kho Tài Liệu</span>
          </Link>

          <Link
            href="/nhap-mon"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#D4AF37] px-4 py-2 text-xs font-bold text-[#0F294A] shadow-2xs transition-colors hover:bg-[#E5C158]"
          >
            <Sparkles className="h-4 w-4 text-[#0F294A]" />
            <span>Nhập Môn Từ Con Số 0 (Bảng Pinyin 15 Phút)</span>
          </Link>
        </div>

        <section className="overflow-hidden rounded-2xl border border-[#D4AF37]/75 bg-[var(--bg-surface)] shadow-sm">
          <div className="bg-[#0F294A] px-6 py-7 text-[#FAF8F5] sm:px-8">
            <p className="inline-flex items-center gap-2 text-xs font-semibold text-[#D4AF37]">
              <Lock className="h-3.5 w-3.5" />
              <span>Sách Điện Tử Tương Tác · Dành cho tài khoản đã sở hữu gói HSK 1 (3.0)</span>
            </p>
            <h1 className="font-display mt-2 text-2xl font-bold leading-snug text-white sm:text-3xl">
              Cẩm Nang Tương Tác HSK 1 (Chuẩn HSK 3.0)
            </h1>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#FAF8F5]/85">
              Ấn bản Sách Điện Tử đọc trực tiếp trên web, điện thoại và iPad: gồm lộ trình 4 bước,
              quy tắc biến điệu chuẩn Bắc Kinh, hệ thống từ vựng 8 chủ đề có giọng đọc 1.0x &amp;
              0.75x chậm, cùng 25 cấu trúc ngữ pháp cốt lõi và chức năng in đóng dấu cá nhân.
            </p>
          </div>

          <div className="space-y-6 p-6 sm:p-8">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <article className="rounded-xl border border-[#D4AF37]/45 bg-[#FAF8F5] p-4 dark:bg-[#171A21]">
                <p className="text-xs font-bold text-[#B45309] dark:text-[#D4AF37]">
                  Chương 1
                </p>
                <h2 className="mt-1 text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                  Lộ trình 4 bước &amp; Quy tắc Biến điệu
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                  Bảng 4 thanh điệu + khinh thanh, biến điệu thanh 3, 一 (yī) và 不 (bù) kèm nút
                  nghe mẫu trực tiếp.
                </p>
              </article>

              <article className="rounded-xl border border-[#D4AF37]/45 bg-[#FAF8F5] p-4 dark:bg-[#171A21]">
                <p className="text-xs font-bold text-[#B45309] dark:text-[#D4AF37]">
                  Chuyên đề Bộ thủ
                </p>
                <h2 className="mt-1 text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                  36 Bộ Thủ Minh Họa — Học 1 Nhớ 10
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                  Flashcard lật 2 mặt có hình minh họa tượng hình, mẹo nhớ và từ ghép HSK 1 có loa đọc Bắc Kinh.
                </p>
              </article>

              <article className="rounded-xl border border-[#D4AF37]/45 bg-[#FAF8F5] p-4 dark:bg-[#171A21]">
                <p className="text-xs font-bold text-[#B45309] dark:text-[#D4AF37]">
                  Chương 2
                </p>
                <h2 className="mt-1 text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                  Trọn bộ 300 Từ vựng HSK 1 (3.0) theo 8 chủ đề
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                  Đầy đủ Chữ Hán | Pinyin | Hán-Việt | Nghĩa, câu ví dụ đời sống và loa đọc Bắc Kinh 1.0x /
                  0.75x, hỗ trợ che chữ ôn tập.
                </p>
              </article>

              <article className="rounded-xl border border-[#D4AF37]/45 bg-[#FAF8F5] p-4 dark:bg-[#171A21]">
                <p className="text-xs font-bold text-[#B45309] dark:text-[#D4AF37]">
                  Chương 3
                </p>
                <h2 className="mt-1 text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                  25 Ngữ pháp Phân tích 4 Lớp
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                  Công thức khối màu, tư duy Việt–Trung, bẫy dịch từng chữ và ví dụ bóc tách từng cụm từ.
                </p>
              </article>
            </div>

            <div className="flex flex-col gap-4 rounded-2xl border border-[#D4AF37]/60 bg-[#FAF8F5] p-5 dark:bg-[#171A21] sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold text-[var(--text-muted)]">
                  Mở khóa đồng thời Cẩm Nang Tương Tác &amp; Phòng Luyện Tập 4 chuyên đề
                </p>
                <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
                  <span className="font-mono-tabular text-2xl font-bold text-[#0F294A] dark:text-[#D4AF37]">
                    {formatVndCurrency(product.price_vnd)}
                  </span>
                  {product.original_price_vnd > product.price_vnd && (
                    <span className="font-mono-tabular text-sm text-[var(--text-muted)] line-through">
                      {formatVndCurrency(product.original_price_vnd)}
                    </span>
                  )}
                  {discountPct > 0 && (
                    <span className="text-xs font-bold text-[#0F766E] dark:text-[#5EEAD4]">
                      · Tiết kiệm {discountPct}%
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setPreviewOpen(true)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[var(--bg-surface)] px-4 py-2 text-xs font-bold text-[#0F294A] hover:bg-[var(--bg-subtle)] dark:text-[#FAF8F5] cursor-pointer"
                >
                  <BookOpen className="h-4 w-4 text-[#D4AF37]" />
                  <span>Xem thử miễn phí</span>
                </button>

                <Link
                  href="/tai-lieu"
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#0A1D36]"
                >
                  <Sparkles className="h-4 w-4 text-[#D4AF37]" />
                  <span>Về Kho Tài Liệu để mở khóa / nhập mã nhóm</span>
                </Link>
              </div>
            </div>

            {!user && (
              <p className="text-center text-xs text-[var(--text-muted)]">
                Bạn đã thanh toán hoặc đã kích hoạt mã học nhóm?{' '}
                <button
                  type="button"
                  onClick={() => setSignInOpen(true)}
                  className="font-bold text-[#0F294A] underline hover:text-[#B45309] dark:text-[#D4AF37] cursor-pointer"
                >
                  Đăng nhập đúng tài khoản Gmail
                </button>{' '}
                để đọc sách ngay.
              </p>
            )}

            {/* Inline Free Preview: First 10 Words of Chapter 2 */}
            <div className="space-y-4 border-t border-[var(--border-hairline)] pt-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-[#B45309] dark:text-[#D4AF37]">
                    Học thử miễn phí trực tiếp · Chương 2 (10 / {HSK1_VOCAB_ITEMS.length} từ)
                  </p>
                  <h2 className="font-display mt-0.5 text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                    10 Từ Vựng Đầu Tiên — Chủ đề 1: Chào hỏi, Đại từ &amp; Giao tiếp cơ bản
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={beginnerMode}
                    onClick={handleToggleBeginnerMode}
                    className={`inline-flex min-h-[38px] items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                      beginnerMode
                        ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                        : 'border-[#D4AF37]/60 bg-[var(--bg-surface)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5]'
                    }`}
                  >
                    <Type className="h-3.5 w-3.5 text-[#D4AF37]" />
                    <span>Chế độ Người mới (Pinyin cỡ lớn)</span>
                  </button>
                  <span className="font-mono-tabular text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                    Từ #001 – #010 mở miễn phí
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {HSK1_VOCAB_ITEMS.slice(0, 10).map((item) => {
                  const wordTag1x = `free-w-${item.id}-1x`;
                  const wordTag075 = `free-w-${item.id}-075`;
                  const exTag1x = `free-ex-${item.id}-1x`;
                  const exTag075 = `free-ex-${item.id}-075`;

                  return (
                    <article
                      key={`free-${item.id}`}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-[#D4AF37]/45 bg-[#FAF8F5] p-4 dark:bg-[#171A21]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1.5">
                          {beginnerMode ? (
                            <div className="space-y-0.5">
                              <div className="flex flex-wrap items-baseline gap-2">
                                <span className="font-mono-tabular text-[11px] font-bold text-[#B45309] dark:text-[#D4AF37]">
                                  #{String(item.order).padStart(3, '0')}
                                </span>
                                <span className="text-xl font-bold leading-tight text-[#B45309] dark:text-[#D4AF37]">
                                  {item.pinyin}
                                </span>
                              </div>
                              <p className="font-hanzi text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                                {item.hanzi} ·{' '}
                                <span className="font-sans text-xs font-semibold text-[var(--text-muted)]">
                                  {item.hanViet}
                                </span>{' '}
                                ·{' '}
                                <span className="font-sans text-xs font-bold text-[#0F766E] dark:text-[#5EEAD4]">
                                  {item.meaning}
                                </span>
                              </p>
                            </div>
                          ) : (
                            <>
                              <div className="flex flex-wrap items-baseline gap-2">
                                <span className="font-mono-tabular text-[11px] font-bold text-[#B45309] dark:text-[#D4AF37]">
                                  #{String(item.order).padStart(3, '0')}
                                </span>
                                <span className="font-hanzi text-2xl font-bold leading-none text-[#0F294A] dark:text-[#FAF8F5]">
                                  {item.hanzi}
                                </span>
                              </div>
                              <p className="text-xs leading-relaxed text-[var(--text-ink)]">
                                <strong className="font-hanzi text-[#0F294A] dark:text-[#FAF8F5]">
                                  {item.hanzi}
                                </strong>{' '}
                                |{' '}
                                <strong className="text-[#B45309] dark:text-[#D4AF37]">
                                  {item.pinyin}
                                </strong>{' '}
                                |{' '}
                                <span className="font-semibold text-[var(--text-muted)]">
                                  {item.hanViet}
                                </span>{' '}
                                |{' '}
                                <strong className="text-[#0F766E] dark:text-[#5EEAD4]">
                                  {item.meaning}
                                </strong>
                              </p>
                            </>
                          )}
                        </div>

                        <div className="flex shrink-0 flex-col gap-1">
                          <button
                            type="button"
                            onClick={() => speak(item.hanzi, { tag: wordTag1x, rate: 1.0 })}
                            className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-[#D4AF37] bg-[#0F294A] px-2.5 text-[11px] font-bold text-white hover:bg-[#0A1D36] cursor-pointer"
                          >
                            <SpeakerWaveIcon
                              active={ttsPlaying && activeTag === wordTag1x}
                              loading={ttsLoading && activeTag === wordTag1x}
                              className="h-3.5 w-3.5 text-[#D4AF37]"
                            />
                            <span>1.0x</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => speak(item.hanzi, { tag: wordTag075, rate: 0.75 })}
                            className="inline-flex h-8 items-center justify-center rounded-lg border border-[#D4AF37]/70 bg-[var(--bg-surface)] px-2.5 text-[11px] font-bold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer"
                          >
                            <span>0.75x</span>
                          </button>
                        </div>
                      </div>

                      <div className="flex items-start justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
                        <div className="min-w-0 space-y-0.5 text-xs">
                          {beginnerMode ? (
                            <>
                              <p className="text-base font-bold leading-snug text-[#B45309] dark:text-[#D4AF37]">
                                {item.examplePinyin}
                              </p>
                              <p className="font-hanzi text-xs font-semibold text-[#0F294A] dark:text-[#FAF8F5]">
                                {item.exampleHanzi}
                              </p>
                            </>
                          ) : (
                            <>
                              <p className="font-hanzi text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                                {item.exampleHanzi}
                              </p>
                              <p className="font-medium text-[#B45309] dark:text-[#D4AF37]">
                                {item.examplePinyin}
                              </p>
                            </>
                          )}
                          <p className="text-[var(--text-muted)]">{item.exampleMeaning}</p>
                        </div>

                        <div className="flex shrink-0 flex-col gap-1">
                          <button
                            type="button"
                            onClick={() => speak(item.exampleHanzi, { tag: exTag1x, rate: 1.0 })}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-[#D4AF37]/65 bg-[var(--bg-canvas)] px-2 text-[10px] font-bold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer"
                          >
                            <SpeakerWaveIcon
                              active={ttsPlaying && activeTag === exTag1x}
                              loading={ttsLoading && activeTag === exTag1x}
                              className="h-3 w-3 text-[#D4AF37]"
                            />
                            <span>Câu 1x</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => speak(item.exampleHanzi, { tag: exTag075, rate: 0.75 })}
                            className="inline-flex h-7 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 text-[10px] font-semibold text-[var(--text-muted)] hover:border-[#D4AF37] cursor-pointer"
                          >
                            <span>0.75x</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D4AF37]/60 bg-[#0F294A] px-4 py-3.5 text-white">
                <p className="text-xs leading-relaxed text-[#FAF8F5]">
                  <strong className="text-[#D4AF37]">290 từ còn lại (#011–#300)</strong> cùng trọn bộ 36 Bộ thủ &amp; 25 Ngữ pháp 4 Lớp sẽ mở khóa vĩnh viễn cho tài khoản VIP.
                </p>
                <Link
                  href="/tai-lieu"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 py-1.5 text-xs font-bold text-[#0F294A] hover:bg-[#E5C158] whitespace-nowrap"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Mở khóa trọn bộ 300 từ</span>
                </Link>
              </div>
            </div>

            {/* Inline Free Preview: First 3 Grammar Structures (4-Layer Analysis) */}
            <div className="space-y-4 border-t border-[var(--border-hairline)] pt-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-[#B45309] dark:text-[#D4AF37]">
                    Học thử miễn phí trực tiếp · Chương 3 (3 / {HSK1_GRAMMAR_25_RULES.length} cấu trúc)
                  </p>
                  <h2 className="font-display mt-0.5 text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                    3 Cấu Trúc Ngữ Pháp Đầu Tiên — Phân Tích Chuyên Sâu 4 Lớp
                  </h2>
                </div>
                <span className="font-mono-tabular text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                  Cấu trúc #01 – #03 mở miễn phí
                </span>
              </div>

              <div className="space-y-5">
                {HSK1_GRAMMAR_25_RULES.slice(0, 3).map((rule) => {
                  const layer = HSK1_GRAMMAR_4_LAYERS_BY_ID[rule.id];
                  const examplesList = layer ? layer.chunkedExamples : [];

                  return (
                    <article
                      key={`free-grammar-${rule.id}`}
                      className="space-y-4 rounded-2xl border border-[#D4AF37]/55 bg-[#FAF8F5] p-4 dark:bg-[#171A21] sm:p-5"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#D4AF37]/30 pb-3">
                        <h3 className="font-display text-base font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-lg">
                          <span className="font-mono-tabular mr-2 text-[#B45309] dark:text-[#D4AF37]">
                            {String(rule.index).padStart(2, '0')}.
                          </span>
                          {rule.title}
                        </h3>
                      </div>

                      <GrammarIllustrationFrame
                        grammarKey={rule.id}
                        customIllustration={illustrationsByKey[rule.id]}
                        compact
                      />

                      {/* Lớp 1 */}
                      <div className="space-y-2 rounded-xl border border-[#D4AF37]/45 bg-[var(--bg-surface)] p-3.5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
                          Lớp 1 · Sơ đồ công thức khối màu
                        </p>
                        {layer ? (
                          <div className="flex flex-wrap items-center gap-2">
                            {layer.formulaBlocks.map((block, bIdx) =>
                              block.tone === 'operator' ? (
                                <span
                                  key={`free-${rule.id}-op-${bIdx}`}
                                  className="px-0.5 font-mono text-sm font-bold text-[var(--text-muted)]"
                                >
                                  {block.text}
                                </span>
                              ) : (
                                <span
                                  key={`free-${rule.id}-blk-${bIdx}`}
                                  className={`inline-flex min-h-[32px] items-center rounded-lg border px-2.5 py-1 text-xs font-bold shadow-2xs ${
                                    FORMULA_BLOCK_STYLES[block.tone]
                                  }`}
                                >
                                  {block.text}
                                </span>
                              )
                            )}
                          </div>
                        ) : (
                          <div className="rounded-lg bg-[#0F294A] px-3 py-2 font-mono text-xs font-bold text-white">
                            {rule.formula}
                          </div>
                        )}
                      </div>

                      {/* Lớp 2 */}
                      <div className="space-y-1.5 rounded-xl border border-[#0F294A]/20 bg-[var(--bg-surface)] p-3.5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#0F294A] dark:text-[#D4AF37]">
                          Lớp 2 · Giải mã tư duy Việt – Trung
                        </p>
                        <p className="text-xs leading-relaxed text-[var(--text-ink)] sm:text-sm">
                          {layer ? layer.mindsetNote : rule.explanation}
                        </p>
                      </div>

                      {/* Lớp 3 */}
                      {layer && (
                        <div className="space-y-2.5 rounded-xl border border-[#D4AF37]/45 bg-[var(--bg-surface)] p-3.5">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
                            Lớp 3 · Cảnh báo &ldquo;Bẫy dịch từng chữ&rdquo; (Cần tránh vs. Chuẩn xác)
                          </p>
                          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                            <div className="rounded-xl border-2 border-[#B45309]/50 bg-[#FFFBEB] p-3 dark:bg-[#2A2212]">
                              <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B45309] dark:text-[#FCD34D]">
                                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                                <span>Cần tránh (Bẫy dịch từng chữ)</span>
                              </p>
                              <p className="font-hanzi mt-1 text-base font-bold text-[#92400E] line-through decoration-[#B45309]/60 dark:text-[#FDE68A]">
                                {layer.trapComparison.wrongHanzi}
                              </p>
                              <p className="mt-0.5 text-xs font-medium text-[#B45309] dark:text-[#FCD34D]">
                                {layer.trapComparison.wrongPinyin}
                              </p>
                              <p className="mt-1 text-xs text-[#92400E]/90 dark:text-[#FDE68A]/85">
                                {layer.trapComparison.wrongLiteral}
                              </p>
                            </div>

                            <div className="rounded-xl border-2 border-[#0F766E]/55 bg-[#F0FDFA] p-3 dark:bg-[#0F766E]/20">
                              <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F766E] dark:text-[#5EEAD4]">
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                <span>Cách nói chuẩn bản xứ</span>
                              </p>
                              <p className="font-hanzi mt-1 text-base font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                                {layer.trapComparison.correctHanzi}
                              </p>
                              <p className="mt-0.5 text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                                {layer.trapComparison.correctPinyin}
                              </p>
                              <p className="mt-1 text-xs text-[#0F766E]/90 dark:text-[#FAF8F5]/85">
                                {layer.trapComparison.correctMeaning}
                              </p>
                            </div>
                          </div>
                          <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                            <strong className="text-[#0F294A] dark:text-[#FAF8F5]">Vì sao cần sửa:</strong>{' '}
                            {layer.trapComparison.reason}
                          </p>
                        </div>
                      )}

                      {/* Lớp 4 */}
                      <div className="space-y-2.5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
                          Lớp 4 · Ví dụ thực tế bóc tách từng cụm từ
                        </p>
                        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                          {(examplesList.length > 0 ? examplesList : rule.examples).map((ex, idx) => {
                            const tag1x = `free-g-${rule.id}-${idx}-1x`;
                            const tag075 = `free-g-${rule.id}-${idx}-075`;
                            const chunks = 'chunks' in ex ? ex.chunks : [];

                            return (
                              <div
                                key={`free-${rule.id}-ex-${idx}`}
                                className="flex flex-col justify-between gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0 space-y-1">
                                    <p className="text-[11px] font-bold text-[var(--text-muted)]">
                                      Ví dụ {idx + 1}
                                    </p>
                                    {beginnerMode ? (
                                      <>
                                        <p className="text-base font-bold leading-snug text-[#B45309] dark:text-[#D4AF37]">
                                          {ex.pinyin}
                                        </p>
                                        <p className="font-hanzi text-xs font-semibold text-[#0F294A] dark:text-[#FAF8F5]">
                                          {ex.hanzi}
                                        </p>
                                      </>
                                    ) : (
                                      <>
                                        <p className="font-hanzi text-base font-bold leading-snug text-[#0F294A] dark:text-[#FAF8F5]">
                                          {ex.hanzi}
                                        </p>
                                        <p className="text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
                                          {ex.pinyin}
                                        </p>
                                      </>
                                    )}
                                    <p className="text-xs text-[var(--text-muted)]">{ex.meaning}</p>
                                  </div>

                                  <div className="flex shrink-0 flex-col gap-1">
                                    <button
                                      type="button"
                                      onClick={() => speak(ex.hanzi, { tag: tag1x, rate: 1.0 })}
                                      className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-[#D4AF37] bg-[#0F294A] px-2.5 text-[11px] font-bold text-white hover:bg-[#0A1D36] cursor-pointer"
                                    >
                                      <SpeakerWaveIcon
                                        active={ttsPlaying && activeTag === tag1x}
                                        loading={ttsLoading && activeTag === tag1x}
                                        className="h-3.5 w-3.5 text-[#D4AF37]"
                                      />
                                      <span>1.0x</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => speak(ex.hanzi, { tag: tag075, rate: 0.75 })}
                                      className="inline-flex h-8 items-center justify-center rounded-lg border border-[#D4AF37]/70 bg-[var(--bg-canvas)] px-2.5 text-[11px] font-bold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer"
                                    >
                                      <span>0.75x</span>
                                    </button>
                                  </div>
                                </div>

                                {chunks.length > 0 && (
                                  <div className="border-t border-[var(--border-hairline)] pt-2">
                                    <div className="flex flex-wrap gap-1.5">
                                      {chunks.map((chunk, cIdx) => (
                                        <div
                                          key={`free-${rule.id}-ex-${idx}-ch-${cIdx}`}
                                          className="rounded-lg border border-[#D4AF37]/35 bg-[#FAF8F5] px-2 py-1 dark:bg-[#1E222B]"
                                        >
                                          {beginnerMode ? (
                                            <>
                                              <p className="text-xs font-bold text-[#B45309] dark:text-[#D4AF37]">
                                                {chunk.pinyin}
                                              </p>
                                              <p className="font-hanzi text-[11px] font-semibold text-[#0F294A] dark:text-[#FAF8F5]">
                                                {chunk.hanzi}
                                              </p>
                                            </>
                                          ) : (
                                            <>
                                              <p className="font-hanzi text-xs font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                                                {chunk.hanzi}
                                              </p>
                                              <p className="text-[10px] font-semibold text-[#B45309] dark:text-[#D4AF37]">
                                                {chunk.pinyin}
                                              </p>
                                            </>
                                          )}
                                          <p className="text-[10px] text-[#0F766E] dark:text-[#5EEAD4]">
                                            {chunk.meaning}
                                          </p>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D4AF37]/60 bg-[#0F294A] px-4 py-3.5 text-white">
                <p className="text-xs leading-relaxed text-[#FAF8F5]">
                  <strong className="text-[#D4AF37]">22 cấu trúc còn lại (#04–#25)</strong> gồm Từ ly hợp, Phương vị từ, Bổ ngữ 得, Câu liên tiếp 了…就… và Câu chữ 把 được mở toàn bộ cho học viên VIP.
                </p>
                <Link
                  href="/tai-lieu"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 py-1.5 text-xs font-bold text-[#0F294A] hover:bg-[#E5C158] whitespace-nowrap"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Mở khóa trọn bộ 25 cấu trúc</span>
                </Link>
              </div>
            </div>
          </div>
        </section>

        <Hsk1PreviewModal
          open={previewOpen}
          onClose={() => setPreviewOpen(false)}
          product={product}
          isOwned={hasUnlocked}
          onRequestPurchase={() => {
            if (!user) {
              setSignInOpen(true);
            } else {
              setCheckoutOpen(true);
            }
          }}
        />

        <QuickSignInModal
          open={signInOpen}
          onClose={() => setSignInOpen(false)}
          title="Đăng nhập để đọc Cẩm Nang HSK 1 (3.0)"
          subtitle="Bảo vệ quyền sở hữu vĩnh viễn theo tài khoản"
          description="Vui lòng đăng nhập bằng tài khoản đã mua gói hoặc kích hoạt mã nhóm để mở toàn bộ 3 chương sách điện tử tương tác."
        />

        <VietQrCheckoutModal
          open={checkoutOpen}
          onClose={() => setCheckoutOpen(false)}
          product={product}
          onPaidSuccess={() => {
            setIsOwned(true);
            void checkAccessAndDevices();
          }}
        />
      </main>
    );
  }

  // Device limit lockout gate (5 devices max, Admin exempted)
  if (deviceLimitReached && !isAdmin) {
    return (
      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/tai-lieu"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-[#0F294A] hover:text-[#B45309] dark:text-[#D4AF37]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Quay lại Kho Tài Liệu</span>
          </Link>
        </div>

        <section className="overflow-hidden rounded-2xl border border-[#D4AF37]/75 bg-[var(--bg-surface)] shadow-sm">
          <div className="bg-[#0F294A] px-6 py-6 text-[#FAF8F5] sm:px-8">
            <p className="inline-flex items-center gap-2 text-xs font-semibold text-[#D4AF37]">
              <Lock className="h-3.5 w-3.5" />
              <span>
                Giới hạn bảo vệ tài khoản ({linkedDevices.length}/{MAX_DEVICES} thiết bị)
              </span>
            </p>
            <h1 className="font-display mt-2 text-2xl font-bold leading-snug text-white">
              Tạm khóa đọc Cẩm Nang trên thiết bị mới
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#FAF8F5]/85">
              Tài khoản của bạn đã đăng nhập đủ tối đa {MAX_DEVICES} thiết bị. Vui lòng gỡ bớt 1
              thiết bị cũ để tiếp tục đọc Cẩm Nang Tương Tác trên thiết bị này.
            </p>
          </div>

          <div className="space-y-4 p-6 sm:p-8">
            <div className="rounded-xl border border-[#B45309]/45 bg-[#FFFBEB] p-4 text-xs leading-relaxed text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]">
              <p className="font-semibold">
                Cả Sách Điện Tử Tương Tác và Phòng Luyện Tập HSK 1 (3.0) đều được bảo vệ theo danh
                sách {MAX_DEVICES} thiết bị hợp lệ trên tài khoản.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[var(--text-muted)]">
                Số thiết bị đã liên kết:{' '}
                <strong className="font-mono-tabular text-[#0F294A] dark:text-[#D4AF37]">
                  {linkedDevices.length}/{MAX_DEVICES}
                </strong>
              </span>

              <button
                type="button"
                onClick={() => setDeviceModalOpen(true)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2 text-xs font-bold text-white hover:bg-[#0A1D36] cursor-pointer"
              >
                <Unlock className="h-4 w-4 text-[#D4AF37]" />
                <span>Mở Quản lý &amp; Gỡ thiết bị cũ</span>
              </button>
            </div>
          </div>
        </section>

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
            if (allowed) {
              setDeviceModalOpen(false);
            }
          }}
        />
      </main>
    );
  }

  const showCh1 = chapterFilter === 'all' || chapterFilter === 'ch1';
  const showRadicals = chapterFilter === 'all' || chapterFilter === 'radicals';
  const showCh2 = chapterFilter === 'all' || chapterFilter === 'ch2';
  const showCh3 = chapterFilter === 'all' || chapterFilter === 'ch3';

  return (
    <main className="ebook-print-body mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      {/* ===================================================================== */}
      {/* PRINT-ONLY PERSONAL COPYRIGHT WATERMARK HEADER & FOOTER               */}
      {/* ===================================================================== */}
      <div className="ebook-print-header hidden" aria-hidden="true">
        <span>
          Tài liệu độc quyền Hán Ngữ Studio — Cấp quyền sử dụng riêng cho: {licenseHolderLabel}
        </span>
        <span>HSK 1 · Chuẩn HSK 3.0</span>
      </div>

      <div className="ebook-print-footer hidden" aria-hidden="true">
        <span>
          Tài liệu độc quyền Hán Ngữ Studio — Cấp quyền sử dụng riêng cho: {licenseHolderLabel}
        </span>
        <span>Không chia sẻ công khai · Bảo lưu mọi bản quyền</span>
      </div>

      {/* Print-Only Cover Attribution Banner */}
      <div className="hidden rounded-xl border border-[#D4AF37] p-4 print:block">
        <p className="text-xs font-bold text-[#0F294A]">
          CẨM NANG TƯƠNG TÁC HSK 1 (CHUẨN HSK 3.0) · HÁN NGỮ STUDIO
        </p>
        <p className="mt-1 text-xs text-[#0F294A]">
          Tài liệu độc quyền Hán Ngữ Studio — Cấp quyền sử dụng riêng cho:{' '}
          <strong>{licenseHolderLabel}</strong>
        </p>
      </div>

      {/* ===================================================================== */}
      {/* TOP NAVIGATION & BOOK HEADER (HIDDEN WHEN PRINTING)                   */}
      {/* ===================================================================== */}
      <header className="no-print space-y-4 rounded-2xl border border-[#D4AF37]/65 bg-[var(--bg-surface)] p-5 shadow-2xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/tai-lieu"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-1.5 text-xs font-semibold text-[#0F294A] transition-colors hover:border-[#D4AF37] dark:text-[#FAF8F5]"
            >
              <ArrowLeft className="h-4 w-4 text-[#D4AF37]" />
              <span>Kho Tài Liệu</span>
            </Link>

            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F766E] dark:text-[#5EEAD4]">
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {isAdmin
                  ? 'Quyền Quản trị viên · Đã mở khóa trọn bộ'
                  : 'Đã mở khóa vĩnh viễn'}
              </span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/nhap-mon"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#FAF8F5] px-4 py-2 text-xs font-bold text-[#0F294A] transition-colors hover:bg-[var(--bg-subtle)] dark:bg-[#171A21] dark:text-[#FAF8F5] whitespace-nowrap"
            >
              <Sparkles className="h-4 w-4 text-[#D4AF37]" />
              <span>Nhập môn Từ Con Số 0 (Pinyin &amp; 7 Ngày)</span>
            </Link>

            <button
              type="button"
              onClick={() => setWizardOpen(true)}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#FAF8F5] px-4 py-2 text-xs font-bold text-[#0F294A] transition-colors hover:bg-[var(--bg-subtle)] dark:bg-[#171A21] dark:text-[#FAF8F5] whitespace-nowrap cursor-pointer"
            >
              <Compass className="h-4 w-4 text-[#D4AF37]" />
              <span>Lộ trình 2 Bước ({FOUNDATION_LEVEL_MAP[foundationLevel].title})</span>
            </button>

            <Link
              href={product.practice_route}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#D4AF37] px-4 py-2 text-xs font-bold text-[#0F294A] transition-colors hover:bg-[#E5C158] whitespace-nowrap"
            >
              <Sparkles className="h-4 w-4" />
              <span>Vào Phòng Luyện Tập HSK 1 (3.0)</span>
            </Link>

            <button
              type="button"
              onClick={handlePrintEbook}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#0A1D36] whitespace-nowrap cursor-pointer"
            >
              <Printer className="h-4 w-4 text-[#D4AF37]" />
              <span>In tài liệu / Lưu PDF cá nhân</span>
            </button>
          </div>
        </div>

        {wizardSavedToast && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#0F766E]/45 bg-[#F0FDFA] px-4 py-2.5 text-xs font-semibold text-[#0F766E] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]"
          >
            <span>
              Đã lưu Lộ trình 2 Bước thành công! Bạn có thể vào Phòng Thực Chiến Ngữ Cảnh để học từ vựng &amp; nhập vai AI ngay.
            </span>
            <Link
              href={`${product.practice_route}#luyen-tap-thuc-chien-ngu-canh`}
              className="font-bold underline"
            >
              Mở Phòng Thực Chiến →
            </Link>
          </div>
        )}

        <div className="border-t border-[var(--border-hairline)] pt-4">
          <p className="text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
            Sách Điện Tử Tương Tác Trực Tiếp Trên Web · Giọng đọc chuẩn Bắc Kinh (1.0x &amp; 0.75x)
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold tracking-tight text-[#0F294A] dark:text-[#FAF8F5] sm:text-3xl">
            Cẩm Nang HSK 1 Toàn Tập (Chuẩn HSK 3.0)
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-muted)]">
            4 Phần chuyên sâu: Lộ trình 4 bước &amp; Quy tắc Biến điệu · {HSK1_RADICALS_36.length} Bộ Thủ Minh Họa (Học 1 Nhớ 10) · Hệ thống Từ vựng 8 chủ đề · 25 Ngữ pháp Phân tích 4 Lớp.
          </p>
        </div>
      </header>

      {/* ===================================================================== */}
      {/* SMART READER TOOLBAR (SEARCH, CHAPTER FILTER, HIDE PINYIN/MEANING)    */}
      {/* ===================================================================== */}
      <section
        aria-label="Thanh công cụ đọc sách thông minh"
        className="no-print space-y-3.5 rounded-2xl border border-[#D4AF37]/55 bg-[#FAF8F5] p-4 shadow-2xs dark:bg-[#171A21] md:sticky md:top-16 md:z-20"
      >
        {/* Row 1: Search + Hide Pinyin/Meaning Toggles */}
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#D4AF37]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm nhanh chữ Hán, Pinyin, Hán-Việt hoặc nghĩa tiếng Việt..."
              aria-label="Tìm nhanh từ vựng hoặc ngữ pháp"
              className="min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] pl-10 pr-9 py-2 text-base text-[var(--text-ink)] outline-none focus:border-[#D4AF37]"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Xóa từ khóa tìm kiếm"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              role="switch"
              aria-checked={beginnerMode}
              onClick={handleToggleBeginnerMode}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                beginnerMode
                  ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0F294A]'
                  : 'border-[#D4AF37]/65 bg-[var(--bg-surface)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5]'
              }`}
            >
              <Type className="h-4 w-4" />
              <span>Chế độ Người mới (Pinyin cỡ lớn)</span>
            </button>

            <button
              type="button"
              aria-pressed={hidePinyin}
              onClick={handleToggleHidePinyin}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                hidePinyin
                  ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                  : 'border-[#D4AF37]/65 bg-[var(--bg-surface)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5]'
              }`}
            >
              {hidePinyin ? (
                <EyeOff className="h-4 w-4 text-[#D4AF37]" />
              ) : (
                <Eye className="h-4 w-4 text-[#D4AF37]" />
              )}
              <span>{hidePinyin ? 'Hiện Pinyin' : 'Ẩn Pinyin'}</span>
            </button>

            <button
              type="button"
              aria-pressed={hideMeaning}
              onClick={handleToggleHideMeaning}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                hideMeaning
                  ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                  : 'border-[#D4AF37]/65 bg-[var(--bg-surface)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5]'
              }`}
            >
              {hideMeaning ? (
                <EyeOff className="h-4 w-4 text-[#D4AF37]" />
              ) : (
                <Eye className="h-4 w-4 text-[#D4AF37]" />
              )}
              <span>{hideMeaning ? 'Hiện Nghĩa tiếng Việt' : 'Ẩn Nghĩa tiếng Việt'}</span>
            </button>
          </div>
        </div>

        {/* Row 2: Chapter Switcher Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-3">
          {(
            [
              { id: 'all', label: 'Toàn bộ Cẩm nang' },
              { id: 'ch1', label: 'Chương 1 · Lộ trình & Biến điệu' },
              { id: 'radicals', label: `Bộ Thủ Minh Họa (${HSK1_RADICALS_36.length})` },
              { id: 'ch2', label: `Chương 2 · Từ vựng 8 chủ đề (${HSK1_VOCAB_ITEMS.length})` },
              { id: 'ch3', label: 'Chương 3 · 25 Ngữ pháp 4 Lớp' },
            ] as const
          ).map((tab) => {
            const active = chapterFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setChapterFilter(tab.id)}
                className={`min-h-[40px] rounded-xl border px-3.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-ink)] hover:border-[#D4AF37]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Row 3: Quick Topic Filter Chips for Chapter 2 */}
        {showCh2 && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border-hairline)] pt-2.5">
            <span className="mr-1 text-[11px] font-semibold text-[var(--text-muted)]">
              Chủ đề Chương 2:
            </span>
            <button
              type="button"
              onClick={() => setTopicFilter('all')}
              className={`min-h-[36px] rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                topicFilter === 'all'
                  ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0F294A]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:border-[#D4AF37]'
              }`}
            >
              Tất cả 8 chủ đề ({HSK1_VOCAB_ITEMS.length})
            </button>
            {HSK1_VOCAB_TOPICS.map((topic) => {
              const active = topicFilter === topic.id;
              const topicCount = topicCountsById[topic.id] ?? 0;
              return (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => setTopicFilter(topic.id)}
                  className={`min-h-[36px] rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0F294A]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:border-[#D4AF37]'
                  }`}
                >
                  {topic.order}. {topic.title} ({topicCount})
                </button>
              );
            })}
          </div>
        )}

        {(hidePinyin || hideMeaning) && (
          <p className="text-[11px] font-medium text-[#B45309] dark:text-[#D4AF37]">
            Mẹo ôn tập chủ động: Chạm trực tiếp vào phần đang bị che ở từng thẻ để hé xem lại đáp
            án nhanh.
          </p>
        )}
      </section>

      {/* ===================================================================== */}
      {/* CHAPTER 1: 4-STEP ROADMAP, TONE TABLE & TONE SANDHI RULES             */}
      {/* ===================================================================== */}
      {showCh1 && (
        <section
          aria-labelledby="ebook-ch1-heading"
          className="space-y-6 rounded-2xl border border-[#D4AF37]/65 bg-[var(--bg-surface)] p-5 shadow-2xs sm:p-7"
        >
          <div className="border-b border-[var(--border-hairline)] pb-4">
            <p className="text-xs font-bold text-[#B45309] dark:text-[#D4AF37]">
              Chương 1 · Nền tảng Phát âm &amp; Chiến lược Học tập
            </p>
            <h2
              id="ebook-ch1-heading"
              className="font-display mt-1 text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-2xl"
            >
              Lộ trình 4 bước chinh phục HSK 1 (3.0) &amp; Quy tắc Biến điệu
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-muted)]">
              Hoàn thành đúng 4 bước theo trình tự bên dưới giúp người mới bắt đầu nắm vững phát âm
              chuẩn Bắc Kinh, từ vựng thực chiến và cấu trúc câu trong 8 tuần.
            </p>
          </div>

          {/* 4-Step Roadmap */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {HSK1_ROADMAP_STEPS.map((step) => (
              <article
                key={step.stepNumber}
                className="ebook-print-card flex flex-col justify-between gap-3 rounded-xl border border-[#D4AF37]/45 bg-[#FAF8F5] p-4 dark:bg-[#171A21] sm:p-5"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-mono-tabular font-bold text-[#B45309] dark:text-[#D4AF37]">
                      Bước {step.stepNumber}
                    </span>
                    <span className="font-medium text-[var(--text-muted)]">{step.duration}</span>
                  </div>
                  <h3 className="mt-1.5 text-base font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                    {step.title}
                  </h3>
                  <p className="mt-1 text-xs font-medium leading-relaxed text-[#0F766E] dark:text-[#5EEAD4]">
                    Mục tiêu: {step.target}
                  </p>
                  <ul className="mt-3 space-y-1.5 text-xs leading-relaxed text-[var(--text-ink)]">
                    {step.actions.map((act) => (
                      <li key={act} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F766E] dark:text-[#2DD4BF]" />
                        <span>{act}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            ))}
          </div>

          {/* 4 Tones + Neutral Tone Table */}
          <div className="space-y-3 pt-2">
            <h3 className="font-display text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5]">
              Bảng 4 Thanh điệu chuẩn Bắc Kinh &amp; Khinh thanh
            </h3>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {HSK1_TONE_RULES.map((tone) => {
                const pinyinKey = `pinyin:tone-${tone.id}`;
                const meaningKey = `meaning:tone-${tone.id}`;
                const maskPinyin = hidePinyin && !revealedKeys[pinyinKey];
                const maskMeaning = hideMeaning && !revealedKeys[meaningKey];
                const tag1x = `ebook-tone-${tone.id}-1x`;
                const tag075 = `ebook-tone-${tone.id}-075`;

                return (
                  <article
                    key={tone.id}
                    className="ebook-print-card flex flex-col justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                          {tone.toneLabel}
                        </p>
                        <span className="font-mono-tabular text-[11px] font-semibold text-[#B45309] dark:text-[#D4AF37]">
                          {tone.contour}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                        {tone.pitchDescription}
                      </p>
                    </div>

                    <div className="space-y-2 border-t border-[var(--border-hairline)] pt-2.5">
                      {beginnerMode && !maskPinyin ? (
                        <>
                          <p className="text-xl font-bold leading-snug text-[#B45309] dark:text-[#D4AF37]">
                            {tone.samplePinyin}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-hanzi text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                              {tone.sampleHanzi}
                            </span>
                            <span aria-hidden="true">·</span>
                            <button
                              type="button"
                              onClick={() => hideMeaning && toggleRevealItem(meaningKey)}
                              className={`text-left transition-colors ${
                                maskMeaning
                                  ? 'rounded-md border border-dashed border-[#D4AF37] bg-[#FAF8F5] px-2 py-0.5 text-[#92400E] dark:bg-[#20242D] dark:text-[#FCD34D] cursor-pointer'
                                  : 'text-[var(--text-muted)]'
                              }`}
                            >
                              {maskMeaning ? 'Đã che nghĩa (chạm để xem)' : tone.sampleMeaning}
                            </button>
                          </div>
                        </>
                      ) : (
                        <>
                          <p className="font-hanzi text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                            {tone.sampleHanzi}
                          </p>

                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <button
                              type="button"
                              onClick={() => hidePinyin && toggleRevealItem(pinyinKey)}
                              className={`text-left font-semibold transition-colors ${
                                maskPinyin
                                  ? 'rounded-md border border-dashed border-[#D4AF37] bg-[#FAF8F5] px-2 py-0.5 text-[#92400E] dark:bg-[#20242D] dark:text-[#FCD34D] cursor-pointer'
                                  : 'text-[#B45309] dark:text-[#D4AF37]'
                              }`}
                            >
                              {maskPinyin ? 'Đã che Pinyin (chạm để xem)' : tone.samplePinyin}
                            </button>
                            <span aria-hidden="true">·</span>
                            <button
                              type="button"
                              onClick={() => hideMeaning && toggleRevealItem(meaningKey)}
                              className={`text-left transition-colors ${
                                maskMeaning
                                  ? 'rounded-md border border-dashed border-[#D4AF37] bg-[#FAF8F5] px-2 py-0.5 text-[#92400E] dark:bg-[#20242D] dark:text-[#FCD34D] cursor-pointer'
                                  : 'text-[var(--text-muted)]'
                              }`}
                            >
                              {maskMeaning ? 'Đã che nghĩa (chạm để xem)' : tone.sampleMeaning}
                            </button>
                          </div>
                        </>
                      )}

                      <div className="no-print flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => speak(tone.audioText, { tag: tag1x, rate: 1.0 })}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-[#0F294A] px-3 py-1 text-xs font-bold text-white hover:bg-[#0A1D36] cursor-pointer"
                        >
                          <SpeakerWaveIcon
                            active={ttsPlaying && activeTag === tag1x}
                            loading={ttsLoading && activeTag === tag1x}
                            className="h-3.5 w-3.5 text-[#D4AF37]"
                          />
                          <span>Nghe mẫu 1.0x</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => speak(tone.audioText, { tag: tag075, rate: 0.75 })}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4AF37]/70 bg-[var(--bg-surface)] px-3 py-1 text-xs font-bold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer"
                        >
                          <SpeakerWaveIcon
                            active={ttsPlaying && activeTag === tag075}
                            loading={ttsLoading && activeTag === tag075}
                            className="h-3.5 w-3.5 text-[#D4AF37]"
                          />
                          <span>0.75x chậm</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPhoneticTarget({
                              hanzi: tone.sampleHanzi,
                              pinyin: tone.samplePinyin,
                              meaning: tone.sampleMeaning,
                            })
                          }
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#0D9488]/60 bg-[#F0FDFA] px-3 py-1 text-xs font-bold text-[#0F766E] hover:bg-[#CCFBF1] dark:bg-[#0D9488]/20 dark:text-[#5EEAD4] cursor-pointer"
                        >
                          <Mic className="h-3.5 w-3.5" />
                          <span>Luyện đọc AI</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>

          {/* 3 Mandatory Sandhi Rules (Thanh 3, 一, 不) */}
          <div className="space-y-4 pt-2">
            <div>
              <h3 className="font-display text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                3 Quy tắc Biến điệu chuẩn Bắc Kinh: Thanh 3 · 一 (yī) · 不 (bù)
              </h3>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Mỗi ví dụ đều có nút loa đối chiếu trực tiếp giữa <strong>Cách viết gốc</strong> (đọc tách từng âm) và <strong>Cách đọc thực tế</strong> (biến điệu chuẩn Bắc Kinh).
              </p>
            </div>

            {filteredSandhiRules.length === 0 ? (
              <p className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-xs text-[var(--text-muted)]">
                Không có quy tắc biến điệu nào khớp với từ khóa &ldquo;{searchQuery}&rdquo;.
              </p>
            ) : (
              <div className="space-y-5">
                {filteredSandhiRules.map((sandhi) => (
                  <article
                    key={sandhi.id}
                    className="ebook-print-card space-y-4 rounded-2xl border border-[#D4AF37]/55 bg-[#FAF8F5] p-4 dark:bg-[#171A21] sm:p-5"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h4 className="text-base font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-lg">
                        {sandhi.title}
                      </h4>
                      <span className="font-mono text-xs font-bold text-[#0F766E] dark:text-[#5EEAD4]">
                        {sandhi.badge}
                      </span>
                    </div>

                    <div className="rounded-xl border border-[#D4AF37]/45 bg-[var(--bg-surface)] px-3.5 py-2.5 font-mono text-xs font-semibold text-[#0F294A] dark:text-[#D4AF37]">
                      {sandhi.formula}
                    </div>

                    <GrammarIllustrationFrame
                      grammarKey={sandhi.id}
                      customIllustration={illustrationsByKey[sandhi.id]}
                      compact
                    />

                    <p className="text-xs leading-relaxed text-[var(--text-ink)] sm:text-sm">
                      {sandhi.rule}
                    </p>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {sandhi.examples.map((ex, idx) => {
                        const pinyinKey = `pinyin:${sandhi.id}-${idx}`;
                        const meaningKey = `meaning:${sandhi.id}-${idx}`;
                        const maskPinyin = hidePinyin && !revealedKeys[pinyinKey];
                        const maskMeaning = hideMeaning && !revealedKeys[meaningKey];
                        const tagOrig = `ebook-sandhi-${sandhi.id}-${idx}-orig`;
                        const tag1x = `ebook-sandhi-${sandhi.id}-${idx}-1x`;
                        const tag075 = `ebook-sandhi-${sandhi.id}-${idx}-075`;

                        return (
                          <div
                            key={`${sandhi.id}-${ex.hanzi}-${idx}`}
                            className="flex flex-col justify-between gap-3 rounded-xl border border-[#D4AF37]/40 bg-[var(--bg-surface)] p-3.5"
                          >
                            <div className="space-y-2">
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div>
                                  {beginnerMode && !maskPinyin ? (
                                    <>
                                      <p className="text-xl font-bold leading-tight text-[#B45309] dark:text-[#D4AF37]">
                                        {ex.spokenPinyin}
                                      </p>
                                      <p className="font-hanzi mt-0.5 text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                                        {ex.hanzi}
                                      </p>
                                    </>
                                  ) : (
                                    <p className="font-hanzi text-2xl font-bold leading-tight text-[#0F294A] dark:text-[#FAF8F5]">
                                      {ex.hanzi}
                                    </p>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => hideMeaning && toggleRevealItem(meaningKey)}
                                    className={`mt-0.5 block text-left text-xs font-medium ${
                                      maskMeaning
                                        ? 'rounded border border-dashed border-[#D4AF37] px-1.5 py-0.5 text-[#92400E] dark:text-[#FCD34D] cursor-pointer'
                                        : 'text-[var(--text-muted)]'
                                    }`}
                                  >
                                    {maskMeaning ? 'Chạm xem nghĩa' : ex.meaning}
                                  </button>
                                </div>

                                {ex.ruleGroupLabel && (
                                  <span className="rounded-lg border border-[#D4AF37]/50 bg-[#FAF8F5] px-2.5 py-1 text-[11px] font-bold text-[#B45309] dark:bg-[#20242D] dark:text-[#D4AF37]">
                                    {ex.ruleGroupLabel}
                                  </span>
                                )}
                              </div>

                              {/* So sánh Cách viết gốc vs Cách đọc thực tế */}
                              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-2">
                                  <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                                    Cách viết gốc
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => hidePinyin && toggleRevealItem(pinyinKey)}
                                    className={`mt-0.5 block text-left text-xs font-semibold ${
                                      maskPinyin
                                        ? 'rounded border border-dashed border-[#D4AF37] px-1.5 py-0.5 text-[#92400E] dark:text-[#FCD34D] cursor-pointer'
                                        : 'text-[#0F294A] dark:text-[#FAF8F5]'
                                    }`}
                                  >
                                    {maskPinyin ? 'Chạm xem Pinyin' : ex.writtenPinyin}
                                  </button>
                                </div>

                                <div className="rounded-lg border border-[#0F766E]/40 bg-[#F0FDFA] px-2.5 py-2 dark:bg-[#0F766E]/20">
                                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
                                    Cách đọc thực tế
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => hidePinyin && toggleRevealItem(pinyinKey)}
                                    className={`mt-0.5 block text-left text-xs font-bold ${
                                      maskPinyin
                                        ? 'rounded border border-dashed border-[#D4AF37] px-1.5 py-0.5 text-[#92400E] dark:text-[#FCD34D] cursor-pointer'
                                        : 'text-[#B45309] dark:text-[#D4AF37]'
                                    }`}
                                  >
                                    {maskPinyin ? 'Chạm xem Pinyin' : ex.spokenPinyin}
                                  </button>
                                </div>
                              </div>
                            </div>

                            <div className="no-print flex flex-wrap items-center gap-1.5 border-t border-[var(--border-hairline)] pt-2.5">
                              <button
                                type="button"
                                onClick={() => speak(ex.writtenAudioText, { tag: tagOrig, rate: 0.85 })}
                                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[11px] font-semibold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer"
                              >
                                <SpeakerWaveIcon
                                  active={ttsPlaying && activeTag === tagOrig}
                                  loading={ttsLoading && activeTag === tagOrig}
                                  className="h-3.5 w-3.5 text-[#D4AF37]"
                                />
                                <span>Nghe gốc</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => speak(ex.hanzi, { tag: tag1x, rate: 1.0 })}
                                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#D4AF37] bg-[#0F294A] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#0A1D36] cursor-pointer"
                              >
                                <SpeakerWaveIcon
                                  active={ttsPlaying && activeTag === tag1x}
                                  loading={ttsLoading && activeTag === tag1x}
                                  className="h-3.5 w-3.5 text-[#D4AF37]"
                                />
                                <span>Đọc thực tế 1.0x</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => speak(ex.hanzi, { tag: tag075, rate: 0.75 })}
                                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#D4AF37]/70 bg-[var(--bg-canvas)] px-2.5 py-1 text-[11px] font-bold text-[#0F294A] dark:text-[#FAF8F5] cursor-pointer"
                              >
                                <SpeakerWaveIcon
                                  active={ttsPlaying && activeTag === tag075}
                                  loading={ttsLoading && activeTag === tag075}
                                  className="h-3.5 w-3.5 text-[#D4AF37]"
                                />
                                <span>0.75x</span>
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  setPhoneticTarget({
                                    hanzi: ex.hanzi,
                                    pinyin: ex.spokenPinyin,
                                    meaning: ex.meaning,
                                  })
                                }
                                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#0D9488]/60 bg-[#F0FDFA] px-2.5 py-1 text-[11px] font-bold text-[#0F766E] hover:bg-[#CCFBF1] dark:bg-[#0D9488]/20 dark:text-[#5EEAD4] cursor-pointer"
                              >
                                <Mic className="h-3.5 w-3.5" />
                                <span>Luyện đọc AI</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="rounded-lg border border-[#B45309]/40 bg-[#FFFBEB] px-3.5 py-2.5 text-xs leading-relaxed text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]">
                      <strong>Lưu ý phát âm:</strong> {sandhi.vietnameseTip}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* CHAPTER RADICALS: 36 VISUAL RADICAL FLASHCARDS ("HỌC 1 NHỚ 10")       */}
      {/* ===================================================================== */}
      {showRadicals && (
        <section
          aria-labelledby="ebook-radicals-heading"
          className="space-y-6 rounded-2xl border border-[#D4AF37]/65 bg-[var(--bg-surface)] p-5 shadow-2xs sm:p-7"
        >
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
            <div>
              <p className="text-xs font-bold text-[#B45309] dark:text-[#D4AF37]">
                Chuyên đề Đặc biệt · Flashcard Bộ Thủ Minh Họa Trực Quan
              </p>
              <h2
                id="ebook-radicals-heading"
                className="font-display mt-1 text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-2xl"
              >
                Bộ Thủ Minh Họa — Học 1 Nhớ 10 ({HSK1_RADICALS_36.length} Bộ cốt lõi HSK 1 3.0)
              </h2>
              <p className="mt-1 max-w-3xl text-sm leading-relaxed text-[var(--text-muted)]">
                Nhìn hình tượng hình để nhớ bản chất bộ thủ, lật mặt sau để xem âm Hán-Việt, mẹo nhớ và chạm vào từng từ vựng ví dụ để nghe phát âm Bắc Kinh.
              </p>
            </div>

            <span className="font-mono-tabular text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
              {HSK1_RADICALS_36.length} Bộ thủ · 4 chương học thuật
            </span>
          </div>

          <RadicalFlashcardDeck
            radicals={HSK1_RADICALS_36}
            searchQuery={searchQuery}
            customIllustrationsByKey={illustrationsByKey}
            speak={speak}
            ttsPlaying={ttsPlaying}
            ttsLoading={ttsLoading}
            activeTag={activeTag}
            beginnerMode={beginnerMode}
          />
        </section>
      )}

      {/* ===================================================================== */}
      {/* CHAPTER 2: THEMATIC VOCABULARY (8 TOPICS, 1.0x & 0.75x AUDIO)         */}
      {/* ===================================================================== */}
      {showCh2 && (
        <section
          aria-labelledby="ebook-ch2-heading"
          className="space-y-6 rounded-2xl border border-[#D4AF37]/65 bg-[var(--bg-surface)] p-5 shadow-2xs sm:p-7"
        >
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
            <div>
              <p className="text-xs font-bold text-[#B45309] dark:text-[#D4AF37]">
                Chương 2 · Hệ thống {HSK1_VOCAB_ITEMS.length} Từ vựng Chuẩn HSK 1 (3.0)
              </p>
              <h2
                id="ebook-ch2-heading"
                className="font-display mt-1 text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-2xl"
              >
                Trọn Bộ {HSK1_VOCAB_ITEMS.length} Từ Vựng Theo 8 Chủ Đề Thực Tế
              </h2>
              <p className="mt-1 text-sm text-[var(--text-muted)]">
                Hiển thị đầy đủ Chữ Hán | Pinyin | Âm Hán Việt | Nghĩa tiếng Việt kèm câu ví dụ đời sống và loa đọc Bắc Kinh 1.0x / 0.75x cho cả từ đơn lẫn câu ví dụ.
              </p>
            </div>

            <span className="font-mono-tabular text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
              Đang hiển thị {filteredVocabTotal} / {HSK1_VOCAB_ITEMS.length} từ
            </span>
          </div>

          {filteredVocabByTopic.length === 0 ? (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-8 text-center">
              <p className="text-sm font-semibold text-[var(--text-muted)]">
                Không tìm thấy từ vựng nào khớp với &ldquo;{searchQuery}&rdquo;.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setTopicFilter('all');
                }}
                className="mt-3 inline-flex min-h-[42px] items-center rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                Hiển thị lại toàn bộ 8 chủ đề
              </button>
            </div>
          ) : (
            <div className="space-y-8">
              {filteredVocabByTopic.map(({ topic, items }) => (
                <div key={topic.id} className="space-y-3.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#D4AF37]/30 pb-2">
                    <div>
                      <h3 className="font-display text-lg font-bold text-[#0F294A] dark:text-[#D4AF37]">
                        Chủ đề {topic.order}: {topic.title}
                      </h3>
                      <p className="text-xs text-[var(--text-muted)]">{topic.subtitle}</p>
                    </div>
                    <span className="font-mono-tabular text-xs font-semibold text-[var(--text-muted)]">
                      {items.length} từ
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                    {items.map((item) => {
                      const pinyinKey = `pinyin:v-${item.id}`;
                      const meaningKey = `meaning:v-${item.id}`;
                      const exPinyinKey = `pinyin:vex-${item.id}`;
                      const exMeaningKey = `meaning:vex-${item.id}`;

                      const maskPinyin = hidePinyin && !revealedKeys[pinyinKey];
                      const maskMeaning = hideMeaning && !revealedKeys[meaningKey];
                      const maskExPinyin = hidePinyin && !revealedKeys[exPinyinKey];
                      const maskExMeaning = hideMeaning && !revealedKeys[exMeaningKey];

                      const wordTag1x = `ebook-w-${item.id}-1x`;
                      const wordTag075 = `ebook-w-${item.id}-075`;
                      const exTag1x = `ebook-ex-${item.id}-1x`;
                      const exTag075 = `ebook-ex-${item.id}-075`;

                      return (
                        <article
                          key={item.id}
                          className="ebook-print-card flex flex-col justify-between gap-3 rounded-xl border border-[#D4AF37]/45 bg-[#FAF8F5] p-4 dark:bg-[#171A21]"
                        >
                          {/* Word Head */}
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 space-y-1.5">
                              {beginnerMode && !maskPinyin ? (
                                <div className="space-y-0.5">
                                  <div className="flex flex-wrap items-baseline gap-2.5">
                                    <span className="font-mono-tabular rounded-md border border-[#D4AF37]/50 bg-[#0F294A] px-2 py-0.5 text-[11px] font-bold text-[#D4AF37]">
                                      #{String(item.order).padStart(3, '0')}
                                    </span>
                                    <span className="text-2xl font-bold leading-tight text-[#B45309] dark:text-[#D4AF37]">
                                      {item.pinyin}
                                    </span>
                                  </div>
                                  <p className="font-hanzi text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                                    {item.hanzi}
                                  </p>
                                </div>
                              ) : (
                                <div className="flex flex-wrap items-baseline gap-2.5">
                                  <span className="font-mono-tabular rounded-md border border-[#D4AF37]/50 bg-[#0F294A] px-2 py-0.5 text-[11px] font-bold text-[#D4AF37]">
                                    #{String(item.order).padStart(3, '0')}
                                  </span>
                                  <span className="font-hanzi text-3xl font-bold leading-none text-[#0F294A] dark:text-[#FAF8F5]">
                                    {item.hanzi}
                                  </span>

                                  <button
                                    type="button"
                                    onClick={() => hidePinyin && toggleRevealItem(pinyinKey)}
                                    className={`text-left text-sm font-bold transition-colors ${
                                      maskPinyin
                                        ? 'rounded-md border border-dashed border-[#D4AF37] bg-[var(--bg-surface)] px-2 py-0.5 text-xs text-[#92400E] dark:text-[#FCD34D] cursor-pointer'
                                        : 'text-[#B45309] dark:text-[#D4AF37]'
                                    }`}
                                  >
                                    {maskPinyin ? 'Đã che Pinyin (chạm xem)' : item.pinyin}
                                  </button>
                                </div>
                              )}

                              {/* Structured 4-field format: Chữ Hán | Pinyin | Âm Hán Việt | Nghĩa tiếng Việt */}
                              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs leading-relaxed">
                                <span className="font-hanzi font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                                  {item.hanzi}
                                </span>
                                <span className="text-[var(--text-muted)]">|</span>
                                <button
                                  type="button"
                                  onClick={() => hidePinyin && toggleRevealItem(pinyinKey)}
                                  className={`font-semibold ${
                                    maskPinyin
                                      ? 'rounded border border-dashed border-[#D4AF37] px-1.5 py-0.5 text-[11px] text-[#92400E] dark:text-[#FCD34D] cursor-pointer'
                                      : 'text-[#B45309] dark:text-[#D4AF37]'
                                  }`}
                                >
                                  {maskPinyin ? 'Che Pinyin' : item.pinyin}
                                </button>
                                <span className="text-[var(--text-muted)]">|</span>
                                <span className="font-semibold text-[var(--text-ink)]">
                                  {item.hanViet}
                                </span>
                                <span className="text-[var(--text-muted)]">|</span>
                                <button
                                  type="button"
                                  onClick={() => hideMeaning && toggleRevealItem(meaningKey)}
                                  className={`text-left font-bold ${
                                    maskMeaning
                                      ? 'rounded border border-dashed border-[#D4AF37] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[11px] text-[#92400E] dark:text-[#FCD34D] cursor-pointer'
                                      : 'text-[#0F766E] dark:text-[#5EEAD4]'
                                  }`}
                                >
                                  {maskMeaning ? 'Đã che Nghĩa (chạm xem)' : item.meaning}
                                </button>
                              </div>
                            </div>

                            {/* Word Audio 1.0x & 0.75x + AI Phonetic Practice */}
                            <div className="no-print flex shrink-0 flex-col gap-1.5">
                              <button
                                type="button"
                                aria-label={`Nghe từ ${item.hanzi} tốc độ 1.0x`}
                                onClick={() => speak(item.hanzi, { tag: wordTag1x, rate: 1.0 })}
                                className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-[#D4AF37] bg-[#0F294A] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#0A1D36] cursor-pointer"
                              >
                                <SpeakerWaveIcon
                                  active={ttsPlaying && activeTag === wordTag1x}
                                  loading={ttsLoading && activeTag === wordTag1x}
                                  className="h-3.5 w-3.5 text-[#D4AF37]"
                                />
                                <span>1.0x</span>
                              </button>
                              <button
                                type="button"
                                aria-label={`Nghe từ ${item.hanzi} tốc độ chậm 0.75x`}
                                onClick={() => speak(item.hanzi, { tag: wordTag075, rate: 0.75 })}
                                className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-[#D4AF37]/70 bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-bold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer"
                              >
                                <SpeakerWaveIcon
                                  active={ttsPlaying && activeTag === wordTag075}
                                  loading={ttsLoading && activeTag === wordTag075}
                                  className="h-3.5 w-3.5 text-[#D4AF37]"
                                />
                                <span>0.75x</span>
                              </button>
                              <button
                                type="button"
                                aria-label={`Luyện đọc & chấm ngữ âm từ ${item.hanzi}`}
                                onClick={() =>
                                  setPhoneticTarget({
                                    hanzi: item.hanzi,
                                    pinyin: item.pinyin,
                                    meaning: item.meaning,
                                  })
                                }
                                className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-[#0D9488]/60 bg-[#F0FDFA] px-2.5 py-1 text-[11px] font-bold text-[#0F766E] hover:bg-[#CCFBF1] dark:bg-[#0D9488]/20 dark:text-[#5EEAD4] cursor-pointer"
                              >
                                <Mic className="h-3.5 w-3.5" />
                                <span>Đọc AI</span>
                              </button>
                            </div>
                          </div>

                          {/* Example Sentence Box */}
                          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1 space-y-1">
                                {beginnerMode && !maskExPinyin ? (
                                  <>
                                    <p className="text-base font-bold leading-snug text-[#B45309] dark:text-[#D4AF37]">
                                      {item.examplePinyin}
                                    </p>
                                    <p className="font-hanzi text-xs font-semibold text-[#0F294A] dark:text-[#FAF8F5]">
                                      {item.exampleHanzi}
                                    </p>
                                  </>
                                ) : (
                                  <>
                                    <p className="font-hanzi text-sm font-bold leading-snug text-[#0F294A] dark:text-[#FAF8F5]">
                                      {item.exampleHanzi}
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() => hidePinyin && toggleRevealItem(exPinyinKey)}
                                      className={`block text-left text-xs transition-colors ${
                                        maskExPinyin
                                          ? 'rounded border border-dashed border-[#D4AF37] px-1.5 py-0.5 text-[#92400E] dark:text-[#FCD34D] cursor-pointer'
                                          : 'font-medium text-[#B45309] dark:text-[#D4AF37]'
                                      }`}
                                    >
                                      {maskExPinyin ? 'Đã che Pinyin câu ví dụ' : item.examplePinyin}
                                    </button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={() => hideMeaning && toggleRevealItem(exMeaningKey)}
                                  className={`block text-left text-xs leading-relaxed transition-colors ${
                                    maskExMeaning
                                      ? 'rounded border border-dashed border-[#D4AF37] px-1.5 py-0.5 text-[#92400E] dark:text-[#FCD34D] cursor-pointer'
                                      : 'text-[var(--text-muted)]'
                                  }`}
                                >
                                  {maskExMeaning
                                    ? 'Đã che nghĩa câu ví dụ'
                                    : item.exampleMeaning}
                                </button>
                              </div>

                              <div className="no-print flex shrink-0 flex-wrap items-center gap-1">
                                <button
                                  type="button"
                                  aria-label={`Nghe câu ví dụ của ${item.hanzi} tốc độ 1.0x`}
                                  onClick={() =>
                                    speak(item.exampleHanzi, { tag: exTag1x, rate: 1.0 })
                                  }
                                  className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#D4AF37]/65 bg-[var(--bg-canvas)] px-2 text-[11px] font-bold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer"
                                >
                                  <SpeakerWaveIcon
                                    active={ttsPlaying && activeTag === exTag1x}
                                    loading={ttsLoading && activeTag === exTag1x}
                                    className="h-3.5 w-3.5 text-[#D4AF37]"
                                  />
                                  <span>Câu 1x</span>
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Nghe câu ví dụ của ${item.hanzi} tốc độ chậm 0.75x`}
                                  onClick={() =>
                                    speak(item.exampleHanzi, { tag: exTag075, rate: 0.75 })
                                  }
                                  className="inline-flex h-9 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 text-[11px] font-semibold text-[var(--text-muted)] hover:border-[#D4AF37] hover:text-[#0F294A] cursor-pointer"
                                >
                                  <span>0.75x</span>
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Luyện đọc câu ví dụ của ${item.hanzi}`}
                                  onClick={() =>
                                    setPhoneticTarget({
                                      hanzi: item.exampleHanzi,
                                      pinyin: item.examplePinyin,
                                      meaning: item.exampleMeaning,
                                    })
                                  }
                                  className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#0D9488]/60 bg-[#F0FDFA] px-2 text-[11px] font-bold text-[#0F766E] hover:bg-[#CCFBF1] dark:bg-[#0D9488]/20 dark:text-[#5EEAD4] cursor-pointer"
                                >
                                  <Mic className="h-3.5 w-3.5" />
                                  <span>Đọc AI</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* CHAPTER 3: 25 CORE GRAMMAR STRUCTURES (4-LAYER DEEP ANALYSIS)         */}
      {/* ===================================================================== */}
      {showCh3 && (
        <section
          aria-labelledby="ebook-ch3-heading"
          className="space-y-6 rounded-2xl border border-[#D4AF37]/65 bg-[var(--bg-surface)] p-5 shadow-2xs sm:p-7"
        >
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
            <div>
              <p className="text-xs font-bold text-[#B45309] dark:text-[#D4AF37]">
                Chương 3 · Hệ thống Ngữ pháp Chuyên sâu 4 Lớp HSK 1 (3.0)
              </p>
              <h2
                id="ebook-ch3-heading"
                className="font-display mt-1 text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-2xl"
              >
                25 Cấu trúc Ngữ pháp Cốt lõi &amp; Phân Tích 4 Lớp Dễ Nhớ
              </h2>
              <p className="mt-1 text-sm text-[var(--text-muted)]">
                Mỗi cấu trúc gồm: (1) Sơ đồ công thức khối màu, (2) Giải mã tư duy Việt–Trung, (3) Cảnh báo Bẫy dịch từng chữ, và (4) Ví dụ thực tế bóc tách từng cụm từ.
              </p>
            </div>

            <span className="font-mono-tabular text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
              {filteredGrammarRules.length} / 25 cấu trúc
            </span>
          </div>

          {filteredGrammarRules.length === 0 ? (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-8 text-center">
              <p className="text-sm font-semibold text-[var(--text-muted)]">
                Không tìm thấy cấu trúc ngữ pháp nào khớp với &ldquo;{searchQuery}&rdquo;.
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="mt-3 inline-flex min-h-[42px] items-center rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                Hiển thị đủ 25 cấu trúc
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {filteredGrammarRules.map((rule) => {
                const layer = HSK1_GRAMMAR_4_LAYERS_BY_ID[rule.id];
                const examplesList = layer ? layer.chunkedExamples : [];

                return (
                  <article
                    key={rule.id}
                    className="ebook-print-card space-y-4 rounded-2xl border border-[#D4AF37]/55 bg-[#FAF8F5] p-4 dark:bg-[#171A21] sm:p-6"
                  >
                    {/* Grammar Title Header */}
                    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#D4AF37]/30 pb-3">
                      <h3 className="font-display text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-xl">
                        <span className="font-mono-tabular mr-2 text-[#B45309] dark:text-[#D4AF37]">
                          {String(rule.index).padStart(2, '0')}.
                        </span>
                        {rule.title}
                      </h3>
                    </div>

                    {/* VISUAL CONTEXT ILLUSTRATION / 2-COLOR SVG DIAGRAM */}
                    <GrammarIllustrationFrame
                      grammarKey={rule.id}
                      customIllustration={illustrationsByKey[rule.id]}
                    />

                    {/* LỚP 1 — SƠ ĐỒ CÔNG THỨC KHỐI MÀU */}
                    <div className="space-y-2 rounded-xl border border-[#D4AF37]/45 bg-[var(--bg-surface)] p-3.5 sm:p-4">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
                        Lớp 1 · Sơ đồ công thức khối màu
                      </p>

                      {layer ? (
                        <div className="flex flex-wrap items-center gap-2">
                          {layer.formulaBlocks.map((block, bIdx) =>
                            block.tone === 'operator' ? (
                              <span
                                key={`${rule.id}-op-${bIdx}`}
                                className="px-0.5 font-mono text-sm font-bold text-[var(--text-muted)]"
                              >
                                {block.text}
                              </span>
                            ) : (
                              <span
                                key={`${rule.id}-blk-${bIdx}`}
                                className={`inline-flex min-h-[34px] items-center rounded-lg border px-3 py-1 text-xs font-bold shadow-2xs sm:text-sm ${
                                  FORMULA_BLOCK_STYLES[block.tone]
                                }`}
                              >
                                {block.text}
                              </span>
                            )
                          )}
                        </div>
                      ) : (
                        <div className="rounded-lg bg-[#0F294A] px-3.5 py-2 font-mono text-xs font-bold text-white">
                          {rule.formula}
                        </div>
                      )}
                    </div>

                    {/* LỚP 2 — GIẢI MÃ TƯ DUY VIỆT – TRUNG */}
                    <div className="space-y-1.5 rounded-xl border border-[#0F294A]/20 bg-[var(--bg-surface)] p-3.5 sm:p-4">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#0F294A] dark:text-[#D4AF37]">
                        Lớp 2 · Giải mã tư duy Việt – Trung
                      </p>
                      <p className="text-xs leading-relaxed text-[var(--text-ink)] sm:text-sm">
                        {layer ? layer.mindsetNote : rule.explanation}
                      </p>
                      <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                        {rule.explanation}
                      </p>
                    </div>

                    {/* LỚP 3 — CẢNH BÁO "BẪY DỊCH TỪNG CHỮ" (CẦN TRÁNH VS CHUẨN XÁC) */}
                    {layer ? (
                      <div className="space-y-2.5 rounded-xl border border-[#D4AF37]/45 bg-[var(--bg-surface)] p-3.5 sm:p-4">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
                          Lớp 3 · Cảnh báo &ldquo;Bẫy dịch từng chữ&rdquo; (Cần tránh vs. Chuẩn xác)
                        </p>

                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                          {/* Cần tránh (Amber - ZERO bright red) */}
                          <div className="rounded-xl border-2 border-[#B45309]/50 bg-[#FFFBEB] p-3.5 dark:bg-[#2A2212]">
                            <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B45309] dark:text-[#FCD34D]">
                              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                              <span>Cần tránh (Bẫy dịch từng chữ)</span>
                            </p>
                            <p className="font-hanzi mt-1.5 text-base font-bold text-[#92400E] line-through decoration-[#B45309]/60 dark:text-[#FDE68A]">
                              {layer.trapComparison.wrongHanzi}
                            </p>
                            <p className="mt-0.5 text-xs font-medium text-[#B45309] dark:text-[#FCD34D]">
                              {layer.trapComparison.wrongPinyin}
                            </p>
                            <p className="mt-1 text-xs text-[#92400E]/90 dark:text-[#FDE68A]/85">
                              {layer.trapComparison.wrongLiteral}
                            </p>
                          </div>

                          {/* Chuẩn xác (Emerald) */}
                          <div className="rounded-xl border-2 border-[#0F766E]/55 bg-[#F0FDFA] p-3.5 dark:bg-[#0F766E]/20">
                            <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F766E] dark:text-[#5EEAD4]">
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                              <span>Cách nói chuẩn bản xứ</span>
                            </p>
                            <p className="font-hanzi mt-1.5 text-base font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                              {layer.trapComparison.correctHanzi}
                            </p>
                            <p className="mt-0.5 text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                              {layer.trapComparison.correctPinyin}
                            </p>
                            <p className="mt-1 text-xs text-[#0F766E]/90 dark:text-[#FAF8F5]/85">
                              {layer.trapComparison.correctMeaning}
                            </p>
                          </div>
                        </div>

                        <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                          <strong className="text-[#0F294A] dark:text-[#FAF8F5]">Vì sao cần sửa:</strong>{' '}
                          {layer.trapComparison.reason}
                        </p>
                      </div>
                    ) : (
                      <div className="flex items-start gap-2 rounded-xl border border-[#B45309]/45 bg-[#FFFBEB] p-3.5 text-xs leading-relaxed text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309] dark:text-[#FCD34D]" />
                        <p>
                          <strong>Lỗi sai người Việt hay gặp:</strong> {rule.vietnameseMistake}
                        </p>
                      </div>
                    )}

                    {/* LỚP 4 — VÍ DỤ THỰC TẾ BÓC TÁCH TỪNG CỤM TỪ */}
                    <div className="space-y-3">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
                        Lớp 4 · Ví dụ thực tế bóc tách từng cụm từ
                      </p>

                      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
                        {(examplesList.length > 0 ? examplesList : rule.examples).map((ex, idx) => {
                          const pinyinKey = `pinyin:g-${rule.id}-${idx}`;
                          const meaningKey = `meaning:g-${rule.id}-${idx}`;
                          const maskPinyin = hidePinyin && !revealedKeys[pinyinKey];
                          const maskMeaning = hideMeaning && !revealedKeys[meaningKey];
                          const tag1x = `ebook-g-${rule.id}-${idx}-1x`;
                          const tag075 = `ebook-g-${rule.id}-${idx}-075`;
                          const chunks = 'chunks' in ex ? ex.chunks : [];

                          return (
                            <div
                              key={`${rule.id}-ex-${idx}`}
                              className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4"
                            >
                              <div className="space-y-2.5">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0 space-y-1">
                                    <p className="text-[11px] font-bold text-[var(--text-muted)]">
                                      Ví dụ {idx + 1}
                                    </p>
                                    {beginnerMode && !maskPinyin ? (
                                      <>
                                        <p className="text-base font-bold leading-snug text-[#B45309] dark:text-[#D4AF37]">
                                          {ex.pinyin}
                                        </p>
                                        <p className="font-hanzi text-xs font-semibold text-[#0F294A] dark:text-[#FAF8F5]">
                                          {ex.hanzi}
                                        </p>
                                      </>
                                    ) : (
                                      <>
                                        <p className="font-hanzi text-base font-bold leading-snug text-[#0F294A] dark:text-[#FAF8F5]">
                                          {ex.hanzi}
                                        </p>
                                        <button
                                          type="button"
                                          onClick={() => hidePinyin && toggleRevealItem(pinyinKey)}
                                          className={`block text-left text-xs font-semibold ${
                                            maskPinyin
                                              ? 'rounded border border-dashed border-[#D4AF37] px-1.5 py-0.5 text-[#92400E] dark:text-[#FCD34D] cursor-pointer'
                                              : 'text-[#B45309] dark:text-[#D4AF37]'
                                          }`}
                                        >
                                          {maskPinyin ? 'Đã che Pinyin (chạm xem)' : ex.pinyin}
                                        </button>
                                      </>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => hideMeaning && toggleRevealItem(meaningKey)}
                                      className={`block text-left text-xs leading-relaxed ${
                                        maskMeaning
                                          ? 'rounded border border-dashed border-[#D4AF37] px-1.5 py-0.5 text-[#92400E] dark:text-[#FCD34D] cursor-pointer'
                                          : 'text-[var(--text-muted)]'
                                      }`}
                                    >
                                      {maskMeaning ? 'Đã che nghĩa (chạm xem)' : ex.meaning}
                                    </button>
                                  </div>

                                  <div className="no-print flex shrink-0 flex-col gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => speak(ex.hanzi, { tag: tag1x, rate: 1.0 })}
                                      className="inline-flex min-h-[34px] items-center justify-center gap-1 rounded-lg border border-[#D4AF37] bg-[#0F294A] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#0A1D36] cursor-pointer"
                                    >
                                      <SpeakerWaveIcon
                                        active={ttsPlaying && activeTag === tag1x}
                                        loading={ttsLoading && activeTag === tag1x}
                                        className="h-3.5 w-3.5 text-[#D4AF37]"
                                      />
                                      <span>1.0x</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => speak(ex.hanzi, { tag: tag075, rate: 0.75 })}
                                      className="inline-flex min-h-[34px] items-center justify-center gap-1 rounded-lg border border-[#D4AF37]/70 bg-[var(--bg-canvas)] px-2.5 py-1 text-[11px] font-bold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer"
                                    >
                                      <Volume2 className="h-3.5 w-3.5 text-[#D4AF37]" />
                                      <span>0.75x</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPhoneticTarget({
                                          hanzi: ex.hanzi,
                                          pinyin: ex.pinyin,
                                          meaning: ex.meaning,
                                        })
                                      }
                                      className="inline-flex min-h-[34px] items-center justify-center gap-1 rounded-lg border border-[#0D9488]/60 bg-[#F0FDFA] px-2.5 py-1 text-[11px] font-bold text-[#0F766E] hover:bg-[#CCFBF1] dark:bg-[#0D9488]/20 dark:text-[#5EEAD4] cursor-pointer"
                                    >
                                      <Mic className="h-3.5 w-3.5" />
                                      <span>Đọc AI</span>
                                    </button>
                                  </div>
                                </div>

                                {/* Phrase-by-phrase chunk breakdown */}
                                {chunks.length > 0 && (
                                  <div className="border-t border-[var(--border-hairline)] pt-2.5">
                                    <p className="mb-1.5 text-[11px] font-semibold text-[var(--text-muted)]">
                                      Bóc tách từng cụm từ:
                                    </p>
                                    <div className="flex flex-wrap gap-1.5">
                                      {chunks.map((chunk, cIdx) => (
                                        <div
                                          key={`${rule.id}-ex-${idx}-ch-${cIdx}`}
                                          className="rounded-lg border border-[#D4AF37]/35 bg-[#FAF8F5] px-2.5 py-1.5 dark:bg-[#1E222B]"
                                        >
                                          {beginnerMode && !maskPinyin ? (
                                            <>
                                              <p className="text-xs font-bold leading-tight text-[#B45309] dark:text-[#D4AF37]">
                                                {chunk.pinyin}
                                              </p>
                                              <p className="font-hanzi mt-0.5 text-[11px] font-semibold leading-tight text-[#0F294A] dark:text-[#FAF8F5]">
                                                {chunk.hanzi}
                                              </p>
                                            </>
                                          ) : (
                                            <>
                                              <p className="font-hanzi text-sm font-bold leading-tight text-[#0F294A] dark:text-[#FAF8F5]">
                                                {chunk.hanzi}
                                              </p>
                                              {!maskPinyin && (
                                                <p className="mt-0.5 text-[11px] font-semibold leading-tight text-[#B45309] dark:text-[#D4AF37]">
                                                  {chunk.pinyin}
                                                </p>
                                              )}
                                            </>
                                          )}
                                          {!maskMeaning && (
                                            <p className="mt-0.5 text-[11px] leading-tight text-[#0F766E] dark:text-[#5EEAD4]">
                                              {chunk.meaning}
                                            </p>
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      <BeijingPhoneticModal
        target={phoneticTarget}
        onClose={() => setPhoneticTarget(null)}
      />

      <VipRoadmapWizardModal
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        initialFoundation={foundationLevel}
        initialContexts={selectedContexts}
        initialCustomGoal={customContextGoal}
        isAdmin={isAdmin}
        onSaved={(updated) => {
          setFoundationLevel(updated.foundation_level);
          setSelectedContexts(updated.selected_contexts);
          setCustomContextGoal(updated.custom_context_goal);
          setWizardSavedToast(true);
        }}
      />
    </main>
  );
}
