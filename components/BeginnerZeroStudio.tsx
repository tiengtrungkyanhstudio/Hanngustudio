'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  Gamepad2,
  Lock,
  Mic,
  PenTool,
  RotateCcw,
  Sparkles,
  Type,
  Unlock,
  Volume2,
} from 'lucide-react';
import { isOfficialAdminEmail, useAuth } from '@/components/AuthProvider';
import {
  BeijingPhoneticModal,
  type PhoneticTargetItem,
} from '@/components/BeijingPhoneticModal';
import { HanziStrokePad } from '@/components/HanziStrokePad';
import { PinyinMouthSvg } from '@/components/PinyinMouthSvg';
import { QuickSignInModal } from '@/components/QuickSignInModal';
import { SpeakerWaveIcon } from '@/components/SpeakerWaveIcon';
import { VietQrCheckoutModal } from '@/components/VietQrCheckoutModal';
import { useBeijingTTS } from '@/hooks/useBeijingTTS';
import {
  BEGINNER_7_DAYS,
  BEGINNER_FINALS_36,
  BEGINNER_INITIALS_21,
  BEGINNER_TONES_5,
  TONE_GAME_ITEMS,
  TONE_GAME_OPTIONS,
  type PinyinSoundItem,
  type ToneGamePrompt,
} from '@/lib/beginnerZeroData';
import {
  DEFAULT_HSK1_PRODUCT,
  HSK1_30_PRODUCT_SLUG,
  HSK1_EBOOK_ROUTE,
  formatVndCurrency,
  normalizeDigitalProductRecord,
  type DigitalProductRecord,
} from '@/lib/digitalProducts';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import { warmUpMandarinVoices } from '@/lib/vocabAudio';

export const BEGINNER_PINYIN_MODE_STORAGE_KEY = 'hanngu_beginner_pinyin_mode_v1';
const COMPLETED_DAYS_STORAGE_KEY = 'hanngu_beginner_7day_badges_v1';

type BeginnerTab = 'pinyin' | 'tone-game' | 'roadmap-7d';
type MiniStep = 1 | 2 | 3 | 4;

function ToneContourSvg({ tone }: { tone: 1 | 2 | 3 | 4 }) {
  let d = 'M 8 14 L 56 14';
  if (tone === 2) d = 'M 8 34 L 56 10';
  if (tone === 3) d = 'M 8 24 L 26 38 L 56 16';
  if (tone === 4) d = 'M 8 10 L 56 38';

  return (
    <svg viewBox="0 0 64 46" className="h-10 w-14" aria-hidden="true">
      <line x1="6" y1="24" x2="58" y2="24" stroke="#D4AF37" strokeOpacity="0.28" strokeDasharray="3 3" />
      <path
        d={d}
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BeginnerZeroStudio() {
  const { user, loading: authLoading } = useAuth();
  const isAdmin = Boolean(user && isOfficialAdminEmail(user.email));
  const {
    isLoading: ttsLoading,
    isPlaying: ttsPlaying,
    activeTag,
    speak,
    stop: stopTTS,
  } = useBeijingTTS();

  const [activeTab, setActiveTab] = useState<BeginnerTab>('pinyin');
  const [beginnerMode, setBeginnerMode] = useState<boolean>(true);
  const [selectedSound, setSelectedSound] = useState<PinyinSoundItem>(BEGINNER_INITIALS_21[14]); // zh default highlight
  const [phoneticTarget, setPhoneticTarget] = useState<PhoneticTargetItem | null>(null);

  // VIP / Admin ownership for Day 3-7
  const [product, setProduct] = useState<DigitalProductRecord>(DEFAULT_HSK1_PRODUCT);
  const [isVipUnlocked, setIsVipUnlocked] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  // Tab 2 Tone Game state
  const [gameIndex, setGameIndex] = useState(0);
  const [gamePickedTone, setGamePickedTone] = useState<1 | 2 | 3 | 4 | null>(null);
  const [gameTotalPlayed, setGameTotalPlayed] = useState(0);
  const [gameCorrectTotal, setGameCorrectTotal] = useState(0);
  const [gameStreak, setGameStreak] = useState(0);

  // Tab 3 7-Day Roadmap state
  const [activeDayNum, setActiveDayNum] = useState<1 | 2 | 3 | 4 | 5 | 6 | 7>(1);
  const [activeMiniStep, setActiveMiniStep] = useState<MiniStep>(1);
  const [completedDays, setCompletedDays] = useState<number[]>([]);
  const [traceDoneByDay, setTraceDoneByDay] = useState<Record<number, boolean>>({});
  const [assemblePicks, setAssemblePicks] = useState<Record<string, number[]>>({});
  const [assembleChecked, setAssembleChecked] = useState<Record<string, boolean>>({});
  const [speakPracticedByDay, setSpeakPracticedByDay] = useState<Record<number, boolean>>({});

  useEffect(() => {
    warmUpMandarinVoices();
    if (typeof window !== 'undefined') {
      try {
        const storedMode = window.localStorage.getItem(BEGINNER_PINYIN_MODE_STORAGE_KEY);
        if (storedMode === '0') {
          setBeginnerMode(false);
        } else if (storedMode === '1') {
          setBeginnerMode(true);
        }
        const rawDays = window.localStorage.getItem(COMPLETED_DAYS_STORAGE_KEY);
        if (rawDays) {
          const parsed = JSON.parse(rawDays) as unknown;
          if (Array.isArray(parsed)) {
            setCompletedDays(
              parsed.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n >= 1 && n <= 7)
            );
          }
        }
      } catch {
        // Ignore storage read errors
      }
    }
    return () => {
      stopTTS();
    };
  }, [stopTTS]);

  const toggleBeginnerMode = useCallback(() => {
    setBeginnerMode((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(BEGINNER_PINYIN_MODE_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  }, []);

  // Load digital product & VIP/Admin ownership
  useEffect(() => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;
    supabase
      .from('digital_products')
      .select('*')
      .eq('slug', HSK1_30_PRODUCT_SLUG)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!error && data) {
          const norm = normalizeDigitalProductRecord(data as Record<string, unknown>);
          if (norm) setProduct(norm);
        }
      });
  }, []);

  const checkVipAccess = useCallback(async () => {
    if (authLoading) return;
    if (!user) {
      setIsVipUnlocked(false);
      return;
    }
    if (isAdmin) {
      setIsVipUnlocked(true);
      return;
    }
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) {
        setIsVipUnlocked(false);
        return;
      }
      const res = await fetch(
        `/api/payment/access?productSlug=${encodeURIComponent(HSK1_30_PRODUCT_SLUG)}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.ok) {
        const payload = (await res.json()) as { ok?: boolean; owned?: boolean };
        setIsVipUnlocked(Boolean(payload.ok && payload.owned));
      }
    } catch {
      setIsVipUnlocked(false);
    }
  }, [authLoading, isAdmin, user]);

  useEffect(() => {
    void checkVipAccess();
  }, [checkVipAccess]);

  const handleSelectPinyinSound = useCallback(
    (item: PinyinSoundItem) => {
      setSelectedSound(item);
      speak(item.sampleHanzi, { tag: `pinyin-${item.id}-1x`, rate: 1.0 });
    },
    [speak]
  );

  // Groupings for Tab 1
  const initialGroups = useMemo(() => {
    const groups = new Map<string, PinyinSoundItem[]>();
    for (const item of BEGINNER_INITIALS_21) {
      const arr = groups.get(item.groupLabel) ?? [];
      arr.push(item);
      groups.set(item.groupLabel, arr);
    }
    return Array.from(groups.entries());
  }, []);

  const finalGroups = useMemo(() => {
    const groups = new Map<string, PinyinSoundItem[]>();
    for (const item of BEGINNER_FINALS_36) {
      const arr = groups.get(item.groupLabel) ?? [];
      arr.push(item);
      groups.set(item.groupLabel, arr);
    }
    return Array.from(groups.entries());
  }, []);

  // Tab 2 Tone Game helpers
  const currentTonePrompt: ToneGamePrompt =
    TONE_GAME_ITEMS[gameIndex % TONE_GAME_ITEMS.length] ?? TONE_GAME_ITEMS[0];

  const handlePickGameTone = useCallback(
    (toneNum: 1 | 2 | 3 | 4) => {
      if (gamePickedTone !== null) return;
      setGamePickedTone(toneNum);
      setGameTotalPlayed((prev) => prev + 1);
      if (toneNum === currentTonePrompt.toneNumber) {
        setGameCorrectTotal((prev) => prev + 1);
        setGameStreak((prev) => prev + 1);
      } else {
        setGameStreak(0);
      }
    },
    [currentTonePrompt.toneNumber, gamePickedTone]
  );

  const handleNextGamePrompt = useCallback(() => {
    setGamePickedTone(null);
    const nextIdx = (gameIndex + Math.floor(Math.random() * 5) + 1) % TONE_GAME_ITEMS.length;
    setGameIndex(nextIdx);
    const nextItem = TONE_GAME_ITEMS[nextIdx];
    if (nextItem) {
      speak(nextItem.hanzi, { tag: `tone-game-${nextItem.id}`, rate: 1.0 });
    }
  }, [gameIndex, speak]);

  // Tab 3 helpers
  const activeDayPlan =
    BEGINNER_7_DAYS.find((d) => d.day === activeDayNum) ?? BEGINNER_7_DAYS[0];
  const isDayLocked = !activeDayPlan.isFreePublic && !isVipUnlocked && !isAdmin;

  const markDayBadgeEarned = useCallback((dayNum: number) => {
    setCompletedDays((prev) => {
      if (prev.includes(dayNum)) return prev;
      const next = [...prev, dayNum].sort((a, b) => a - b);
      try {
        window.localStorage.setItem(COMPLETED_DAYS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const handleToggleAssembleTile = (qId: string, tileIdx: number) => {
    if (assembleChecked[qId]) return;
    setAssemblePicks((prev) => {
      const cur = prev[qId] ?? [];
      if (cur.includes(tileIdx)) {
        return { ...prev, [qId]: cur.filter((idx) => idx !== tileIdx) };
      }
      return { ...prev, [qId]: [...cur, tileIdx] };
    });
  };

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      {/* Top Bar */}
      <header className="space-y-4 rounded-2xl border border-[#D4AF37]/65 bg-[var(--bg-surface)] p-5 shadow-2xs sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-1.5 text-xs font-semibold text-[#0F294A] transition-colors hover:border-[#D4AF37] dark:text-[#FAF8F5]"
            >
              <ArrowLeft className="h-4 w-4 text-[#D4AF37]" />
              <span>Trang chủ</span>
            </Link>
            <Link
              href={HSK1_EBOOK_ROUTE}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D4AF37]/55 bg-[#FAF8F5] px-3.5 py-1.5 text-xs font-semibold text-[#0F294A] transition-colors hover:border-[#D4AF37] dark:bg-[#171A21] dark:text-[#FAF8F5]"
            >
              <BookOpen className="h-4 w-4 text-[#D4AF37]" />
              <span>Cẩm Nang HSK 1 (3.0)</span>
            </Link>
          </div>

          {/* Beginner Mode Toggle: Prioritize Large Pinyin */}
          <button
            type="button"
            role="switch"
            aria-checked={beginnerMode}
            onClick={toggleBeginnerMode}
            className={`inline-flex min-h-[42px] items-center gap-2.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
              beginnerMode
                ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                : 'border-[#D4AF37]/65 bg-[var(--bg-canvas)] text-[#0F294A] dark:text-[#FAF8F5]'
            }`}
          >
            <Type className="h-4 w-4 text-[#D4AF37]" />
            <span>Chế độ Người mới (Ưu tiên Pinyin cỡ lớn):</span>
            <span
              className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                beginnerMode
                  ? 'bg-[#D4AF37] text-[#0F294A]'
                  : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'
              }`}
            >
              {beginnerMode ? 'ĐANG BẬT' : 'ĐANG TẮT'}
            </span>
          </button>
        </div>

        <div className="border-t border-[var(--border-hairline)] pt-4">
          <p className="text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
            Dành cho người chưa biết gì · Không cần nhớ mặt chữ Hán ngay từ đầu
          </p>
          <h1 className="font-display mt-1 text-balance text-2xl font-bold tracking-tight text-[#0F294A] dark:text-[#FAF8F5] sm:text-3xl">
            Nhập Môn Tiếng Trung Từ Con Số 0
          </h1>
          <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-[var(--text-muted)]">
            Xóa mù bảng phát âm Pinyin trong 15 phút với sơ đồ đặt lưỡi 2 màu trực quan, chơi trò bắt
            nhịp 4 thanh điệu và đi từng bước qua Lộ trình 7 ngày (học miễn phí 100% Bảng Pinyin, Trò
            chơi Thanh điệu và Ngày 1–2 không cần đăng nhập).
          </p>
        </div>

        {/* 3-Tab Switcher */}
        <div
          role="tablist"
          aria-label="Khu vực học Nhập môn từ con số 0"
          className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-3"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'pinyin'}
            onClick={() => setActiveTab('pinyin')}
            className={`flex min-h-[48px] items-center gap-2.5 rounded-xl border px-4 py-2.5 text-left text-xs font-bold transition-colors cursor-pointer sm:text-sm ${
              activeTab === 'pinyin'
                ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]'
            }`}
          >
            <Volume2 className="h-4 w-4 shrink-0 text-[#D4AF37]" />
            <span>Tab 1 · Bảng Pinyin Tương Tác (Miễn phí)</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'tone-game'}
            onClick={() => setActiveTab('tone-game')}
            className={`flex min-h-[48px] items-center gap-2.5 rounded-xl border px-4 py-2.5 text-left text-xs font-bold transition-colors cursor-pointer sm:text-sm ${
              activeTab === 'tone-game'
                ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]'
            }`}
          >
            <Gamepad2 className="h-4 w-4 shrink-0 text-[#D4AF37]" />
            <span>Tab 2 · Bắt Nhịp 4 Thanh Điệu (Miễn phí)</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'roadmap-7d'}
            onClick={() => setActiveTab('roadmap-7d')}
            className={`flex min-h-[48px] items-center gap-2.5 rounded-xl border px-4 py-2.5 text-left text-xs font-bold transition-colors cursor-pointer sm:text-sm ${
              activeTab === 'roadmap-7d'
                ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[#D4AF37]'
            }`}
          >
            <Compass className="h-4 w-4 shrink-0 text-[#D4AF37]" />
            <span>Tab 3 · Lộ Trình 7 Ngày ({completedDays.length}/7)</span>
          </button>
        </div>
      </header>

      {/* ===================================================================== */}
      {/* TAB 1: INTERACTIVE PINYIN CHART (21 INITIALS, 36 FINALS, 5 TONES)     */}
      {/* ===================================================================== */}
      {activeTab === 'pinyin' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left 7 cols: 3 Pinyin Zones */}
          <div className="space-y-6 lg:col-span-7">
            {/* Zone 1: 21 Initials */}
            <section className="space-y-4 rounded-2xl border border-[#D4AF37]/60 bg-[var(--bg-surface)] p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                    1. Bảng 21 Thanh mẫu (Phụ âm đầu)
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Chạm vào chữ cái để nghe phát âm Bắc Kinh &amp; xem mẹo bật hơi / uốn lưỡi.
                  </p>
                </div>
                <span className="font-mono-tabular text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
                  21 âm đầu
                </span>
              </div>

              <div className="space-y-4">
                {initialGroups.map(([groupLabel, items]) => (
                  <div key={groupLabel} className="space-y-2">
                    <p className="text-xs font-bold text-[var(--text-muted)]">{groupLabel}</p>
                    <div className="grid grid-cols-4 gap-2 sm:grid-cols-4">
                      {items.map((item) => {
                        const active = selectedSound.id === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleSelectPinyinSound(item)}
                            className={`flex min-h-[58px] flex-col items-center justify-center rounded-xl border px-2 py-2 transition-colors cursor-pointer ${
                              active
                                ? 'border-[#D4AF37] bg-[#0F294A] text-white shadow-xs'
                                : 'border-[var(--border-hairline)] bg-[#FAF8F5] text-[#0F294A] hover:border-[#D4AF37] dark:bg-[#171A21] dark:text-[#FAF8F5]'
                            }`}
                          >
                            <span className="font-mono text-lg font-bold leading-none">
                              {item.symbol}
                            </span>
                            <span
                              className={`mt-1 text-[10px] font-semibold ${
                                active ? 'text-[#D4AF37]' : 'text-[var(--text-muted)]'
                              }`}
                            >
                              {item.isAspirated
                                ? 'Bật hơi'
                                : item.isRetroflex
                                ? 'Uốn lưỡi'
                                : item.samplePinyin}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Zone 2: 36 Finals */}
            <section className="space-y-4 rounded-2xl border border-[#D4AF37]/60 bg-[var(--bg-surface)] p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                    2. Bảng 36 Vận mẫu (Nguyên âm &amp; Vần)
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Gồm 7 vận mẫu đơn, 13 vận mẫu kép và 16 vận mẫu mũi (-n / -ng).
                  </p>
                </div>
                <span className="font-mono-tabular text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
                  36 vần chuẩn
                </span>
              </div>

              <div className="space-y-4">
                {finalGroups.map(([groupLabel, items]) => (
                  <div key={groupLabel} className="space-y-2">
                    <p className="text-xs font-bold text-[var(--text-muted)]">{groupLabel}</p>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
                      {items.map((item) => {
                        const active = selectedSound.id === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleSelectPinyinSound(item)}
                            className={`flex min-h-[54px] flex-col items-center justify-center rounded-xl border px-2 py-1.5 transition-colors cursor-pointer ${
                              active
                                ? 'border-[#D4AF37] bg-[#0F294A] text-white shadow-xs'
                                : 'border-[var(--border-hairline)] bg-[#FAF8F5] text-[#0F294A] hover:border-[#D4AF37] dark:bg-[#171A21] dark:text-[#FAF8F5]'
                            }`}
                          >
                            <span className="font-mono text-sm font-bold leading-tight sm:text-base">
                              {item.symbol}
                            </span>
                            <span
                              className={`mt-0.5 text-[10px] font-medium ${
                                active ? 'text-[#D4AF37]' : 'text-[var(--text-muted)]'
                              }`}
                            >
                              {item.samplePinyin}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Zone 3: 4 Tones + Neutral Tone */}
            <section className="space-y-4 rounded-2xl border border-[#D4AF37]/60 bg-[var(--bg-surface)] p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                    3. 4 Thanh điệu chuẩn &amp; Thanh nhẹ
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Bấm nghe phân biệt cao độ 4 thanh trên cùng một âm tiết “ma”.
                  </p>
                </div>
                <span className="font-mono-tabular text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
                  5 mức cao độ
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {BEGINNER_TONES_5.map((tone) => {
                  const active = selectedSound.id === tone.id;
                  return (
                    <button
                      key={tone.id}
                      type="button"
                      onClick={() => handleSelectPinyinSound(tone)}
                      className={`flex flex-col items-start justify-between gap-1.5 rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                          : 'border-[var(--border-hairline)] bg-[#FAF8F5] text-[#0F294A] hover:border-[#D4AF37] dark:bg-[#171A21] dark:text-[#FAF8F5]'
                      }`}
                    >
                      <span className="text-xs font-bold">{tone.symbol}</span>
                      <div className="flex items-baseline gap-2">
                        <span
                          className={`font-bold ${
                            beginnerMode ? 'text-xl' : 'text-base'
                          } ${active ? 'text-[#D4AF37]' : 'text-[#B45309] dark:text-[#D4AF37]'}`}
                        >
                          {tone.samplePinyin}
                        </span>
                        <span
                          className={`font-hanzi font-bold ${
                            beginnerMode ? 'text-sm opacity-85' : 'text-lg'
                          }`}
                        >
                          {tone.sampleHanzi}
                        </span>
                      </div>
                      <span
                        className={`text-[11px] leading-snug ${
                          active ? 'text-[#FAF8F5]/85' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {tone.sampleMeaning}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Right 5 cols: Sticky Mouth Guide Card */}
          <aside className="lg:col-span-5">
            <div className="space-y-4 rounded-2xl border-2 border-[#D4AF37] bg-[var(--bg-surface)] p-5 shadow-xs lg:sticky lg:top-20">
              <div className="flex items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
                    Mẹo Phát Âm Cho Người Việt
                  </p>
                  <div className="mt-1 flex flex-wrap items-baseline gap-3">
                    {beginnerMode ? (
                      <>
                        <span className="font-mono text-3xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                          {selectedSound.symbol}
                        </span>
                        <span className="text-xl font-bold text-[#B45309] dark:text-[#D4AF37]">
                          {selectedSound.samplePinyin}
                        </span>
                        <span className="font-hanzi text-base font-bold text-[var(--text-muted)]">
                          ({selectedSound.sampleHanzi})
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="font-mono text-3xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                          {selectedSound.symbol}
                        </span>
                        <span className="font-hanzi text-2xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                          {selectedSound.sampleHanzi}
                        </span>
                        <span className="text-base font-bold text-[#B45309] dark:text-[#D4AF37]">
                          ({selectedSound.samplePinyin})
                        </span>
                      </>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    Âm mẫu: {selectedSound.sampleMeaning}
                  </p>
                </div>
              </div>

              {/* Audio Playback Buttons: 1.0x & 0.75x */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    speak(selectedSound.sampleHanzi, {
                      tag: `coach-${selectedSound.id}-1x`,
                      rate: 1.0,
                    })
                  }
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 py-2 text-xs font-bold text-white hover:bg-[#0A1D36] cursor-pointer whitespace-nowrap"
                >
                  <SpeakerWaveIcon
                    active={ttsPlaying && activeTag === `coach-${selectedSound.id}-1x`}
                    loading={ttsLoading && activeTag === `coach-${selectedSound.id}-1x`}
                    className="h-4 w-4 text-[#D4AF37]"
                  />
                  <span>Nghe chuẩn 1.0x</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    speak(selectedSound.sampleHanzi, {
                      tag: `coach-${selectedSound.id}-075`,
                      rate: 0.75,
                    })
                  }
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/70 bg-[#FAF8F5] px-4 py-2 text-xs font-bold text-[#0F294A] hover:border-[#D4AF37] dark:bg-[#171A21] dark:text-[#FAF8F5] cursor-pointer whitespace-nowrap"
                >
                  <SpeakerWaveIcon
                    active={ttsPlaying && activeTag === `coach-${selectedSound.id}-075`}
                    loading={ttsLoading && activeTag === `coach-${selectedSound.id}-075`}
                    className="h-4 w-4 text-[#D4AF37]"
                  />
                  <span>Nghe chậm 0.75x</span>
                </button>
              </div>

              {/* 2-Color SVG Mouth Diagram */}
              <PinyinMouthSvg
                type={selectedSound.mouthDiagram}
                symbol={selectedSound.symbol}
              />

              {/* Practical Vietnamese Tip */}
              <div className="space-y-2 rounded-xl border border-[#D4AF37]/45 bg-[#FAF8F5] p-4 dark:bg-[#171A21]">
                <p className="text-xs font-bold text-[#0F294A] dark:text-[#D4AF37]">
                  Cách đặt lưỡi &amp; hơi thở:
                </p>
                <p className="text-sm leading-relaxed text-[var(--text-ink)]">
                  {selectedSound.vietnameseTip}
                </p>
                {selectedSound.contrastPair && (
                  <p className="border-t border-[var(--border-hairline)] pt-2 text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
                    {selectedSound.contrastPair}
                  </p>
                )}
              </div>

              {/* AI Mic Test Button */}
              <button
                type="button"
                onClick={() =>
                  setPhoneticTarget({
                    hanzi: selectedSound.sampleHanzi,
                    pinyin: selectedSound.samplePinyin,
                    meaning: `Kiểm tra âm "${selectedSound.symbol}" — ${selectedSound.sampleMeaning}`,
                  })
                }
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#0D9488]/65 bg-[#F0FDFA] px-4 py-2.5 text-sm font-bold text-[#0F766E] transition-colors hover:bg-[#CCFBF1] dark:bg-[#0D9488]/20 dark:text-[#5EEAD4] cursor-pointer"
              >
                <Mic className="h-4 w-4" />
                <span>Thử đọc âm này (AI chấm khẩu hình)</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: TONE CATCHING GAME (4 TONES EAR TRAINING)                      */}
      {/* ===================================================================== */}
      {activeTab === 'tone-game' && (
        <section className="mx-auto max-w-4xl space-y-6 rounded-2xl border border-[#D4AF37]/65 bg-[var(--bg-surface)] p-5 shadow-2xs sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
                Luyện tai nghe nhập môn · 100% Miễn phí
              </p>
              <h2 className="font-display mt-0.5 text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-2xl">
                Trò Chơi Bắt Nhịp 4 Thanh Điệu
              </h2>
            </div>

            <div className="flex items-center gap-4 text-xs font-semibold">
              <span className="font-mono-tabular text-[#0F294A] dark:text-[#FAF8F5]">
                Đúng: <strong>{gameCorrectTotal}</strong>/{gameTotalPlayed}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular text-[#B45309] dark:text-[#D4AF37]">
                Chuỗi liên tiếp: <strong>{gameStreak}</strong>
              </span>
            </div>
          </div>

          {/* Audio Player Stage */}
          <div className="flex flex-col items-center gap-4 rounded-2xl border border-[#D4AF37]/50 bg-[#FAF8F5] p-6 text-center dark:bg-[#171A21]">
            <p className="text-sm font-medium text-[var(--text-muted)]">
              Bấm nút nghe âm tiết mẫu bên dưới, sau đó chọn đúng đường đi thanh điệu bạn vừa nghe:
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() =>
                  speak(currentTonePrompt.hanzi, {
                    tag: `tone-game-${currentTonePrompt.id}-1x`,
                    rate: 1.0,
                  })
                }
                className="inline-flex min-h-[50px] items-center gap-2.5 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-6 py-3 text-sm font-bold text-white hover:bg-[#0A1D36] cursor-pointer"
              >
                <SpeakerWaveIcon
                  active={ttsPlaying && activeTag === `tone-game-${currentTonePrompt.id}-1x`}
                  loading={ttsLoading && activeTag === `tone-game-${currentTonePrompt.id}-1x`}
                  className="h-5 w-5 text-[#D4AF37]"
                />
                <span>Phát âm tiết mẫu (1.0x)</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  speak(currentTonePrompt.hanzi, {
                    tag: `tone-game-${currentTonePrompt.id}-075`,
                    rate: 0.75,
                  })
                }
                className="inline-flex min-h-[50px] items-center gap-2 rounded-xl border border-[#D4AF37]/70 bg-[var(--bg-surface)] px-5 py-3 text-sm font-bold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer"
              >
                <SpeakerWaveIcon
                  active={ttsPlaying && activeTag === `tone-game-${currentTonePrompt.id}-075`}
                  loading={ttsLoading && activeTag === `tone-game-${currentTonePrompt.id}-075`}
                  className="h-4 w-4 text-[#D4AF37]"
                />
                <span>Nghe chậm (0.75x)</span>
              </button>
            </div>

            <p className="text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
              Nhóm âm hiện tại: <span className="font-mono">{currentTonePrompt.syllableBase}</span>
              {gamePickedTone !== null && (
                <>
                  {' · '}Đáp án: <strong>{currentTonePrompt.pinyin}</strong> ({currentTonePrompt.hanzi} — {currentTonePrompt.meaning})
                </>
              )}
            </p>
          </div>

          {/* 4 Big Tone Contour Buttons */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {TONE_GAME_OPTIONS.map((opt) => {
              const selected = gamePickedTone === opt.toneNumber;
              const isAnswer = opt.toneNumber === currentTonePrompt.toneNumber;
              const revealed = gamePickedTone !== null;

              let btnClass =
                'border-[#D4AF37]/50 bg-[#FAF8F5] text-[#0F294A] hover:border-[#D4AF37] hover:bg-white dark:bg-[#171A21] dark:text-[#FAF8F5]';
              if (revealed && isAnswer) {
                btnClass =
                  'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]';
              } else if (revealed && selected && !isAnswer) {
                btnClass =
                  'border-[#B45309] bg-[#FFFBEB] text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]';
              }

              return (
                <button
                  key={opt.toneNumber}
                  type="button"
                  disabled={revealed}
                  onClick={() => handlePickGameTone(opt.toneNumber)}
                  className={`flex min-h-[104px] items-center justify-between gap-4 rounded-2xl border-2 p-4 text-left transition-colors cursor-pointer disabled:cursor-default ${btnClass}`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-base font-bold sm:text-lg">
                        {opt.label} ({opt.mark})
                      </span>
                    </div>
                    <p className="text-xs font-semibold opacity-90 sm:text-sm">
                      {opt.contourDesc}
                    </p>
                    <p className="text-[11px] opacity-75">{opt.mnemonic}</p>
                  </div>

                  <div className="shrink-0">
                    <ToneContourSvg tone={opt.toneNumber} />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Instant Feedback & Next */}
          {gamePickedTone !== null && (
            <div
              className={`flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
                gamePickedTone === currentTonePrompt.toneNumber
                  ? 'border-[#0F766E] bg-[#F0FDFA] dark:bg-[#0F766E]/20'
                  : 'border-[#B45309] bg-[#FFFBEB] dark:bg-[#2A2212]'
              }`}
            >
              <div className="space-y-1">
                <p
                  className={`text-sm font-bold ${
                    gamePickedTone === currentTonePrompt.toneNumber
                      ? 'text-[#0F766E] dark:text-[#5EEAD4]'
                      : 'text-[#92400E] dark:text-[#FCD34D]'
                  }`}
                >
                  {gamePickedTone === currentTonePrompt.toneNumber
                    ? `Chính xác! Bạn bắt nhịp rất chuẩn: "${currentTonePrompt.pinyin}" (${currentTonePrompt.hanzi})`
                    : `Gần đúng rồi! Đây là Thanh ${currentTonePrompt.toneNumber} (${currentTonePrompt.pinyin} — ${currentTonePrompt.hanzi}).`}
                </p>
                <p className="text-xs leading-relaxed text-[var(--text-ink)]">
                  {currentTonePrompt.hintTip}
                </p>
              </div>

              <button
                type="button"
                onClick={handleNextGamePrompt}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2 text-xs font-bold text-white hover:bg-[#0A1D36] cursor-pointer whitespace-nowrap"
              >
                <span>Âm tiếp theo</span>
                <ArrowRight className="h-4 w-4 text-[#D4AF37]" />
              </button>
            </div>
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: 7-DAY STEP-BY-STEP BEGINNER ROADMAP                           */}
      {/* ===================================================================== */}
      {activeTab === 'roadmap-7d' && (
        <div className="space-y-6">
          {/* 7-Stage Compact Map */}
          <section className="rounded-2xl border border-[#D4AF37]/60 bg-[var(--bg-surface)] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-xl">
                  Bản Đồ Lộ Trình 7 Ngày Nhập Môn (Mỗi ngày 5–10 phút)
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Ngày 1 &amp; Ngày 2 mở miễn phí không cần đăng nhập · Ngày 3–7 mở khóa cho học viên VIP &amp; Admin.
                </p>
              </div>

              <span className="font-mono-tabular text-xs font-bold text-[#0F766E] dark:text-[#5EEAD4]">
                Đã đạt {completedDays.length}/7 huy hiệu
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-7">
              {BEGINNER_7_DAYS.map((dayItem) => {
                const isSelected = dayItem.day === activeDayNum;
                const locked = !dayItem.isFreePublic && !isVipUnlocked && !isAdmin;
                const earned = completedDays.includes(dayItem.day);

                return (
                  <button
                    key={dayItem.day}
                    type="button"
                    onClick={() => {
                      setActiveDayNum(dayItem.day);
                      setActiveMiniStep(1);
                    }}
                    className={`flex flex-col justify-between gap-2 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#D4AF37] bg-[#0F294A] text-white shadow-xs'
                        : 'border-[var(--border-hairline)] bg-[#FAF8F5] text-[#0F294A] hover:border-[#D4AF37] dark:bg-[#171A21] dark:text-[#FAF8F5]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-xs font-bold">
                      <span className={isSelected ? 'text-[#D4AF37]' : 'text-[#B45309] dark:text-[#D4AF37]'}>
                        Ngày {dayItem.day}
                      </span>
                      {earned ? (
                        <Award className="h-4 w-4 text-[#D4AF37]" />
                      ) : locked ? (
                        <Lock className="h-3.5 w-3.5 opacity-75" />
                      ) : (
                        <Unlock className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#5EEAD4]" />
                      )}
                    </div>

                    <p className="line-clamp-2 text-xs font-bold leading-snug">
                      {dayItem.title}
                    </p>

                    <span
                      className={`text-[10px] font-medium ${
                        isSelected ? 'text-[#FAF8F5]/80' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {dayItem.isFreePublic
                        ? `Miễn phí · ${dayItem.estimatedMinutes}p`
                        : locked
                        ? 'VIP · Mở khóa'
                        : `Đã mở · ${dayItem.estimatedMinutes}p`}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Active Day Content or VIP Gate */}
          {isDayLocked ? (
            <section className="rounded-2xl border-2 border-[#D4AF37] bg-[var(--bg-surface)] p-6 shadow-xs sm:p-8">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-2">
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B45309] dark:text-[#D4AF37]">
                    <Lock className="h-4 w-4" />
                    <span>Chặng VIP · Ngày {activeDayPlan.day} / 7</span>
                  </p>
                  <h3 className="font-display text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-2xl">
                    Ngày {activeDayPlan.day}: {activeDayPlan.title}
                  </h3>
                  <p className="max-w-2xl text-sm leading-relaxed text-[var(--text-muted)]">
                    {activeDayPlan.subtitle} Ngày 1 &amp; Ngày 2 đã mở miễn phí để bạn trải nghiệm
                    trọn vẹn phương pháp; sở hữu gói{' '}
                    <strong>{product.title}</strong> ({formatVndCurrency(product.price_vnd)}) để mở
                    khóa toàn bộ Ngày 3–7 cùng Cẩm nang 300 từ &amp; Phòng Luyện Tập 75 câu.
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (!user) {
                        setSignInOpen(true);
                      } else {
                        setCheckoutOpen(true);
                      }
                    }}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#0A1D36] cursor-pointer whitespace-nowrap"
                  >
                    <Sparkles className="h-4 w-4 text-[#D4AF37]" />
                    <span>Mở khóa Trọn Bộ VIP</span>
                  </button>

                  {!user && (
                    <button
                      type="button"
                      onClick={() => setSignInOpen(true)}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4AF37] bg-[var(--bg-canvas)] px-4 py-2.5 text-xs font-bold text-[#0F294A] dark:text-[#FAF8F5] cursor-pointer whitespace-nowrap"
                    >
                      <span>Đã mua? Đăng nhập ngay</span>
                    </button>
                  )}
                </div>
              </div>
            </section>
          ) : (
            <section className="space-y-6 rounded-2xl border border-[#D4AF37]/65 bg-[var(--bg-surface)] p-5 shadow-2xs sm:p-7">
              {/* Day Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
                <div>
                  <p className="text-xs font-bold text-[#B45309] dark:text-[#D4AF37]">
                    Ngày {activeDayPlan.day} / 7 · {activeDayPlan.estimatedMinutes} phút thực hành
                  </p>
                  <h3 className="font-display mt-0.5 text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-2xl">
                    {activeDayPlan.title}
                  </h3>
                  <p className="mt-1 text-sm text-[var(--text-muted)]">
                    {activeDayPlan.subtitle}
                  </p>
                </div>

                {completedDays.includes(activeDayPlan.day) && (
                  <div className="inline-flex items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-3.5 py-2 text-xs font-bold text-[#D4AF37]">
                    <Award className="h-4 w-4" />
                    <span>{activeDayPlan.badgeTitle}</span>
                  </div>
                )}
              </div>

              {/* 4 Mini-Steps Bar */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(
                  [
                    { step: 1, label: 'Bước 1 · Nghe & Nhại', icon: Volume2 },
                    { step: 2, label: 'Bước 2 · Tập tô nét', icon: PenTool },
                    { step: 3, label: 'Bước 3 · Ghép 2 câu', icon: Sparkles },
                    { step: 4, label: 'Bước 4 · Nói nhận huy hiệu', icon: Mic },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = activeMiniStep === item.step;
                  return (
                    <button
                      key={item.step}
                      type="button"
                      onClick={() => setActiveMiniStep(item.step)}
                      className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition-colors cursor-pointer ${
                        active
                          ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                          : 'border-[var(--border-hairline)] bg-[#FAF8F5] text-[#0F294A] hover:border-[#D4AF37] dark:bg-[#171A21] dark:text-[#FAF8F5]'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0 text-[#D4AF37]" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Mini Step 1: Listen & Repeat */}
              {activeMiniStep === 1 && (
                <div className="space-y-4">
                  <p className="text-sm font-medium text-[var(--text-ink)]">
                    Bấm loa nghe từng từ cốt lõi (chậm 0.75x hoặc chuẩn 1.0x) và đọc nhại to thành tiếng 3 lần:
                  </p>
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    {activeDayPlan.vocabSteps.map((v, idx) => {
                      const tag1 = `d${activeDayPlan.day}-v${idx}-1x`;
                      const tag075 = `d${activeDayPlan.day}-v${idx}-075`;
                      return (
                        <article
                          key={`${activeDayPlan.day}-${v.hanzi}`}
                          className="flex flex-col justify-between gap-3 rounded-xl border border-[#D4AF37]/45 bg-[#FAF8F5] p-4 dark:bg-[#171A21]"
                        >
                          <div className="space-y-1">
                            {beginnerMode ? (
                              <>
                                <p className="text-2xl font-bold text-[#B45309] dark:text-[#D4AF37]">
                                  {v.pinyin}
                                </p>
                                <p className="font-hanzi text-base font-semibold text-[#0F294A]/80 dark:text-[#FAF8F5]/80">
                                  Chữ Hán: {v.hanzi}
                                </p>
                              </>
                            ) : (
                              <>
                                <p className="font-hanzi text-2xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                                  {v.hanzi}
                                </p>
                                <p className="text-sm font-bold text-[#B45309] dark:text-[#D4AF37]">
                                  {v.pinyin}
                                </p>
                              </>
                            )}
                            <p className="text-sm font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                              {v.meaning}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => speak(v.audioText, { tag: tag1, rate: 1.0 })}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-[#0F294A] px-3 py-1 text-xs font-bold text-white cursor-pointer"
                            >
                              <SpeakerWaveIcon
                                active={ttsPlaying && activeTag === tag1}
                                loading={ttsLoading && activeTag === tag1}
                                className="h-3.5 w-3.5 text-[#D4AF37]"
                              />
                              <span>1.0x</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => speak(v.audioText, { tag: tag075, rate: 0.75 })}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4AF37]/70 bg-[var(--bg-surface)] px-3 py-1 text-xs font-bold text-[#0F294A] dark:text-[#FAF8F5] cursor-pointer"
                            >
                              <SpeakerWaveIcon
                                active={ttsPlaying && activeTag === tag075}
                                loading={ttsLoading && activeTag === tag075}
                                className="h-3.5 w-3.5 text-[#D4AF37]"
                              />
                              <span>0.75x</span>
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setActiveMiniStep(2)}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2 text-xs font-bold text-white hover:bg-[#0A1D36] cursor-pointer"
                    >
                      <span>Sang Bước 2: Tập tô nét chữ Hán</span>
                      <ArrowRight className="h-4 w-4 text-[#D4AF37]" />
                    </button>
                  </div>
                </div>
              )}

              {/* Mini Step 2: Trace Basic Hanzi Strokes */}
              {activeMiniStep === 2 && (
                <div className="space-y-4">
                  <p className="text-sm font-medium text-[var(--text-ink)]">
                    Đồ theo các nét mờ trên khung ô vuông để nhớ mặt chữ mà không cần học vẹt:
                  </p>

                  <div className="space-y-4">
                    {activeDayPlan.traceItems.map((traceItem) => (
                      <HanziStrokePad
                        key={`${activeDayPlan.day}-${traceItem.char}`}
                        item={traceItem}
                        beginnerMode={beginnerMode}
                        onCompleted={() =>
                          setTraceDoneByDay((prev) => ({ ...prev, [activeDayPlan.day]: true }))
                        }
                      />
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveMiniStep(1)}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-semibold text-[var(--text-ink)] cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>Quay lại Bước 1</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveMiniStep(3)}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2 text-xs font-bold text-white hover:bg-[#0A1D36] cursor-pointer"
                    >
                      <span>
                        {traceDoneByDay[activeDayPlan.day]
                          ? 'Đã xong nét · Sang Bước 3: Ghép câu'
                          : 'Sang Bước 3: Ghép 2 câu ngắn'}
                      </span>
                      <ArrowRight className="h-4 w-4 text-[#D4AF37]" />
                    </button>
                  </div>
                </div>
              )}

              {/* Mini Step 3: Assemble 2 Short Sentences */}
              {activeMiniStep === 3 && (
                <div className="space-y-5">
                  <p className="text-sm font-medium text-[var(--text-ink)]">
                    Chạm vào từng mảnh thẻ theo đúng thứ tự tiếng Trung để ghép 2 câu ngắn bên dưới:
                  </p>

                  {activeDayPlan.assembleQuestions.map((aq, aqIdx) => {
                    const pickedIndices = assemblePicks[aq.id] ?? [];
                    const assembledHanzi = pickedIndices
                      .map((idx) => aq.tiles[idx]?.hanzi ?? '')
                      .join('');
                    const checked = Boolean(assembleChecked[aq.id]);
                    const isRight = checked && assembledHanzi === aq.correctHanzi;

                    return (
                      <article
                        key={aq.id}
                        className="space-y-3 rounded-xl border border-[#D4AF37]/45 bg-[#FAF8F5] p-4 dark:bg-[#171A21]"
                      >
                        <p className="text-sm font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                          Câu {aqIdx + 1}/2: {aq.promptVi}
                        </p>

                        {/* Tray */}
                        <div className="min-h-[54px] rounded-xl border border-dashed border-[#D4AF37]/70 bg-[var(--bg-surface)] p-3">
                          {pickedIndices.length === 0 ? (
                            <p className="text-xs italic text-[var(--text-muted)]">
                              Chạm các thẻ bên dưới để ghép câu...
                            </p>
                          ) : (
                            <div className="flex flex-wrap items-center gap-2">
                              {pickedIndices.map((tileIdx, pos) => {
                                const t = aq.tiles[tileIdx];
                                if (!t) return null;
                                return (
                                  <button
                                    key={`${aq.id}-p-${pos}`}
                                    type="button"
                                    disabled={checked}
                                    onClick={() =>
                                      setAssemblePicks((prev) => ({
                                        ...prev,
                                        [aq.id]: (prev[aq.id] ?? []).filter((_, p) => p !== pos),
                                      }))
                                    }
                                    className="inline-flex flex-col items-center rounded-xl border border-[#D4AF37] bg-[#0F294A] px-3.5 py-1.5 text-white cursor-pointer disabled:cursor-default"
                                  >
                                    {beginnerMode ? (
                                      <>
                                        <span className="text-sm font-bold text-[#D4AF37]">
                                          {t.pinyin}
                                        </span>
                                        <span className="font-hanzi text-xs text-white/85">
                                          {t.hanzi}
                                        </span>
                                      </>
                                    ) : (
                                      <>
                                        <span className="font-hanzi text-base font-bold">
                                          {t.hanzi}
                                        </span>
                                        <span className="text-[11px] text-[#D4AF37]">{t.pinyin}</span>
                                      </>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {/* Available tiles */}
                        <div className="flex flex-wrap items-center gap-2">
                          {aq.tiles.map((t, tileIdx) => {
                            const used = pickedIndices.includes(tileIdx);
                            return (
                              <button
                                key={`${aq.id}-b-${tileIdx}`}
                                type="button"
                                disabled={used || checked}
                                onClick={() => handleToggleAssembleTile(aq.id, tileIdx)}
                                className={`inline-flex flex-col items-center rounded-xl border px-3.5 py-1.5 transition-colors ${
                                  used
                                    ? 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] opacity-35 cursor-default'
                                    : 'border-[#D4AF37]/65 bg-[var(--bg-surface)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer'
                                }`}
                              >
                                {beginnerMode ? (
                                  <>
                                    <span className="text-sm font-bold text-[#B45309] dark:text-[#D4AF37]">
                                      {t.pinyin}
                                    </span>
                                    <span className="font-hanzi text-xs text-[var(--text-muted)]">
                                      {t.hanzi}
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <span className="font-hanzi text-base font-bold">{t.hanzi}</span>
                                    <span className="text-[11px] text-[var(--text-muted)]">
                                      {t.pinyin}
                                    </span>
                                  </>
                                )}
                              </button>
                            );
                          })}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {!checked ? (
                            <button
                              type="button"
                              disabled={pickedIndices.length !== aq.tiles.length}
                              onClick={() =>
                                setAssembleChecked((prev) => ({ ...prev, [aq.id]: true }))
                              }
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-[#0F294A] px-4 py-1.5 text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5 text-[#D4AF37]" />
                              <span>Kiểm tra câu</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setAssembleChecked((prev) => ({ ...prev, [aq.id]: false }));
                                setAssemblePicks((prev) => ({ ...prev, [aq.id]: [] }));
                              }}
                              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-semibold text-[var(--text-ink)] cursor-pointer"
                            >
                              <RotateCcw className="h-3 w-3" />
                              <span>Ghép lại</span>
                            </button>
                          )}
                        </div>

                        {checked && (
                          <div
                            className={`rounded-xl border p-3 text-xs leading-relaxed ${
                              isRight
                                ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]'
                                : 'border-[#B45309] bg-[#FFFBEB] text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]'
                            }`}
                          >
                            <p className="font-bold">
                              {isRight
                                ? `Chính xác! ${aq.correctPinyin} (${aq.correctHanzi})`
                                : `Đáp án chuẩn: ${aq.correctPinyin} (${aq.correctHanzi})`}
                            </p>
                            <p className="mt-0.5 text-[var(--text-ink)]">{aq.explanation}</p>
                          </div>
                        )}
                      </article>
                    );
                  })}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveMiniStep(2)}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-semibold text-[var(--text-ink)] cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>Quay lại Bước 2</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveMiniStep(4)}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-5 py-2 text-xs font-bold text-white hover:bg-[#0A1D36] cursor-pointer"
                    >
                      <span>Sang Bước 4: Nói hoàn chỉnh &amp; Nhận huy hiệu</span>
                      <ArrowRight className="h-4 w-4 text-[#D4AF37]" />
                    </button>
                  </div>
                </div>
              )}

              {/* Mini Step 4: Speak 1 Complete Sentence & Earn Badge */}
              {activeMiniStep === 4 && (
                <div className="space-y-4">
                  <div className="space-y-4 rounded-2xl border-2 border-[#D4AF37]/75 bg-[#FAF8F5] p-5 dark:bg-[#171A21]">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
                      Thử thách cuối Ngày {activeDayPlan.day} · Nói trọn 1 câu giao tiếp
                    </p>

                    <div className="space-y-1">
                      {beginnerMode ? (
                        <>
                          <p className="text-2xl font-bold text-[#B45309] dark:text-[#D4AF37] sm:text-3xl">
                            {activeDayPlan.speakChallenge.pinyin}
                          </p>
                          <p className="font-hanzi text-base font-semibold text-[#0F294A] dark:text-[#FAF8F5]">
                            {activeDayPlan.speakChallenge.hanzi}
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="font-hanzi text-2xl font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-3xl">
                            {activeDayPlan.speakChallenge.hanzi}
                          </p>
                          <p className="text-base font-bold text-[#B45309] dark:text-[#D4AF37]">
                            {activeDayPlan.speakChallenge.pinyin}
                          </p>
                        </>
                      )}
                      <p className="text-sm font-medium text-[#0F766E] dark:text-[#5EEAD4]">
                        Nghĩa: {activeDayPlan.speakChallenge.meaning}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          speak(activeDayPlan.speakChallenge.hanzi, {
                            tag: `d${activeDayPlan.day}-final-1x`,
                            rate: 1.0,
                          })
                        }
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#D4AF37] bg-[#0F294A] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                      >
                        <SpeakerWaveIcon
                          active={ttsPlaying && activeTag === `d${activeDayPlan.day}-final-1x`}
                          loading={ttsLoading && activeTag === `d${activeDayPlan.day}-final-1x`}
                          className="h-4 w-4 text-[#D4AF37]"
                        />
                        <span>Nghe mẫu 1.0x</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSpeakPracticedByDay((prev) => ({
                            ...prev,
                            [activeDayPlan.day]: true,
                          }));
                          setPhoneticTarget({
                            hanzi: activeDayPlan.speakChallenge.hanzi,
                            pinyin: activeDayPlan.speakChallenge.pinyin,
                            meaning: activeDayPlan.speakChallenge.meaning,
                          });
                        }}
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#0D9488]/65 bg-[#F0FDFA] px-4 py-2 text-xs font-bold text-[#0F766E] hover:bg-[#CCFBF1] dark:bg-[#0D9488]/20 dark:text-[#5EEAD4] cursor-pointer"
                      >
                        <Mic className="h-4 w-4" />
                        <span>Bấm Micro nói câu này (AI chấm)</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setActiveMiniStep(3)}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-semibold text-[var(--text-ink)] cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>Quay lại Bước 3</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => markDayBadgeEarned(activeDayPlan.day)}
                      className={`inline-flex min-h-[46px] items-center gap-2 rounded-xl border px-5 py-2.5 text-xs font-bold transition-colors cursor-pointer sm:text-sm ${
                        completedDays.includes(activeDayPlan.day)
                          ? 'border-[#0F766E] bg-[#0F766E] text-white'
                          : 'border-[#D4AF37] bg-[#D4AF37] text-[#0F294A] hover:bg-[#E5C158]'
                      }`}
                    >
                      <Award className="h-4 w-4" />
                      <span>
                        {completedDays.includes(activeDayPlan.day)
                          ? `Đã nhận ${activeDayPlan.badgeTitle}`
                          : speakPracticedByDay[activeDayPlan.day]
                          ? `Nhận ${activeDayPlan.badgeTitle}`
                          : `Hoàn thành Ngày ${activeDayPlan.day} & Nhận huy hiệu`}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      )}

      <BeijingPhoneticModal
        target={phoneticTarget}
        onClose={() => setPhoneticTarget(null)}
      />

      <QuickSignInModal
        open={signInOpen}
        onClose={() => setSignInOpen(false)}
        title="Đăng nhập để mở khóa Ngày 3–7 & Trọn Bộ HSK 1 (3.0)"
        subtitle="Đồng bộ quyền VIP trên tối đa 5 thiết bị"
        description="Đăng nhập bằng Gmail hoặc tài khoản học viên để thanh toán nhận mã kích hoạt hoặc khôi phục quyền VIP đã mua."
      />

      <VietQrCheckoutModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        product={product}
        onPaidSuccess={() => {
          setIsVipUnlocked(true);
          void checkVipAccess();
        }}
      />
    </main>
  );
}
