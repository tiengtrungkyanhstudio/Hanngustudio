import { HSK1_RADICALS_36 } from '@/lib/hsk1RadicalsData';
import { HSK1_VOCAB_300_ITEMS, HSK1_VOCAB_300_TOPICS } from '@/lib/hsk1Vocab300Data';
import type { EbookVocabItem, EbookVocabTopicId } from '@/lib/hsk1VocabTypes';
import { decomposeHanziRadicals } from '@/lib/quickLookupIndex';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import type { HskQuestionRecord } from '@/lib/types';

export type VocabScopeFilter = 'survival100' | 'all300';

export interface DeepVocabItem extends EbookVocabItem {
  isSurvival100: boolean;
  isFreePreview: boolean;
  source: 'ebook' | 'supabase';
  radicalHook: string;
}

export interface VocabSrsRecord {
  vocabKey: string;
  hanzi: string;
  stage: number; // 0..5 (stage >= 3 counts as "thuộc sâu")
  correctCount: number;
  wrongCount: number;
  consecutiveExerciseCorrect: number;
  needsForgetDrill: boolean;
  nextReviewAt: string; // ISO string
  lastReviewedAt: string | null;
  updatedAt: string;
}

export type VocabSrsMap = Record<string, VocabSrsRecord>;

export type SrsRating = 'forgot' | 'hard' | 'good' | 'easy';

export interface SrsDashboardStats {
  scopeTotal: number;
  unlockedTotal: number;
  masteredDeepTotal: number; // stage >= 3 across 300 words (or full pool)
  masteredDeepInScope: number;
  dueTodayCount: number;
  forgetListCount: number;
  unlearnedCount: number;
  dueWords: DeepVocabItem[];
  forgetWords: DeepVocabItem[];
  unlearnedWords: DeepVocabItem[];
}

export type DeepExerciseKind = 'listen_choice' | 'hanzi_pinyin' | 'cloze_blank';

export interface DeepQuizQuestion {
  id: string;
  kind: DeepExerciseKind;
  vocabKey: string;
  target: DeepVocabItem;
  prompt: string;
  promptSub?: string;
  audioText?: string;
  options: Array<{
    value: string;
    label: string;
    subLabel?: string;
  }>;
  correctValue: string;
  explanation: string;
}

export interface MixedReflexQuestion {
  id: string;
  source: 'vocab_drill' | 'hsk_bank';
  kindLabel: string;
  vocabKey?: string;
  target?: DeepVocabItem;
  prompt: string;
  promptSub?: string;
  hanziDisplay?: string;
  questionType?: 'listening' | 'vocab' | 'grammar';
  audioText?: string;
  audioPinyin?: string;
  audioMeaning?: string;
  options: Array<{
    value: string;
    label: string;
    subLabel?: string;
  }>;
  correctValue: string;
  explanation: string;
}

const SRS_STORAGE_PREFIX = 'hanngu_vocab_srs_v1_';

/**
 * Curated 100 high-frequency survival HSK 1 (3.0) words across core beginner scenarios.
 * First 15 orders (v-001 .. v-015) are always unlocked for Free & Guest learners.
 */
const SURVIVAL_100_HANZI_LIST: readonly string[] = [
  // Chào hỏi & Đại từ (v-001..v-022)
  '我', '你', '您', '他', '她', '们', '好', '吗', '呢', '叫',
  '什么', '名字', '谢谢', '不客气', '对不起', '没关系', '再见', '请', '问', '这',
  '那', '谁',
  // Gia đình & Con người
  '人', '爸爸', '妈妈', '家', '老师', '学生', '朋友', '医生', '工作', '公司',
  // Số đếm & Thời gian
  '一', '二', '三', '四', '五', '六', '七', '八', '九', '十',
  '零', '几', '今天', '明天', '昨天', '现在', '点', '分', '年', '月',
  '日', '星期', '时候',
  // Ẩm thực
  '吃', '喝', '水', '茶', '咖啡', '米饭', '菜', '水果', '苹果', '饭店',
  // Mua sắm & Tiền tệ
  '买', '卖', '钱', '块', '多少', '贵', '便宜', '东西', '手机', '电脑',
  // Đi lại & Địa điểm
  '去', '来', '回', '在', '哪儿', '这里', '那里', '中国', '越南', '车',
  '坐', '路', '机场', '医院',
  // Học tập & Hành động/Tính từ cốt lõi
  '学习', '说', '听', '看', '写', '读', '喜欢', '爱', '想', '要',
  '能', '会', '有', '没有', '是', '不',
];

const SURVIVAL_100_SET = new Set<string>(SURVIVAL_100_HANZI_LIST);

const HSK1_RADICAL_META_BY_CHAR = new Map<string, { label: string; mnemonic: string }>();
for (const rad of HSK1_RADICALS_36) {
  const parts = rad.radical.split('/').map((s) => s.trim()).filter(Boolean);
  for (const glyph of parts) {
    HSK1_RADICAL_META_BY_CHAR.set(glyph, {
      label: `${rad.radical} (${rad.nameHanViet})`,
      mnemonic: rad.visualMnemonic,
    });
  }
}

/**
 * Generates a crisp 1-line Vietnamese radical memory hook for any Chinese word.
 */
export function buildWordRadicalHook(hanzi: string): string {
  const parts = decomposeHanziRadicals(hanzi);
  if (parts.length === 0) {
    return 'Ghi nhớ mặt chữ theo âm Hán Việt và ngữ cảnh giao tiếp.';
  }

  const uniquePartSnippets: string[] = [];
  const seenRad = new Set<string>();

  for (const part of parts.slice(0, 2)) {
    const kangxi = part.kangxiRadical;
    const radKey = kangxi?.radical ?? part.radicalLabel;
    if (seenRad.has(radKey)) continue;
    seenRad.add(radKey);

    const hskMeta = kangxi ? HSK1_RADICAL_META_BY_CHAR.get(kangxi.radical) : undefined;
    if (kangxi) {
      const shortMeaning = kangxi.meaning.split(',')[0]?.trim() || kangxi.meaning;
      const piece =
        parts.length === 1 && hskMeta?.mnemonic
          ? `Bộ ${kangxi.radical} (${kangxi.hanViet} · ${shortMeaning}): ${hskMeta.mnemonic}`
          : `${part.char} mang bộ ${kangxi.radical} (${kangxi.hanViet}: ${shortMeaning})`;
      uniquePartSnippets.push(piece);
    } else if (part.radicalLabel) {
      uniquePartSnippets.push(`${part.char}: bộ ${part.radicalLabel}`);
    }
  }

  if (uniquePartSnippets.length === 0) {
    return 'Liên kết âm Hán Việt và câu ví dụ để nhớ nhanh mặt chữ.';
  }
  return uniquePartSnippets.join(' · ');
}

export interface SupabaseFlashcardRow {
  id: string;
  hanzi: string;
  pinyin: string;
  han_viet: string;
  meaning: string;
  example_sentence: string;
  example_pinyin: string;
  example_meaning: string;
  hsk_level: number;
  is_premium?: boolean | null;
}

/**
 * Merges the official 300 HSK 1 (3.0) curriculum vocabulary with optional Supabase flashcards.
 */
export function buildHsk1DeepVocabPool(
  supabaseCards: readonly SupabaseFlashcardRow[] = []
): DeepVocabItem[] {
  const result: DeepVocabItem[] = [];
  const seenHanzi = new Map<string, number>();
  let survivalAssigned = 0;

  for (const item of HSK1_VOCAB_300_ITEMS) {
    const key = item.hanzi.trim();
    if (!key || seenHanzi.has(key)) continue;
    const candidateSurvival = SURVIVAL_100_SET.has(key) || item.order <= 15;
    const isSurvival = candidateSurvival && survivalAssigned < 100;
    if (isSurvival) survivalAssigned += 1;
    seenHanzi.set(key, result.length);
    result.push({
      ...item,
      hanzi: key,
      isSurvival100: isSurvival,
      isFreePreview: item.order <= 15,
      source: 'ebook',
      radicalHook: buildWordRadicalHook(key),
    });
  }

  let nextOrder = result.length + 1;
  for (const card of supabaseCards) {
    if (Number(card.hsk_level || 1) !== 1) continue;
    const key = card.hanzi.trim();
    if (!key) continue;

    const existingIdx = seenHanzi.get(key);
    if (existingIdx !== undefined) {
      // If Supabase row explicitly flags is_premium = false, unlock it for free trial too
      if (card.is_premium === false) {
        result[existingIdx] = {
          ...result[existingIdx],
          isFreePreview: true,
        };
      }
      continue;
    }

    seenHanzi.set(key, result.length);
    result.push({
      id: `sb-${card.id}`,
      order: nextOrder,
      topicId: 'tinh-tu-dong-tu',
      hanzi: key,
      pinyin: card.pinyin || '',
      hanViet: card.han_viet || '',
      meaning: card.meaning,
      exampleHanzi: card.example_sentence || `${key}。`,
      examplePinyin: card.example_pinyin || card.pinyin || '',
      exampleMeaning: card.example_meaning || card.meaning,
      isSurvival100: SURVIVAL_100_SET.has(key),
      isFreePreview: card.is_premium === false,
      source: 'supabase',
      radicalHook: buildWordRadicalHook(key),
    });
    nextOrder += 1;
  }

  return result;
}

export function getTopicMetaById(topicId: EbookVocabTopicId) {
  return HSK1_VOCAB_300_TOPICS.find((t) => t.id === topicId) ?? HSK1_VOCAB_300_TOPICS[0];
}

export function createInitialSrsRecord(hanzi: string): VocabSrsRecord {
  const clean = hanzi.trim();
  return {
    vocabKey: clean,
    hanzi: clean,
    stage: 0,
    correctCount: 0,
    wrongCount: 0,
    consecutiveExerciseCorrect: 0,
    needsForgetDrill: false,
    nextReviewAt: new Date().toISOString(),
    lastReviewedAt: null,
    updatedAt: new Date().toISOString(),
  };
}

export function isWordMasteredDeep(rec: VocabSrsRecord | undefined): boolean {
  return Boolean(rec && rec.stage >= 3);
}

export function isWordDueToday(
  rec: VocabSrsRecord | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!rec || !rec.lastReviewedAt) return false;
  const dueMs = new Date(rec.nextReviewAt).getTime();
  return Number.isFinite(dueMs) && dueMs <= nowMs;
}

export function isWordInForgetList(rec: VocabSrsRecord | undefined): boolean {
  if (!rec) return false;
  const hasStudied = Boolean(rec.lastReviewedAt) || rec.correctCount > 0 || rec.wrongCount > 0;
  if (!hasStudied) return false;
  if (rec.consecutiveExerciseCorrect >= 2 && rec.stage >= 1 && !rec.needsForgetDrill) {
    return false;
  }
  return rec.wrongCount >= 2 || rec.stage === 0 || rec.needsForgetDrill;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function applySrsSelfRating(
  prev: VocabSrsRecord | undefined,
  hanzi: string,
  rating: SrsRating,
  now: Date = new Date()
): VocabSrsRecord {
  const base = prev ?? createInitialSrsRecord(hanzi);
  const nowIso = now.toISOString();

  if (rating === 'forgot') {
    return {
      ...base,
      stage: 0,
      wrongCount: base.wrongCount + 1,
      consecutiveExerciseCorrect: 0,
      needsForgetDrill: true,
      nextReviewAt: nowIso,
      lastReviewedAt: nowIso,
      updatedAt: nowIso,
    };
  }

  if (rating === 'hard') {
    return {
      ...base,
      stage: 1,
      correctCount: base.correctCount + 1,
      needsForgetDrill: base.wrongCount >= 2 ? base.needsForgetDrill : false,
      nextReviewAt: new Date(now.getTime() + 1 * DAY_MS).toISOString(),
      lastReviewedAt: nowIso,
      updatedAt: nowIso,
    };
  }

  if (rating === 'good') {
    return {
      ...base,
      stage: 2,
      correctCount: base.correctCount + 1,
      needsForgetDrill: base.wrongCount >= 2 ? base.needsForgetDrill : false,
      nextReviewAt: new Date(now.getTime() + 3 * DAY_MS).toISOString(),
      lastReviewedAt: nowIso,
      updatedAt: nowIso,
    };
  }

  // 'easy' ("Rất thuộc"): stage = Math.min(stage + 1, 5), review in 7 / 14 / 30 days
  const nextStage = Math.min(base.stage + 1, 5);
  const intervalDays = nextStage >= 5 ? 30 : nextStage === 4 ? 14 : 7;
  return {
    ...base,
    stage: nextStage,
    correctCount: base.correctCount + 1,
    needsForgetDrill: base.wrongCount >= 2 ? base.needsForgetDrill : false,
    nextReviewAt: new Date(now.getTime() + intervalDays * DAY_MS).toISOString(),
    lastReviewedAt: nowIso,
    updatedAt: nowIso,
  };
}

export function applyExerciseAttemptToSrs(
  prev: VocabSrsRecord | undefined,
  hanzi: string,
  isCorrect: boolean,
  now: Date = new Date()
): VocabSrsRecord {
  const base = prev ?? createInitialSrsRecord(hanzi);
  const nowIso = now.toISOString();

  if (isCorrect) {
    const nextStreak = base.consecutiveExerciseCorrect + 1;
    const clearedForget = nextStreak >= 2;
    const nextStage =
      clearedForget && base.stage === 0 ? 1 : base.stage;
    const nextReview =
      clearedForget && base.stage === 0
        ? new Date(now.getTime() + 1 * DAY_MS).toISOString()
        : base.nextReviewAt;

    return {
      ...base,
      stage: nextStage,
      correctCount: base.correctCount + 1,
      consecutiveExerciseCorrect: nextStreak,
      needsForgetDrill: clearedForget ? false : base.needsForgetDrill,
      nextReviewAt: nextReview,
      lastReviewedAt: nowIso,
      updatedAt: nowIso,
    };
  }

  const nextWrong = base.wrongCount + 1;
  return {
    ...base,
    stage: base.stage > 0 ? Math.max(0, base.stage - 1) : 0,
    wrongCount: nextWrong,
    consecutiveExerciseCorrect: 0,
    needsForgetDrill: nextWrong >= 2 || base.stage <= 1,
    nextReviewAt: nowIso,
    lastReviewedAt: nowIso,
    updatedAt: nowIso,
  };
}

export function computeSrsDashboardStats(
  fullPool: readonly DeepVocabItem[],
  srsMap: VocabSrsMap,
  scope: VocabScopeFilter,
  hasFullVip: boolean,
  nowMs: number = Date.now()
): SrsDashboardStats {
  const scopedItems =
    scope === 'survival100'
      ? fullPool.filter((item) => item.isSurvival100).slice(0, 100)
      : fullPool;

  const unlockedInScope = scopedItems.filter((item) => hasFullVip || item.isFreePreview);
  const unlockedAll = fullPool.filter((item) => hasFullVip || item.isFreePreview);

  let masteredDeepTotal = 0;
  for (const item of fullPool) {
    if (isWordMasteredDeep(srsMap[item.hanzi])) {
      masteredDeepTotal += 1;
    }
  }

  let masteredDeepInScope = 0;
  const dueWords: DeepVocabItem[] = [];
  const forgetWords: DeepVocabItem[] = [];
  const unlearnedWords: DeepVocabItem[] = [];

  for (const item of unlockedInScope) {
    const rec = srsMap[item.hanzi];
    if (isWordMasteredDeep(rec)) {
      masteredDeepInScope += 1;
    }
    if (!rec || !rec.lastReviewedAt) {
      unlearnedWords.push(item);
    } else {
      if (isWordDueToday(rec, nowMs)) {
        dueWords.push(item);
      }
      if (isWordInForgetList(rec)) {
        forgetWords.push(item);
      }
    }
  }

  // Ensure forgetWords also captures unlocked words outside current filter if user looks at whole HSK 1 forget notebook
  const forgetSet = new Set(forgetWords.map((w) => w.hanzi));
  for (const item of unlockedAll) {
    if (forgetSet.has(item.hanzi)) continue;
    if (isWordInForgetList(srsMap[item.hanzi])) {
      forgetWords.push(item);
      forgetSet.add(item.hanzi);
    }
  }

  return {
    scopeTotal: scopedItems.length,
    unlockedTotal: unlockedInScope.length,
    masteredDeepTotal,
    masteredDeepInScope,
    dueTodayCount: dueWords.length,
    forgetListCount: forgetWords.length,
    unlearnedCount: unlearnedWords.length,
    dueWords,
    forgetWords,
    unlearnedWords,
  };
}

// ===========================================================================
// LOCALSTORAGE + SUPABASE `user_vocab_srs` SYNC
// ===========================================================================

function getLocalStorageKey(userId: string | null | undefined): string {
  return `${SRS_STORAGE_PREFIX}${userId ? userId : 'guest'}`;
}

function normalizeSrsRecord(raw: Record<string, unknown>): VocabSrsRecord | null {
  const hanziRaw =
    typeof raw.hanzi === 'string' && raw.hanzi.trim()
      ? raw.hanzi.trim()
      : typeof raw.vocabKey === 'string' && raw.vocabKey.trim()
      ? raw.vocabKey.trim()
      : typeof raw.vocab_key === 'string' && raw.vocab_key.trim()
      ? raw.vocab_key.trim()
      : '';
  if (!hanziRaw) return null;

  const rawStage = Number(raw.stage ?? 0);
  const stage = Number.isFinite(rawStage) ? Math.max(0, Math.min(5, Math.floor(rawStage))) : 0;
  const correctCount = Math.max(0, Math.floor(Number(raw.correctCount ?? raw.correct_count ?? 0) || 0));
  const wrongCount = Math.max(0, Math.floor(Number(raw.wrongCount ?? raw.wrong_count ?? 0) || 0));
  const consecutive = Math.max(
    0,
    Math.floor(Number(raw.consecutiveExerciseCorrect ?? raw.consecutive_correct ?? 0) || 0)
  );
  const nextReviewAt =
    typeof raw.nextReviewAt === 'string'
      ? raw.nextReviewAt
      : typeof raw.next_review_at === 'string'
      ? raw.next_review_at
      : new Date().toISOString();
  const lastReviewedAt =
    typeof raw.lastReviewedAt === 'string'
      ? raw.lastReviewedAt
      : typeof raw.last_reviewed_at === 'string'
      ? raw.last_reviewed_at
      : null;
  const updatedAt =
    typeof raw.updatedAt === 'string'
      ? raw.updatedAt
      : typeof raw.updated_at === 'string'
      ? raw.updated_at
      : new Date().toISOString();

  return {
    vocabKey: hanziRaw,
    hanzi: hanziRaw,
    stage,
    correctCount,
    wrongCount,
    consecutiveExerciseCorrect: consecutive,
    needsForgetDrill:
      typeof raw.needsForgetDrill === 'boolean'
        ? raw.needsForgetDrill
        : wrongCount >= 2 || (Boolean(lastReviewedAt) && stage === 0),
    nextReviewAt,
    lastReviewedAt,
    updatedAt,
  };
}

export function readLocalVocabSrs(userId: string | null | undefined): VocabSrsMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(getLocalStorageKey(userId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const map: VocabSrsMap = {};
    for (const [key, val] of Object.entries(parsed as Record<string, unknown>)) {
      if (!val || typeof val !== 'object') continue;
      const norm = normalizeSrsRecord({ ...(val as Record<string, unknown>), hanzi: key });
      if (norm) {
        map[norm.hanzi] = norm;
      }
    }
    return map;
  } catch {
    return {};
  }
}

export function writeLocalVocabSrs(
  userId: string | null | undefined,
  map: VocabSrsMap
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getLocalStorageKey(userId), JSON.stringify(map));
  } catch {
    // Ignore quota errors
  }
}

function mergeSrsMaps(localMap: VocabSrsMap, cloudMap: VocabSrsMap): VocabSrsMap {
  const merged: VocabSrsMap = { ...localMap };
  for (const [hanzi, cloudRec] of Object.entries(cloudMap)) {
    const localRec = merged[hanzi];
    if (!localRec) {
      merged[hanzi] = cloudRec;
      continue;
    }
    const cloudTime = new Date(cloudRec.updatedAt).getTime() || 0;
    const localTime = new Date(localRec.updatedAt).getTime() || 0;
    if (cloudTime > localTime) {
      merged[hanzi] = cloudRec;
    } else if (cloudTime === localTime) {
      merged[hanzi] = {
        ...cloudRec,
        consecutiveExerciseCorrect: Math.max(
          cloudRec.consecutiveExerciseCorrect,
          localRec.consecutiveExerciseCorrect
        ),
        needsForgetDrill: localRec.needsForgetDrill || cloudRec.needsForgetDrill,
      };
    }
  }
  return merged;
}

export async function loadUserVocabSrs(
  userId: string | null | undefined
): Promise<{ map: VocabSrsMap; cloudSynced: boolean }> {
  const localMap = readLocalVocabSrs(userId);
  const guestMap = userId ? readLocalVocabSrs(null) : {};
  const combinedLocal = mergeSrsMaps(guestMap, localMap);

  if (!userId) {
    return { map: localMap, cloudSynced: false };
  }

  const supabase = getBrowserSupabaseClient();
  if (!supabase) {
    return { map: combinedLocal, cloudSynced: false };
  }

  try {
    const { data, error } = await supabase
      .from('user_vocab_srs')
      .select('*')
      .eq('user_id', userId);

    if (error || !Array.isArray(data)) {
      return { map: combinedLocal, cloudSynced: false };
    }

    const cloudMap: VocabSrsMap = {};
    for (const row of data) {
      const parsed = normalizeSrsRecord(row as Record<string, unknown>);
      if (parsed) {
        cloudMap[parsed.hanzi] = parsed;
      }
    }
    const merged = mergeSrsMaps(combinedLocal, cloudMap);
    writeLocalVocabSrs(userId, merged);
    return { map: merged, cloudSynced: true };
  } catch {
    return { map: combinedLocal, cloudSynced: false };
  }
}

export async function persistVocabSrsRecords(
  userId: string | null | undefined,
  records: readonly VocabSrsRecord[],
  fullMap: VocabSrsMap
): Promise<boolean> {
  writeLocalVocabSrs(userId, fullMap);
  if (!userId || records.length === 0) return false;

  const supabase = getBrowserSupabaseClient();
  if (!supabase) return false;

  const payload = records.map((r) => ({
    user_id: userId,
    vocab_key: r.vocabKey,
    hanzi: r.hanzi,
    stage: r.stage,
    correct_count: r.correctCount,
    wrong_count: r.wrongCount,
    next_review_at: r.nextReviewAt,
    last_reviewed_at: r.lastReviewedAt,
    updated_at: r.updatedAt,
  }));

  try {
    const { error } = await supabase
      .from('user_vocab_srs')
      .upsert(payload, { onConflict: 'user_id,vocab_key' });

    if (!error) return true;

    // Fallback if schema uses hanzi as unique key without vocab_key
    const fallbackPayload = records.map((r) => ({
      user_id: userId,
      hanzi: r.hanzi,
      stage: r.stage,
      correct_count: r.correctCount,
      wrong_count: r.wrongCount,
      next_review_at: r.nextReviewAt,
      last_reviewed_at: r.lastReviewedAt,
      updated_at: r.updatedAt,
    }));

    const fallbackRes = await supabase
      .from('user_vocab_srs')
      .upsert(fallbackPayload, { onConflict: 'user_id,hanzi' });

    return !fallbackRes.error;
  } catch {
    return false;
  }
}

// ===========================================================================
// TONE-TRAP PINYIN DISTRACTOR & 4-FORMAT DETERMINISTIC EXERCISE ENGINE
// ===========================================================================

const VOWEL_TONE_GROUPS: readonly (readonly [string, string, string, string, string])[] = [
  ['a', 'ā', 'á', 'ǎ', 'à'],
  ['e', 'ē', 'é', 'ě', 'è'],
  ['i', 'ī', 'í', 'ǐ', 'ì'],
  ['o', 'ō', 'ó', 'ǒ', 'ò'],
  ['u', 'ū', 'ú', 'ǔ', 'ù'],
  ['ü', 'ǖ', 'ǘ', 'ǚ', 'ǜ'],
];

const CHAR_TO_TONE_INFO = new Map<
  string,
  { group: readonly [string, string, string, string, string]; tone: number }
>();

for (const group of VOWEL_TONE_GROUPS) {
  for (let tone = 0; tone < group.length; tone += 1) {
    CHAR_TO_TONE_INFO.set(group[tone], { group, tone });
  }
}

function mutateSyllableTone(syllable: string, targetTone: 1 | 2 | 3 | 4): string {
  const chars = Array.from(syllable);
  let foundVowel = false;

  const mutated = chars.map((ch) => {
    const info = CHAR_TO_TONE_INFO.get(ch);
    if (info && info.tone > 0) {
      foundVowel = true;
      return info.group[targetTone];
    }
    return ch;
  });

  if (foundVowel) return mutated.join('');

  // Neutral-tone syllable: apply tone on priority vowel (a > o > e > iu/ui > i > u > ü)
  const lower = syllable.toLowerCase();
  let targetIdx = -1;
  for (const priority of ['a', 'o', 'e']) {
    const idx = lower.indexOf(priority);
    if (idx !== -1) {
      targetIdx = idx;
      break;
    }
  }
  if (targetIdx === -1) {
    const iuIdx = lower.indexOf('iu');
    const uiIdx = lower.indexOf('ui');
    if (iuIdx !== -1) targetIdx = iuIdx + 1;
    else if (uiIdx !== -1) targetIdx = uiIdx + 1;
  }
  if (targetIdx === -1) {
    for (let i = 0; i < chars.length; i += 1) {
      if (CHAR_TO_TONE_INFO.has(chars[i].toLowerCase())) {
        targetIdx = i;
        break;
      }
    }
  }
  if (targetIdx !== -1) {
    const info = CHAR_TO_TONE_INFO.get(chars[targetIdx].toLowerCase());
    if (info) {
      chars[targetIdx] = info.group[targetTone];
    }
  }
  return chars.join('');
}

/**
 * Generates 3 same-spelling tone-trap distractors (e.g. mǎi -> mài / mái / māi).
 */
export function generatePinyinToneDistractors(targetPinyin: string): string[] {
  const cleanTarget = targetPinyin.trim();
  if (!cleanTarget) return [];

  const tokens = cleanTarget.split(/\s+/);
  const candidates = new Set<string>();
  const tones: Array<1 | 2 | 3 | 4> = [1, 2, 3, 4];

  // Try mutating syllable 0 through all 4 tones, then syllable 1 if multi-syllable
  for (let tokIdx = 0; tokIdx < tokens.length; tokIdx += 1) {
    for (const tone of tones) {
      const nextTokens = [...tokens];
      const mutatedTok = mutateSyllableTone(nextTokens[tokIdx], tone);
      if (mutatedTok !== nextTokens[tokIdx]) {
        nextTokens[tokIdx] = mutatedTok;
        const candidate = nextTokens.join(' ');
        if (candidate !== cleanTarget) {
          candidates.add(candidate);
        }
      }
    }
  }

  // Also mutate both syllables for 2-syllable words if still fewer than 3
  if (candidates.size < 3 && tokens.length >= 2) {
    for (const toneA of [2, 4, 1, 3] as const) {
      for (const toneB of [4, 2, 3, 1] as const) {
        const nextTokens = [...tokens];
        nextTokens[0] = mutateSyllableTone(nextTokens[0], toneA);
        nextTokens[1] = mutateSyllableTone(nextTokens[1], toneB);
        const candidate = nextTokens.join(' ');
        if (candidate !== cleanTarget) {
          candidates.add(candidate);
        }
        if (candidates.size >= 6) break;
      }
    }
  }

  return Array.from(candidates).slice(0, 3);
}

export function shuffleList<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pickDistractorWords(
  target: DeepVocabItem,
  sessionWords: readonly DeepVocabItem[],
  fullPool: readonly DeepVocabItem[],
  count: number = 3
): DeepVocabItem[] {
  const picked: DeepVocabItem[] = [];
  const usedHanzi = new Set<string>([target.hanzi]);

  const sameTopic = shuffleList(
    fullPool.filter((w) => w.topicId === target.topicId && w.hanzi !== target.hanzi)
  );
  const fromSession = shuffleList(sessionWords.filter((w) => w.hanzi !== target.hanzi));
  const fallbackPool = shuffleList(fullPool.filter((w) => w.hanzi !== target.hanzi));

  for (const candidate of [...fromSession, ...sameTopic, ...fallbackPool]) {
    if (usedHanzi.has(candidate.hanzi)) continue;
    usedHanzi.add(candidate.hanzi);
    picked.push(candidate);
    if (picked.length >= count) break;
  }
  return picked;
}

function buildListenChoiceQuestion(
  target: DeepVocabItem,
  sessionWords: readonly DeepVocabItem[],
  fullPool: readonly DeepVocabItem[],
  idx: number
): DeepQuizQuestion {
  const distractors = pickDistractorWords(target, sessionWords, fullPool, 3);
  const options = shuffleList([target, ...distractors]).map((w) => ({
    value: w.hanzi,
    label: w.hanzi,
    subLabel: w.meaning,
  }));

  return {
    id: `listen-${target.hanzi}-${idx}`,
    kind: 'listen_choice',
    vocabKey: target.hanzi,
    target,
    prompt: 'Nghe phát âm Bắc Kinh và chọn đúng chữ Hán + nghĩa tiếng Việt:',
    audioText: target.hanzi,
    options,
    correctValue: target.hanzi,
    explanation: `Đáp án là "${target.hanzi}" (${target.pinyin}) — ${target.meaning} (Hán Việt: ${target.hanViet}).`,
  };
}

function buildHanziPinyinQuestion(
  target: DeepVocabItem,
  sessionWords: readonly DeepVocabItem[],
  fullPool: readonly DeepVocabItem[],
  idx: number
): DeepQuizQuestion {
  const toneTraps = generatePinyinToneDistractors(target.pinyin);
  const optionPinyins: string[] = [target.pinyin];

  for (const trap of toneTraps) {
    if (!optionPinyins.includes(trap)) {
      optionPinyins.push(trap);
    }
    if (optionPinyins.length >= 4) break;
  }

  if (optionPinyins.length < 4) {
    const extraWords = pickDistractorWords(target, sessionWords, fullPool, 6);
    for (const w of extraWords) {
      if (w.pinyin && !optionPinyins.includes(w.pinyin)) {
        optionPinyins.push(w.pinyin);
      }
      if (optionPinyins.length >= 4) break;
    }
  }

  const options = shuffleList(optionPinyins).map((py) => ({
    value: py,
    label: py,
  }));

  return {
    id: `pinyin-${target.hanzi}-${idx}`,
    kind: 'hanzi_pinyin',
    vocabKey: target.hanzi,
    target,
    prompt: 'Nhìn chữ Hán dưới đây và chọn Pinyin đúng thanh điệu:',
    promptSub: target.hanzi,
    audioText: target.hanzi,
    options,
    correctValue: target.pinyin,
    explanation: `"${target.hanzi}" đọc chuẩn là "${target.pinyin}" (${target.meaning}).`,
  };
}

function buildClozeBlankQuestion(
  target: DeepVocabItem,
  sessionWords: readonly DeepVocabItem[],
  fullPool: readonly DeepVocabItem[],
  idx: number
): DeepQuizQuestion | null {
  if (!target.exampleHanzi || !target.exampleHanzi.includes(target.hanzi)) {
    return null;
  }

  const blankSentence = target.exampleHanzi.replace(target.hanzi, ' ____ ');
  const distractors = pickDistractorWords(target, sessionWords, fullPool, 3);
  const options = shuffleList([target, ...distractors]).map((w) => ({
    value: w.hanzi,
    label: w.hanzi,
    subLabel: w.pinyin,
  }));

  return {
    id: `cloze-${target.hanzi}-${idx}`,
    kind: 'cloze_blank',
    vocabKey: target.hanzi,
    target,
    prompt: 'Chọn từ thích hợp điền vào chỗ trống trong câu giao tiếp:',
    promptSub: blankSentence,
    audioText: target.exampleHanzi,
    options,
    correctValue: target.hanzi,
    explanation: `Câu đầy đủ: "${target.exampleHanzi}" (${target.exampleMeaning}).`,
  };
}

/**
 * Generates Step-2 reflex quiz questions cycling across formats 1, 2, 3,
 * plus 1–2 sets of 5-pair Touch Match cards (Format 4).
 */
export function buildSessionReflexDrills(
  sessionWords: readonly DeepVocabItem[],
  fullPool: readonly DeepVocabItem[]
): {
  questions: DeepQuizQuestion[];
  matchRounds: DeepVocabItem[][];
} {
  const cleanWords = sessionWords.filter((w) => Boolean(w.hanzi && w.pinyin));
  if (cleanWords.length === 0) {
    return { questions: [], matchRounds: [] };
  }

  const questions: DeepQuizQuestion[] = [];
  const kinds: DeepExerciseKind[] = ['listen_choice', 'hanzi_pinyin', 'cloze_blank'];

  cleanWords.forEach((word, index) => {
    const preferredKind = kinds[index % kinds.length];
    if (preferredKind === 'cloze_blank') {
      const cloze = buildClozeBlankQuestion(word, cleanWords, fullPool, index);
      if (cloze) {
        questions.push(cloze);
        return;
      }
    }
    if (preferredKind === 'hanzi_pinyin') {
      questions.push(buildHanziPinyinQuestion(word, cleanWords, fullPool, index));
      return;
    }
    questions.push(buildListenChoiceQuestion(word, cleanWords, fullPool, index));
  });

  // Build 5-pair touch match rounds from the session words (padded cleanly if < 5)
  const matchRounds: DeepVocabItem[][] = [];
  const shuffledForMatch = shuffleList(cleanWords);
  for (let i = 0; i < shuffledForMatch.length; i += 5) {
    let slice = shuffledForMatch.slice(i, i + 5);
    if (slice.length < 5 && cleanWords.length >= 5) {
      const used = new Set(slice.map((w) => w.hanzi));
      for (const extra of shuffledForMatch) {
        if (!used.has(extra.hanzi)) {
          slice.push(extra);
          used.add(extra.hanzi);
        }
        if (slice.length >= 5) break;
      }
    }
    if (slice.length >= 3) {
      matchRounds.push(slice);
    }
  }

  return {
    questions: shuffleList(questions),
    matchRounds,
  };
}

/**
 * Generates a customizable 10 / 20 / 30 question Mixed HSK 1 Reflex Exam
 * combining the 3 interactive vocab quiz formats + Supabase `hsk_questions` (HSK 1).
 */
export function buildMixedHsk1ReflexExam(
  count: 10 | 20 | 30,
  vocabPool: readonly DeepVocabItem[],
  hskBankQuestions: readonly HskQuestionRecord[] = []
): MixedReflexQuestion[] {
  const usableVocab = shuffleList(vocabPool.filter((w) => Boolean(w.hanzi && w.pinyin)));
  const hsk1Bank = shuffleList(
    hskBankQuestions.filter((q) => Number(q.hsk_level || 1) === 1 && q.options.length >= 2)
  );

  const items: MixedReflexQuestion[] = [];
  const maxBankQuota = Math.min(hsk1Bank.length, Math.max(2, Math.floor(count * 0.25)));

  for (let i = 0; i < maxBankQuota; i += 1) {
    const q = hsk1Bank[i];
    const kindLabel =
      q.question_type === 'listening'
        ? 'Nghe hiểu HSK 1'
        : q.question_type === 'grammar'
        ? 'Ngữ pháp HSK 1'
        : 'Từ vựng HSK 1';
    items.push({
      id: `bank-${q.id}-${i}`,
      source: 'hsk_bank',
      kindLabel,
      prompt: q.question_text,
      questionType: q.question_type,
      audioText: q.audio_text ?? undefined,
      audioPinyin: q.audio_pinyin ?? undefined,
      audioMeaning: q.audio_meaning ?? undefined,
      options: shuffleList(q.options).map((opt) => ({ value: opt, label: opt })),
      correctValue: q.correct_answer,
      explanation: q.explanation || `Đáp án đúng là: ${q.correct_answer}.`,
    });
  }

  const kinds: DeepExerciseKind[] = ['listen_choice', 'hanzi_pinyin', 'cloze_blank'];
  let idx = 0;
  while (items.length < count && usableVocab.length > 0) {
    const word = usableVocab[idx % usableVocab.length];
    const kind = kinds[idx % kinds.length];
    idx += 1;

    let drill: DeepQuizQuestion | null = null;
    if (kind === 'cloze_blank') {
      drill = buildClozeBlankQuestion(word, usableVocab, vocabPool, idx);
    }
    if (!drill && kind === 'hanzi_pinyin') {
      drill = buildHanziPinyinQuestion(word, usableVocab, vocabPool, idx);
    }
    if (!drill) {
      drill = buildListenChoiceQuestion(word, usableVocab, vocabPool, idx);
    }

    const kindLabel =
      drill.kind === 'listen_choice'
        ? 'Nghe → Chọn chữ & nghĩa'
        : drill.kind === 'hanzi_pinyin'
        ? 'Nhìn chữ → Chọn Pinyin'
        : 'Điền từ vào chỗ trống';

    items.push({
      id: `mix-${drill.id}-${items.length}`,
      source: 'vocab_drill',
      kindLabel,
      vocabKey: drill.vocabKey,
      target: drill.target,
      prompt: drill.prompt,
      promptSub: drill.promptSub,
      hanziDisplay: drill.kind === 'hanzi_pinyin' ? drill.target.hanzi : undefined,
      audioText: drill.audioText,
      options: drill.options,
      correctValue: drill.correctValue,
      explanation: drill.explanation,
    });
  }

  return shuffleList(items).slice(0, count);
}
