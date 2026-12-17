'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Gamepad2,
  Lock,
  MessageSquareText,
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
  BEGINNER_EXERCISES_29,
  BEGINNER_FINALS_36,
  BEGINNER_INITIALS_21,
  BEGINNER_SANDHI_CORE_3,
  BEGINNER_SEMI_VOWELS_2,
  BEGINNER_TONE_CHART_5,
  DAILY_40_SENTENCES,
  DAILY_40_SENTENCE_GROUPS,
  TONE_GAME_ITEMS,
  TONE_GAME_OPTIONS,
  type DailySentenceGroupId,
  type ExerciseCategoryType,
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

type BeginnerTab = 'pinyin' | 'exercises' | 'sentences-40' | 'roadmap-7d';
type ExerciseFilter = 'ALL' | 'WRONG' | ExerciseCategoryType;
type SentenceGroupFilter = 'ALL' | DailySentenceGroupId;
type MiniStep = 1 | 2 | 3 | 4;

function TonePitchCurveSvg({ tone }: { tone: 1 | 2 | 3 | 4 | 5 }) {
  // 5-level pitch scale: y=10 (5), y=20 (4), y=30 (3), y=40 (2), y=50 (1)
  let path = 'M 14 12 L 96 12'; // 55
  if (tone === 2) path = 'M 14 32 L 96 12'; // 35
  if (tone === 3) path = 'M 14 40 L 46 50 L 96 20'; // 214
  if (tone === 4) path = 'M 14 10 L 96 50'; // 51
  if (tone === 5) path = 'M 48 32 A 3 3 0 1 1 48.1 32'; // neutral dot

  return (
    <svg viewBox="0 0 110 60" className="h-12 w-24 shrink-0" aria-hidden="true">
      {[12, 22, 32, 42, 50].map((y, idx) => (
        <line
          key={y}
          x1="12"
          y1={y}
          x2="98"
          y2={y}
          stroke="#D4AF37"
          strokeOpacity={idx === 2 ? '0.35' : '0.16'}
          strokeDasharray={idx === 2 ? '3 3' : undefined}
        />
      ))}
      {tone === 5 ? (
        <circle cx="55" cy="31" r="4.5" fill="currentColor" />
      ) : (
        <path
          d={path}
          fill="none"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

function ToneMiniContourSvg({ tone }: { tone: 1 | 2 | 3 | 4 }) {
  let d = 'M 8 14 L 56 14';
  if (tone === 2) d = 'M 8 34 L 56 10';
  if (tone === 3) d = 'M 8 24 L 26 38 L 56 16';
  if (tone === 4) d = 'M 8 10 L 56 38';

  return (
    <svg viewBox="0 0 64 46" className="h-9 w-12" aria-hidden="true">
      <line x1="6" y1="24" x2="58" y2="24" stroke="#D4AF37" strokeOpacity="0.28" strokeDasharray="3 3" />
      <path
        d={d}
        fill="none"
        stroke="currentColor"
        strokeWidth="3.5"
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
  const [selectedSound, setSelectedSound] = useState<PinyinSoundItem>(BEGINNER_INITIALS_21[14]); // zh
  const [phoneticTarget, setPhoneticTarget] = useState<PhoneticTargetItem | null>(null);

  // VIP / Admin ownership for Day 3-7
  const [product, setProduct] = useState<DigitalProductRecord>(DEFAULT_HSK1_PRODUCT);
  const [isVipUnlocked, setIsVipUnlocked] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  // Tab 1 optional inline Ear-Training Drill toggle
  const [showToneEarDrill, setShowToneEarDrill] = useState(false);
  const [gameIndex, setGameIndex] = useState(0);
  const [gamePickedTone, setGamePickedTone] = useState<1 | 2 | 3 | 4 | null>(null);
  const [gameTotalPlayed, setGameTotalPlayed] = useState(0);
  const [gameCorrectTotal, setGameCorrectTotal] = useState(0);
  const [gameStreak, setGameStreak] = useState(0);

  // Tab 2: 29 Instant-Feedback Exercises state
  const [exerciseFilter, setExerciseFilter] = useState<ExerciseFilter>('ALL');
  const [choicePicks, setChoicePicks] = useState<Record<string, string>>({});
  const [exAssemblePicks, setExAssemblePicks] = useState<Record<string, number[]>>({});
  const [exAssembleChecked, setExAssembleChecked] = useState<Record<string, boolean>>({});

  // Tab 3: 40 Daily Sentences filter
  const [sentenceGroupFilter, setSentenceGroupFilter] = useState<SentenceGroupFilter>('ALL');

  // Tab 4: 7-Day Roadmap state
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

  // Groupings for Tab 1 (21 Initials + 2 Semi-Vowels)
  const initialGroups = useMemo(() => {
    const groups = new Map<string, PinyinSoundItem[]>();
    for (const item of [...BEGINNER_INITIALS_21, ...BEGINNER_SEMI_VOWELS_2]) {
      const arr = groups.get(item.groupLabel) ?? [];
      arr.push(item);
      groups.set(item.groupLabel, arr);
    }
    return Array.from(groups.entries());
  }, []);

  // Groupings for 36 Finals (6 single, 13 compound, 16 nasal, 1 retroflex)
  const finalGroups = useMemo(() => {
    const groups = new Map<string, PinyinSoundItem[]>();
    for (const item of BEGINNER_FINALS_36) {
      const arr = groups.get(item.groupLabel) ?? [];
      arr.push(item);
      groups.set(item.groupLabel, arr);
    }
    return Array.from(groups.entries());
  }, []);

  // Ear-training Tone Game helpers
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

  // Tab 2: 29 Instant Exercises evaluation
  const exerciseStats = useMemo(() => {
    let answered = 0;
    let correct = 0;
    const wrongIds: string[] = [];

    for (const ex of BEGINNER_EXERCISES_29) {
      if (ex.mode === 'choice') {
        const picked = choicePicks[ex.id];
        if (picked) {
          answered += 1;
          if (picked === ex.correctOptionId) {
            correct += 1;
          } else {
            wrongIds.push(ex.id);
          }
        }
      } else {
        const checked = Boolean(exAssembleChecked[ex.id]);
        if (checked && ex.tiles && ex.correctHanzi) {
          answered += 1;
          const assembled = (exAssemblePicks[ex.id] ?? [])
            .map((idx) => ex.tiles?.[idx]?.hanzi ?? '')
            .join('');
          if (assembled === ex.correctHanzi) {
            correct += 1;
          } else {
            wrongIds.push(ex.id);
          }
        }
      }
    }
    return { answered, correct, wrongIds };
  }, [choicePicks, exAssembleChecked, exAssemblePicks]);

  const filteredExercises = useMemo(() => {
    if (exerciseFilter === 'ALL') return BEGINNER_EXERCISES_29;
    if (exerciseFilter === 'WRONG') {
      return BEGINNER_EXERCISES_29.filter((ex) => exerciseStats.wrongIds.includes(ex.id));
    }
    return BEGINNER_EXERCISES_29.filter((ex) => ex.type === exerciseFilter);
  }, [exerciseFilter, exerciseStats.wrongIds]);

  const handleRetryWrongExercises = () => {
    if (exerciseStats.wrongIds.length === 0) return;
    const wrongSet = new Set(exerciseStats.wrongIds);
    setChoicePicks((prev) => {
      const next = { ...prev };
      for (const id of wrongSet) delete next[id];
      return next;
    });
    setExAssemblePicks((prev) => {
      const next = { ...prev };
      for (const id of wrongSet) delete next[id];
      return next;
    });
    setExAssembleChecked((prev) => {
      const next = { ...prev };
      for (const id of wrongSet) delete next[id];
      return next;
    });
    setExerciseFilter('ALL');
  };

  const handleResetAllExercises = () => {
    setChoicePicks({});
    setExAssemblePicks({});
    setExAssembleChecked({});
    setExerciseFilter('ALL');
  };

  // Tab 3: Filtered 40 Sentences
  const visibleSentences = useMemo(() => {
    if (sentenceGroupFilter === 'ALL') return DAILY_40_SENTENCES;
    return DAILY_40_SENTENCES.filter((s) => s.groupId === sentenceGroupFilter);
  }, [sentenceGroupFilter]);

  // Tab 4: 7-Day Roadmap helpers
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
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
      {/* Header tinh gọn */}
      <header className="space-y-6 border-b border-[var(--border-hairline)] pb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-medium text-[#0F294A] transition-colors hover:border-[#D4AF37] dark:text-[#FAF8F5]"
            >
              <ArrowLeft className="h-4 w-4 text-[#D4AF37]" />
              <span>Trang chủ</span>
            </Link>
            <Link
              href="/tra-cuu"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-medium text-[#0F294A] transition-colors hover:border-[#D4AF37] dark:text-[#FAF8F5]"
            >
              <span>Tra cứu &amp; 214 Bộ thủ</span>
            </Link>
            <Link
              href={HSK1_EBOOK_ROUTE}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-medium text-[#0F294A] transition-colors hover:border-[#D4AF37] dark:text-[#FAF8F5]"
            >
              <BookOpen className="h-4 w-4 text-[#D4AF37]" />
              <span>Cẩm Nang HSK 1</span>
            </Link>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={beginnerMode}
            onClick={toggleBeginnerMode}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              beginnerMode
                ? 'border-[#D4AF37] bg-[#0F294A] text-white'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[#0F294A] dark:text-[#FAF8F5]'
            }`}
          >
            <Type className="h-4 w-4 text-[#D4AF37]" />
            <span>Pinyin cỡ lớn cho người mới:</span>
            <span className={beginnerMode ? 'text-[#D4AF37]' : 'text-[var(--text-muted)]'}>
              {beginnerMode ? 'BẬT' : 'TẮT'}
            </span>
          </button>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
            Lộ Trình Tiếng Trung Thực Chiến Từ Số 0 → Vững HSK 1 (3.0)
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F294A] dark:text-[#FAF8F5] sm:text-3xl">
            Nhập Môn Từ Con Số 0 (Miễn Phí Toàn Bộ Phần Nền Tảng)
          </h1>
          <p className="max-w-3xl text-sm leading-relaxed text-[var(--text-muted)]">
            Học chuẩn 21 thanh mẫu, 2 bán nguyên âm, 36 vận mẫu và 4 thanh điệu; luyện ngay 29 bài tập
            chấm sửa tức thì cùng kho 40 câu giao tiếp đời sống trước khi bước vào HSK 1 (3.0).
          </p>
        </div>

        {/* 4 Tab chuyển đổi sạch sẽ */}
        <div
          role="tablist"
          aria-label="Khu vực học Từ số 0"
          className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'pinyin'}
            onClick={() => setActiveTab('pinyin')}
            className={`flex min-h-[46px] items-center gap-2.5 rounded-xl border px-4 py-2.5 text-left text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
              activeTab === 'pinyin'
                ? 'border-[#0F294A] bg-[#0F294A] text-white'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5]'
            }`}
          >
            <Volume2 className="h-4 w-4 shrink-0 text-[#D4AF37]" />
            <span>Pinyin &amp; 4 Thanh điệu</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'exercises'}
            onClick={() => setActiveTab('exercises')}
            className={`flex min-h-[46px] items-center gap-2.5 rounded-xl border px-4 py-2.5 text-left text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
              activeTab === 'exercises'
                ? 'border-[#0F294A] bg-[#0F294A] text-white'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5]'
            }`}
          >
            <ClipboardCheck className="h-4 w-4 shrink-0 text-[#D4AF37]" />
            <span>29 Bài tập sửa liền</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'sentences-40'}
            onClick={() => setActiveTab('sentences-40')}
            className={`flex min-h-[46px] items-center gap-2.5 rounded-xl border px-4 py-2.5 text-left text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
              activeTab === 'sentences-40'
                ? 'border-[#0F294A] bg-[#0F294A] text-white'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5]'
            }`}
          >
            <MessageSquareText className="h-4 w-4 shrink-0 text-[#D4AF37]" />
            <span>40 Câu giao tiếp</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'roadmap-7d'}
            onClick={() => setActiveTab('roadmap-7d')}
            className={`flex min-h-[46px] items-center gap-2.5 rounded-xl border px-4 py-2.5 text-left text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
              activeTab === 'roadmap-7d'
                ? 'border-[#0F294A] bg-[#0F294A] text-white'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5]'
            }`}
          >
            <Compass className="h-4 w-4 shrink-0 text-[#D4AF37]" />
            <span>Lộ trình 7 ngày ({completedDays.length}/7)</span>
          </button>
        </div>
      </header>

      {/* ===================================================================== */}
      {/* TAB 1: PHÁT ÂM PINYIN & 4 THANH ĐIỆU + 3 BIẾN ĐIỆU CỐT LÕI          */}
      {/* ===================================================================== */}
      {activeTab === 'pinyin' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Trái 7 cột: 21 Thanh mẫu + 2 Bán nguyên âm & 36 Vận mẫu */}
            <div className="space-y-8 lg:col-span-7">
              {/* Khối 1: 21 Thanh mẫu + 2 Bán nguyên âm */}
              <section className="space-y-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                      1. 21 Thanh mẫu (Phụ âm đầu) &amp; 2 Bán nguyên âm (y, w)
                    </h2>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      Chạm chữ cái để nghe phát âm Bắc Kinh và xem mẹo đặt lưỡi bên phải.
                    </p>
                  </div>
                  <span className="font-mono-tabular text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
                    7 nhóm · 23 âm
                  </span>
                </div>

                <div className="space-y-5">
                  {initialGroups.map(([groupLabel, items]) => (
                    <div key={groupLabel} className="space-y-2">
                      <p className="text-xs font-semibold text-[var(--text-muted)]">{groupLabel}</p>
                      <div className="grid grid-cols-4 gap-2">
                        {items.map((item) => {
                          const active = selectedSound.id === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleSelectPinyinSound(item)}
                              className={`flex min-h-[56px] flex-col items-center justify-center rounded-lg border px-2 py-2 transition-colors cursor-pointer ${
                                active
                                  ? 'border-[#0F294A] bg-[#0F294A] text-white'
                                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5]'
                              }`}
                            >
                              <span className="font-mono text-lg font-bold leading-none">
                                {item.symbol}
                              </span>
                              <span
                                className={`mt-1 text-[10px] font-medium ${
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

              {/* Khối 2: 36 Vận mẫu chia đúng 4 nhóm */}
              <section className="space-y-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                      2. 36 Vận mẫu (Nguyên âm &amp; Vần)
                    </h2>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      6 nguyên âm đơn · 13 nguyên âm kép · 16 nguyên âm mũi · 1 âm uốn lưỡi (er).
                    </p>
                  </div>
                  <span className="font-mono-tabular text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
                    36 vần
                  </span>
                </div>

                <div className="space-y-5">
                  {finalGroups.map(([groupLabel, items]) => (
                    <div key={groupLabel} className="space-y-2">
                      <p className="text-xs font-semibold text-[var(--text-muted)]">{groupLabel}</p>
                      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
                        {items.map((item) => {
                          const active = selectedSound.id === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleSelectPinyinSound(item)}
                              className={`flex min-h-[54px] flex-col items-center justify-center rounded-lg border px-2 py-1.5 transition-colors cursor-pointer ${
                                active
                                  ? 'border-[#0F294A] bg-[#0F294A] text-white'
                                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5]'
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
            </div>

            {/* Phải 5 cột: Thẻ hướng dẫn đặt lưỡi & khẩu hình */}
            <aside className="lg:col-span-5">
              <div className="space-y-5 rounded-xl border border-[#D4AF37]/60 bg-[var(--bg-surface)] p-5 sm:p-6 lg:sticky lg:top-20">
                <div className="border-b border-[var(--border-hairline)] pb-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
                    Mẹo Phát Âm Cho Người Việt
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-baseline gap-3">
                    <span className="font-mono text-3xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                      {selectedSound.symbol}
                    </span>
                    <span className="text-xl font-bold text-[#B45309] dark:text-[#D4AF37]">
                      {selectedSound.samplePinyin}
                    </span>
                    <span className="font-hanzi text-lg font-semibold text-[var(--text-muted)]">
                      {selectedSound.sampleHanzi}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    Ví dụ: {selectedSound.sampleMeaning}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      speak(selectedSound.sampleHanzi, {
                        tag: `coach-${selectedSound.id}-1x`,
                        rate: 1.0,
                      })
                    }
                    className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A1D36] cursor-pointer whitespace-nowrap"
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
                    className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-semibold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer whitespace-nowrap"
                  >
                    <SpeakerWaveIcon
                      active={ttsPlaying && activeTag === `coach-${selectedSound.id}-075`}
                      loading={ttsLoading && activeTag === `coach-${selectedSound.id}-075`}
                      className="h-4 w-4 text-[#D4AF37]"
                    />
                    <span>Nghe chậm 0.75x</span>
                  </button>
                </div>

                <PinyinMouthSvg type={selectedSound.mouthDiagram} symbol={selectedSound.symbol} />

                <div className="space-y-2 rounded-lg bg-[var(--bg-canvas)] p-4">
                  <p className="text-xs font-semibold text-[#0F294A] dark:text-[#D4AF37]">
                    Cách đặt lưỡi &amp; luồng hơi:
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

                <button
                  type="button"
                  onClick={() =>
                    setPhoneticTarget({
                      hanzi: selectedSound.sampleHanzi,
                      pinyin: selectedSound.samplePinyin,
                      meaning: `Kiểm tra âm "${selectedSound.symbol}" — ${selectedSound.sampleMeaning}`,
                    })
                  }
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[#0F766E]/45 bg-[#F0FDFA] px-4 py-2 text-sm font-semibold text-[#0F766E] transition-colors hover:bg-[#CCFBF1] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4] cursor-pointer"
                >
                  <Mic className="h-4 w-4" />
                  <span>Bấm Micro thử đọc âm này</span>
                </button>
              </div>
            </aside>
          </div>

          {/* Khối 3: Biểu đồ cao độ 4 Thanh điệu + Thanh nhẹ */}
          <section className="space-y-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                  3. Biểu đồ cao độ 4 Thanh điệu &amp; Thanh nhẹ
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Thang cao độ 5 bậc (55 / 35 / 214 / 51) minh họa trực tiếp trên chữ “ma / hǎo ma”.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowToneEarDrill((prev) => !prev)}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#D4AF37]/70 bg-[var(--bg-canvas)] px-3.5 py-1.5 text-xs font-semibold text-[#0F294A] hover:bg-[var(--bg-subtle)] dark:text-[#FAF8F5] cursor-pointer"
              >
                <Gamepad2 className="h-4 w-4 text-[#D4AF37]" />
                <span>{showToneEarDrill ? 'Ẩn trò chơi nghe thanh điệu' : 'Luyện tai nghe 4 thanh'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {BEGINNER_TONE_CHART_5.map((t) => {
                const tag = `chart-tone-${t.id}`;
                return (
                  <article
                    key={t.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
                          {t.label} · {t.pitchCode}
                        </p>
                        <div className="mt-1 flex items-baseline gap-2">
                          <span className="text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                            {t.examplePinyin}
                          </span>
                          <span className="font-hanzi text-base text-[var(--text-muted)]">
                            {t.exampleHanzi}
                          </span>
                        </div>
                      </div>
                      <span className="text-[#0F294A] dark:text-[#D4AF37]">
                        <TonePitchCurveSvg tone={t.toneNumber} />
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-xs font-medium text-[#0F766E] dark:text-[#5EEAD4]">
                        Nghĩa: {t.exampleMeaning}
                      </p>
                      <p className="text-xs leading-relaxed text-[var(--text-muted)]">{t.summary}</p>
                      {t.halfThirdTip && (
                        <p className="rounded-lg bg-[var(--bg-surface)] p-2 text-[11px] leading-snug text-[#0F294A] dark:text-[#FAF8F5]">
                          {t.halfThirdTip}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => speak(t.exampleHanzi, { tag, rate: 0.9 })}
                      className="inline-flex min-h-[38px] w-full items-center justify-center gap-2 rounded-lg bg-[#0F294A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0A1D36] cursor-pointer"
                    >
                      <SpeakerWaveIcon
                        active={ttsPlaying && activeTag === tag}
                        loading={ttsLoading && activeTag === tag}
                        className="h-3.5 w-3.5 text-[#D4AF37]"
                      />
                      <span>Nghe mẫu</span>
                    </button>
                  </article>
                );
              })}
            </div>

            {/* Trò chơi bắt nhịp 4 thanh điệu mở rộng */}
            {showToneEarDrill && (
              <div className="space-y-4 rounded-xl border border-[#D4AF37]/60 bg-[var(--bg-canvas)] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-[#0F294A] dark:text-[#FAF8F5]">
                    Luyện tai nghe nhanh ({gameCorrectTotal}/{gameTotalPlayed} đúng · Chuỗi {gameStreak})
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        speak(currentTonePrompt.hanzi, {
                          tag: `tone-game-${currentTonePrompt.id}-1x`,
                          rate: 1.0,
                        })
                      }
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0F294A] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      <SpeakerWaveIcon
                        active={ttsPlaying && activeTag === `tone-game-${currentTonePrompt.id}-1x`}
                        loading={ttsLoading && activeTag === `tone-game-${currentTonePrompt.id}-1x`}
                        className="h-3.5 w-3.5 text-[#D4AF37]"
                      />
                      <span>Nghe âm mẫu</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        speak(currentTonePrompt.hanzi, {
                          tag: `tone-game-${currentTonePrompt.id}-075`,
                          rate: 0.75,
                        })
                      }
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[#0F294A] dark:text-[#FAF8F5] cursor-pointer"
                    >
                      <span>0.75x</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {TONE_GAME_OPTIONS.map((opt) => {
                    const selected = gamePickedTone === opt.toneNumber;
                    const isAnswer = opt.toneNumber === currentTonePrompt.toneNumber;
                    const revealed = gamePickedTone !== null;

                    let cardCls =
                      'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5]';
                    if (revealed && isAnswer) {
                      cardCls =
                        'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]';
                    } else if (revealed && selected && !isAnswer) {
                      cardCls =
                        'border-[#B45309] bg-[#FFFBEB] text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]';
                    }

                    return (
                      <button
                        key={opt.toneNumber}
                        type="button"
                        disabled={revealed}
                        onClick={() => handlePickGameTone(opt.toneNumber)}
                        className={`flex items-center justify-between gap-2 rounded-lg border p-3 text-left transition-colors cursor-pointer disabled:cursor-default ${cardCls}`}
                      >
                        <div>
                          <p className="text-xs font-bold">
                            {opt.label} ({opt.mark})
                          </p>
                          <p className="mt-0.5 text-[11px] opacity-80">{opt.contourDesc}</p>
                        </div>
                        <ToneMiniContourSvg tone={opt.toneNumber} />
                      </button>
                    );
                  })}
                </div>

                {gamePickedTone !== null && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[var(--bg-surface)] p-3 text-xs">
                    <p className="text-[var(--text-ink)]">
                      <strong>{currentTonePrompt.pinyin}</strong> ({currentTonePrompt.hanzi} —{' '}
                      {currentTonePrompt.meaning}): {currentTonePrompt.hintTip}
                    </p>
                    <button
                      type="button"
                      onClick={handleNextGamePrompt}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0F294A] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      <span>Âm tiếp theo</span>
                      <ArrowRight className="h-3.5 w-3.5 text-[#D4AF37]" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* 3 Quy tắc biến điệu cốt lõi */}
            <div className="space-y-3 border-t border-[var(--border-hairline)] pt-5">
              <div>
                <h3 className="font-display text-base font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                  4. 3 Quy tắc biến điệu cốt lõi (Nghe so sánh Chữ viết vs Khi nói)
                </h3>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {BEGINNER_SANDHI_CORE_3.map((card) => (
                  <article
                    key={card.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4"
                  >
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
                        {card.title}
                      </p>
                      <div className="flex items-baseline gap-2.5">
                        <span className="font-hanzi text-2xl font-bold text-[#0F294A] dark:text-[#FAF8F5]">
                          {card.hanzi}
                        </span>
                        <span className="text-xs text-[var(--text-muted)]">({card.meaning})</span>
                      </div>
                      <p className="text-xs text-[var(--text-muted)]">
                        Viết: <strong className="text-[var(--text-ink)]">{card.writtenPinyin}</strong> → Khi nói:{' '}
                        <strong className="text-[#0F766E] dark:text-[#5EEAD4]">{card.spokenPinyin}</strong>
                      </p>
                      <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                        {card.ruleSummary}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          speak(card.writtenAudioText, { tag: `${card.id}-written`, rate: 0.85 })
                        }
                        className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px] font-semibold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer"
                      >
                        <SpeakerWaveIcon
                          active={ttsPlaying && activeTag === `${card.id}-written`}
                          loading={ttsLoading && activeTag === `${card.id}-written`}
                          className="h-3.5 w-3.5 text-[#D4AF37]"
                        />
                        <span>Đọc tách chữ</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => speak(card.hanzi, { tag: `${card.id}-spoken`, rate: 1.0 })}
                        className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[#0F294A] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#0A1D36] cursor-pointer"
                      >
                        <SpeakerWaveIcon
                          active={ttsPlaying && activeTag === `${card.id}-spoken`}
                          loading={ttsLoading && activeTag === `${card.id}-spoken`}
                          className="h-3.5 w-3.5 text-[#D4AF37]"
                        />
                        <span>Khi nói tự nhiên</span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: BÀI TẬP ÁP DỤNG & SỬA LIỀN NGAY (29 BÀI TẬP · 4 DẠNG A/B/C/D) */}
      {/* ===================================================================== */}
      {activeTab === 'exercises' && (
        <section className="space-y-6">
          {/* Thanh thống kê & Lọc dạng bài */}
          <div className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-xl">
                  29 Bài Tập Áp Dụng &amp; Chấm Sửa Liền Ngay
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Chạm đáp án để biết đúng/sai ngay lập tức, xem giải thích 1–2 dòng và nghe lại giọng Bắc Kinh.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span className="font-mono-tabular rounded-lg bg-[var(--bg-canvas)] px-3 py-1.5 text-[#0F294A] dark:text-[#FAF8F5]">
                  Đúng {exerciseStats.correct}/{exerciseStats.answered} · Tổng {BEGINNER_EXERCISES_29.length} câu
                </span>
                {exerciseStats.wrongIds.length > 0 && (
                  <button
                    type="button"
                    onClick={handleRetryWrongExercises}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 py-1.5 text-xs font-bold text-[#0F294A] hover:bg-[#E5C158] cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Làm lại các câu vừa sai ({exerciseStats.wrongIds.length})</span>
                  </button>
                )}
                {exerciseStats.answered > 0 && (
                  <button
                    type="button"
                    onClick={handleResetAllExercises}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] hover:border-[#D4AF37] cursor-pointer"
                  >
                    <span>Làm mới</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-4">
              {(
                [
                  { id: 'ALL', label: 'Tất cả (29)' },
                  { id: 'A', label: 'Dạng A · 4 Thanh điệu (8)' },
                  { id: 'B', label: 'Dạng B · Cặp âm dễ nhầm (8)' },
                  { id: 'C', label: 'Dạng C · Biến điệu & Viết (5)' },
                  { id: 'D', label: 'Dạng D · Ghép & Sửa câu (8)' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setExerciseFilter(tab.id)}
                  className={`min-h-[38px] rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    exerciseFilter === tab.id
                      ? 'border-[#0F294A] bg-[#0F294A] text-white'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:border-[#D4AF37] hover:text-[var(--text-ink)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Danh sách bài tập */}
          <div className="space-y-4">
            {filteredExercises.map((ex, idx) => {
              const typeBadge =
                ex.type === 'A'
                  ? 'Dạng A · Thanh điệu'
                  : ex.type === 'B'
                  ? 'Dạng B · Cặp âm'
                  : ex.type === 'C'
                  ? 'Dạng C · Quy tắc'
                  : 'Dạng D · Ghép & Sửa câu';

              if (ex.mode === 'choice' && ex.options) {
                const pickedId = choicePicks[ex.id];
                const isAnswered = Boolean(pickedId);
                const isRight = isAnswered && pickedId === ex.correctOptionId;

                return (
                  <article
                    key={ex.id}
                    className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
                          Câu {idx + 1} · {typeBadge}
                        </p>
                        <h3 className="text-sm font-semibold text-[#0F294A] dark:text-[#FAF8F5] sm:text-base">
                          {ex.promptVi}
                        </h3>
                      </div>

                      {ex.audioText && (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              speak(ex.audioText ?? '', { tag: `${ex.id}-1x`, rate: 1.0 })
                            }
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0F294A] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                          >
                            <SpeakerWaveIcon
                              active={ttsPlaying && activeTag === `${ex.id}-1x`}
                              loading={ttsLoading && activeTag === `${ex.id}-1x`}
                              className="h-3.5 w-3.5 text-[#D4AF37]"
                            />
                            <span>Nghe 1.0x</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              speak(ex.audioText ?? '', { tag: `${ex.id}-075`, rate: 0.75 })
                            }
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs font-semibold text-[#0F294A] dark:text-[#FAF8F5] cursor-pointer"
                          >
                            <span>0.75x</span>
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {ex.options.map((opt) => {
                        const selected = pickedId === opt.id;
                        const isCorrectOpt = opt.id === ex.correctOptionId;

                        let optClass =
                          'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5]';
                        if (isAnswered && isCorrectOpt) {
                          optClass =
                            'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]';
                        } else if (isAnswered && selected && !isCorrectOpt) {
                          optClass =
                            'border-[#B45309] bg-[#FFFBEB] text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]';
                        }

                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={isAnswered}
                            onClick={() =>
                              setChoicePicks((prev) => ({ ...prev, [ex.id]: opt.id }))
                            }
                            className={`flex min-h-[52px] flex-col items-start justify-center rounded-lg border px-4 py-2.5 text-left transition-colors cursor-pointer disabled:cursor-default ${optClass}`}
                          >
                            <span className="text-sm font-semibold">{opt.label}</span>
                            {opt.subLabel && (
                              <span className="mt-0.5 text-xs opacity-80">{opt.subLabel}</span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {isAnswered && (
                      <div
                        className={`flex flex-col gap-2 rounded-lg border p-3.5 text-xs leading-relaxed sm:flex-row sm:items-center sm:justify-between ${
                          isRight
                            ? 'border-[#0F766E]/45 bg-[#F0FDFA] text-[#0F766E] dark:bg-[#0F766E]/15 dark:text-[#5EEAD4]'
                            : 'border-[#B45309]/45 bg-[#FFFBEB] text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]'
                        }`}
                      >
                        <div className="space-y-1">
                          <p className="font-bold">
                            {isRight
                              ? `Chính xác! ${ex.correctDisplay}`
                              : `Chưa đúng — Đáp án chuẩn: ${ex.correctDisplay}`}
                          </p>
                          <p className="text-[var(--text-ink)]">{ex.fixExplanation}</p>
                        </div>

                        {ex.audioText && (
                          <button
                            type="button"
                            onClick={() =>
                              speak(ex.audioText ?? '', { tag: `${ex.id}-replay`, rate: 0.9 })
                            }
                            className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg bg-[#0F294A] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                          >
                            <SpeakerWaveIcon
                              active={ttsPlaying && activeTag === `${ex.id}-replay`}
                              loading={ttsLoading && activeTag === `${ex.id}-replay`}
                              className="h-3.5 w-3.5 text-[#D4AF37]"
                            />
                            <span>Nghe lại đáp án</span>
                          </button>
                        )}
                      </div>
                    )}
                  </article>
                );
              }

              // Dạng D: Ghép thẻ từ thành câu hoàn chỉnh
              const pickedIndices = exAssemblePicks[ex.id] ?? [];
              const tiles = ex.tiles ?? [];
              const assembledHanzi = pickedIndices
                .map((tileIdx) => tiles[tileIdx]?.hanzi ?? '')
                .join('');
              const checked = Boolean(exAssembleChecked[ex.id]);
              const isRight = checked && assembledHanzi === ex.correctHanzi;

              return (
                <article
                  key={ex.id}
                  className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
                        Câu {idx + 1} · {typeBadge}
                      </p>
                      <h3 className="text-sm font-semibold text-[#0F294A] dark:text-[#FAF8F5] sm:text-base">
                        {ex.promptVi}
                      </h3>
                    </div>
                  </div>

                  {/* Khay ghép câu */}
                  <div className="min-h-[54px] rounded-lg border border-dashed border-[#D4AF37]/70 bg-[var(--bg-canvas)] p-3">
                    {pickedIndices.length === 0 ? (
                      <p className="text-xs text-[var(--text-muted)]">
                        Chạm từng thẻ từ bên dưới theo đúng trật tự tiếng Trung...
                      </p>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        {pickedIndices.map((tileIdx, pos) => {
                          const t = tiles[tileIdx];
                          if (!t) return null;
                          return (
                            <button
                              key={`${ex.id}-picked-${pos}`}
                              type="button"
                              disabled={checked}
                              onClick={() =>
                                setExAssemblePicks((prev) => ({
                                  ...prev,
                                  [ex.id]: (prev[ex.id] ?? []).filter((_, p) => p !== pos),
                                }))
                              }
                              className="inline-flex flex-col items-center rounded-lg bg-[#0F294A] px-3 py-1.5 text-white cursor-pointer disabled:cursor-default"
                            >
                              {beginnerMode ? (
                                <>
                                  <span className="text-sm font-semibold text-[#D4AF37]">
                                    {t.pinyin}
                                  </span>
                                  <span className="font-hanzi text-xs text-white/85">{t.hanzi}</span>
                                </>
                              ) : (
                                <>
                                  <span className="font-hanzi text-base font-bold">{t.hanzi}</span>
                                  <span className="text-[11px] text-[#D4AF37]">{t.pinyin}</span>
                                </>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Các thẻ từ để chọn */}
                  <div className="flex flex-wrap items-center gap-2">
                    {tiles.map((t, tileIdx) => {
                      const used = pickedIndices.includes(tileIdx);
                      return (
                        <button
                          key={`${ex.id}-tile-${tileIdx}`}
                          type="button"
                          disabled={used || checked}
                          onClick={() =>
                            setExAssemblePicks((prev) => {
                              const cur = prev[ex.id] ?? [];
                              if (cur.includes(tileIdx)) return prev;
                              return { ...prev, [ex.id]: [...cur, tileIdx] };
                            })
                          }
                          className={`inline-flex flex-col items-center rounded-lg border px-3.5 py-1.5 transition-colors ${
                            used
                              ? 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] opacity-35 cursor-default'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer'
                          }`}
                        >
                          {beginnerMode ? (
                            <>
                              <span className="text-sm font-semibold text-[#B45309] dark:text-[#D4AF37]">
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
                        disabled={pickedIndices.length !== tiles.length}
                        onClick={() =>
                          setExAssembleChecked((prev) => ({ ...prev, [ex.id]: true }))
                        }
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0F294A] px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-45 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#D4AF37]" />
                        <span>Kiểm tra ngay</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setExAssembleChecked((prev) => ({ ...prev, [ex.id]: false }));
                          setExAssemblePicks((prev) => ({ ...prev, [ex.id]: [] }));
                        }}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Ghép lại câu này</span>
                      </button>
                    )}
                  </div>

                  {checked && (
                    <div
                      className={`flex flex-col gap-2 rounded-lg border p-3.5 text-xs leading-relaxed sm:flex-row sm:items-center sm:justify-between ${
                        isRight
                          ? 'border-[#0F766E]/45 bg-[#F0FDFA] text-[#0F766E] dark:bg-[#0F766E]/15 dark:text-[#5EEAD4]'
                          : 'border-[#B45309]/45 bg-[#FFFBEB] text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]'
                      }`}
                    >
                      <div className="space-y-1">
                        <p className="font-bold">
                          {isRight
                            ? `Chính xác! ${ex.correctDisplay}`
                            : `Đáp án chuẩn: ${ex.correctDisplay}`}
                        </p>
                        <p className="text-[var(--text-ink)]">{ex.fixExplanation}</p>
                      </div>

                      {ex.correctHanzi && (
                        <button
                          type="button"
                          onClick={() =>
                            speak(ex.correctHanzi ?? '', { tag: `${ex.id}-ans`, rate: 0.9 })
                          }
                          className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg bg-[#0F294A] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                        >
                          <SpeakerWaveIcon
                            active={ttsPlaying && activeTag === `${ex.id}-ans`}
                            loading={ttsLoading && activeTag === `${ex.id}-ans`}
                            className="h-3.5 w-3.5 text-[#D4AF37]"
                          />
                          <span>Nghe câu chuẩn</span>
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: KHO 40 CÂU GIAO TIẾP THỰC TẾ LUYỆN ĐỌC & NGHE                 */}
      {/* ===================================================================== */}
      {activeTab === 'sentences-40' && (
        <section className="space-y-6">
          <div className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-xl">
                  40 Câu Giao Tiếp Thực Tế (5 Tình Huống Đời Sống)
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Bật nút “Pinyin cỡ lớn cho người mới” ở phía trên để đọc trôi chảy ngay cả khi chưa thuộc mặt chữ Hán.
                </p>
              </div>
              <span className="font-mono-tabular text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
                {visibleSentences.length}/40 câu
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-4">
              <button
                type="button"
                onClick={() => setSentenceGroupFilter('ALL')}
                className={`min-h-[38px] rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  sentenceGroupFilter === 'ALL'
                    ? 'border-[#0F294A] bg-[#0F294A] text-white'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:border-[#D4AF37]'
                }`}
              >
                Tất cả (40)
              </button>
              {DAILY_40_SENTENCE_GROUPS.map((grp) => (
                <button
                  key={grp.id}
                  type="button"
                  onClick={() => setSentenceGroupFilter(grp.id)}
                  className={`min-h-[38px] rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    sentenceGroupFilter === grp.id
                      ? 'border-[#0F294A] bg-[#0F294A] text-white'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:border-[#D4AF37]'
                  }`}
                >
                  {grp.title}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {visibleSentences.map((item, idx) => {
              const tag1 = `ds-${item.id}-1x`;
              const tag075 = `ds-${item.id}-075`;
              return (
                <article
                  key={item.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                      <span className="font-mono-tabular font-semibold text-[#B45309] dark:text-[#D4AF37]">
                        #{idx + 1}
                      </span>
                      <span>{item.hanViet}</span>
                    </div>

                    {beginnerMode ? (
                      <>
                        <p className="text-xl font-bold leading-snug text-[#0F294A] dark:text-[#D4AF37] sm:text-2xl">
                          {item.pinyin}
                        </p>
                        <p className="font-hanzi text-base font-semibold text-[var(--text-muted)]">
                          {item.hanzi}
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="font-hanzi text-xl font-bold leading-snug text-[#0F294A] dark:text-[#FAF8F5] sm:text-2xl">
                          {item.hanzi}
                        </p>
                        <p className="text-sm font-semibold text-[#B45309] dark:text-[#D4AF37]">
                          {item.pinyin}
                        </p>
                      </>
                    )}

                    <p className="pt-0.5 text-sm font-medium text-[#0F766E] dark:text-[#5EEAD4]">
                      {item.meaning}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-3">
                    <button
                      type="button"
                      onClick={() => speak(item.hanzi, { tag: tag1, rate: 1.0 })}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0F294A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0A1D36] cursor-pointer"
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
                      onClick={() => speak(item.hanzi, { tag: tag075, rate: 0.75 })}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer"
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
                          hanzi: item.hanzi,
                          pinyin: item.pinyin,
                          meaning: item.meaning,
                        })
                      }
                      className="ml-auto inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#0F766E]/45 bg-[#F0FDFA] px-3 py-1.5 text-xs font-semibold text-[#0F766E] hover:bg-[#CCFBF1] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4] cursor-pointer"
                    >
                      <Mic className="h-3.5 w-3.5" />
                      <span>Micro đọc thử</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: LỘ TRÌNH 7 NGÀY NHẬP MÔN                                       */}
      {/* ===================================================================== */}
      {activeTab === 'roadmap-7d' && (
        <div className="space-y-6">
          <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-xl">
                  Bản Đồ Lộ Trình 7 Ngày Nhập Môn (Mỗi ngày 5–10 phút)
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Ngày 1 &amp; Ngày 2 mở miễn phí không cần đăng nhập · Ngày 3–7 mở khóa cho học viên VIP &amp; Admin.
                </p>
              </div>

              <span className="font-mono-tabular text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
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
                        ? 'border-[#0F294A] bg-[#0F294A] text-white'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5]'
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

                    <p className="line-clamp-2 text-xs font-semibold leading-snug">
                      {dayItem.title}
                    </p>

                    <span
                      className={`text-[11px] font-medium ${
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

          {isDayLocked ? (
            <section className="rounded-xl border border-[#D4AF37]/60 bg-[var(--bg-surface)] p-6 sm:p-8">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-2">
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
                    <Lock className="h-4 w-4" />
                    <span>Chặng VIP · Ngày {activeDayPlan.day} / 7</span>
                  </p>
                  <h3 className="font-display text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-2xl">
                    Ngày {activeDayPlan.day}: {activeDayPlan.title}
                  </h3>
                  <p className="max-w-2xl text-sm leading-relaxed text-[var(--text-muted)]">
                    {activeDayPlan.subtitle} Sở hữu gói{' '}
                    <strong>{product.title}</strong> ({formatVndCurrency(product.price_vnd)}) để mở
                    khóa toàn bộ Ngày 3–7 cùng Cẩm nang 300 từ &amp; Phòng Luyện Tập 75 câu.
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setCheckoutOpen(true)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0F294A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0A1D36] cursor-pointer whitespace-nowrap"
                  >
                    <Sparkles className="h-4 w-4 text-[#D4AF37]" />
                    <span>Mở khóa Trọn Bộ VIP</span>
                  </button>

                  {!user && (
                    <button
                      type="button"
                      onClick={() => setSignInOpen(true)}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2.5 text-xs font-semibold text-[#0F294A] dark:text-[#FAF8F5] cursor-pointer whitespace-nowrap"
                    >
                      <span>Đã mua? Đăng nhập ngay</span>
                    </button>
                  )}
                </div>
              </div>
            </section>
          ) : (
            <section className="space-y-6 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
                <div>
                  <p className="text-xs font-semibold text-[#B45309] dark:text-[#D4AF37]">
                    Ngày {activeDayPlan.day} / 7 · {activeDayPlan.estimatedMinutes} phút thực hành
                  </p>
                  <h3 className="font-display mt-0.5 text-xl font-bold text-[#0F294A] dark:text-[#FAF8F5] sm:text-2xl">
                    {activeDayPlan.title}
                  </h3>
                  <p className="mt-1 text-sm text-[var(--text-muted)]">{activeDayPlan.subtitle}</p>
                </div>

                {completedDays.includes(activeDayPlan.day) && (
                  <div className="inline-flex items-center gap-2 rounded-lg bg-[#0F294A] px-3.5 py-2 text-xs font-semibold text-[#D4AF37]">
                    <Award className="h-4 w-4" />
                    <span>{activeDayPlan.badgeTitle}</span>
                  </div>
                )}
              </div>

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
                      className={`flex min-h-[42px] items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'border-[#0F294A] bg-[#0F294A] text-white'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5]'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0 text-[#D4AF37]" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>

              {activeMiniStep === 1 && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    {activeDayPlan.vocabSteps.map((v, idx) => {
                      const tag1 = `d${activeDayPlan.day}-v${idx}-1x`;
                      const tag075 = `d${activeDayPlan.day}-v${idx}-075`;
                      return (
                        <article
                          key={`${activeDayPlan.day}-${v.hanzi}`}
                          className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4"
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
                            <p className="text-sm font-medium text-[#0F766E] dark:text-[#5EEAD4]">
                              {v.meaning}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => speak(v.audioText, { tag: tag1, rate: 1.0 })}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0F294A] px-3 py-1 text-xs font-semibold text-white cursor-pointer"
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
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-semibold text-[#0F294A] dark:text-[#FAF8F5] cursor-pointer"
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
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0F294A] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0A1D36] cursor-pointer"
                    >
                      <span>Sang Bước 2: Tập tô nét chữ Hán</span>
                      <ArrowRight className="h-4 w-4 text-[#D4AF37]" />
                    </button>
                  </div>
                </div>
              )}

              {activeMiniStep === 2 && (
                <div className="space-y-4">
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
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-semibold text-[var(--text-ink)] cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>Quay lại Bước 1</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveMiniStep(3)}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0F294A] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0A1D36] cursor-pointer"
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

              {activeMiniStep === 3 && (
                <div className="space-y-5">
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
                        className="space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4"
                      >
                        <p className="text-sm font-semibold text-[#0F294A] dark:text-[#FAF8F5]">
                          Câu {aqIdx + 1}/2: {aq.promptVi}
                        </p>

                        <div className="min-h-[52px] rounded-lg border border-dashed border-[#D4AF37]/70 bg-[var(--bg-surface)] p-3">
                          {pickedIndices.length === 0 ? (
                            <p className="text-xs text-[var(--text-muted)]">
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
                                    className="inline-flex flex-col items-center rounded-lg bg-[#0F294A] px-3 py-1.5 text-white cursor-pointer disabled:cursor-default"
                                  >
                                    {beginnerMode ? (
                                      <>
                                        <span className="text-sm font-semibold text-[#D4AF37]">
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

                        <div className="flex flex-wrap items-center gap-2">
                          {aq.tiles.map((t, tileIdx) => {
                            const used = pickedIndices.includes(tileIdx);
                            return (
                              <button
                                key={`${aq.id}-b-${tileIdx}`}
                                type="button"
                                disabled={used || checked}
                                onClick={() => handleToggleAssembleTile(aq.id, tileIdx)}
                                className={`inline-flex flex-col items-center rounded-lg border px-3.5 py-1.5 transition-colors ${
                                  used
                                    ? 'border-[var(--border-hairline)] bg-[var(--bg-surface)] opacity-35 cursor-default'
                                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[#0F294A] hover:border-[#D4AF37] dark:text-[#FAF8F5] cursor-pointer'
                                }`}
                              >
                                {beginnerMode ? (
                                  <>
                                    <span className="text-sm font-semibold text-[#B45309] dark:text-[#D4AF37]">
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
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0F294A] px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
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
                            className={`rounded-lg border p-3 text-xs leading-relaxed ${
                              isRight
                                ? 'border-[#0F766E]/45 bg-[#F0FDFA] text-[#0F766E] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4]'
                                : 'border-[#B45309]/45 bg-[#FFFBEB] text-[#92400E] dark:bg-[#2A2212] dark:text-[#FCD34D]'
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
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-semibold text-[var(--text-ink)] cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>Quay lại Bước 2</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveMiniStep(4)}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0F294A] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0A1D36] cursor-pointer"
                    >
                      <span>Sang Bước 4: Nói hoàn chỉnh &amp; Nhận huy hiệu</span>
                      <ArrowRight className="h-4 w-4 text-[#D4AF37]" />
                    </button>
                  </div>
                </div>
              )}

              {activeMiniStep === 4 && (
                <div className="space-y-4">
                  <div className="space-y-4 rounded-xl border border-[#D4AF37]/60 bg-[var(--bg-canvas)] p-5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#B45309] dark:text-[#D4AF37]">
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
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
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
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#0F766E]/45 bg-[#F0FDFA] px-4 py-2 text-xs font-semibold text-[#0F766E] hover:bg-[#CCFBF1] dark:bg-[#0F766E]/20 dark:text-[#5EEAD4] cursor-pointer"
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
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-semibold text-[var(--text-ink)] cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>Quay lại Bước 3</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => markDayBadgeEarned(activeDayPlan.day)}
                      className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-5 py-2.5 text-xs font-bold transition-colors cursor-pointer sm:text-sm ${
                        completedDays.includes(activeDayPlan.day)
                          ? 'bg-[#0F766E] text-white'
                          : 'bg-[#D4AF37] text-[#0F294A] hover:bg-[#E5C158]'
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
    </div>
  );
}
