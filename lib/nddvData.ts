import { getBrowserSupabaseClient } from '@/lib/supabase';
import { shuffleList } from '@/lib/hsk1SrsEngine';
import { NDDV_DAILY_AI_LIMIT } from '@/lib/nddvPricing';

export type NddvHskLevel = 1 | 2 | 3;
export type NddvPillar = 'nghe' | 'doc' | 'dich' | 'viet';
export type NddvExerciseType =
  | 'speaking_audio'
  | 'type_pinyin'
  | 'type_hanzi'
  | 'zh_to_vi'
  | 'vi_to_zh'
  | 'reverse_recall'
  | 'reverse_pair';

export interface NddvContextOption {
  slug: string;
  label: string;
}

export const NDDV_CONTEXT_OPTIONS: readonly NddvContextOption[] = [
  { slug: 'all', label: 'Tất cả' },
  { slug: 'doi-song', label: 'Đời sống' },
  { slug: 'hoc-tap', label: 'Học tập' },
  { slug: 'phuc-vu', label: 'Phục vụ' },
  { slug: 'mua-sam', label: 'Mua sắm' },
  { slug: 'di-lai', label: 'Đi lại' },
  { slug: 'cong-xuong', label: 'Công xưởng' },
  { slug: 'bao-tri', label: 'Bảo trì' },
  { slug: 'van-phong', label: 'Văn phòng' },
  { slug: 'thuong-luong', label: 'Thương lượng' },
] as const;

export const NDDV_CONTEXT_LABEL_MAP = new Map(
  NDDV_CONTEXT_OPTIONS.map((c) => [c.slug, c.label])
);

export const NDDV_PILLAR_META: Record<
  NddvPillar,
  { code: string; title: string; subtitle: string }
> = {
  nghe: { code: 'N', title: 'Nghe (kèm phản xạ Nói)', subtitle: 'Nghe Bắc Kinh & đọc chuẩn thanh điệu' },
  doc: { code: 'Đ', title: 'Đọc (Nhận mặt & Đảo từ)', subtitle: 'Truy hồi ngược nghĩa & phân biệt cặp đảo chữ' },
  dich: { code: 'D', title: 'Dịch (2 đầu Trung ↔ Việt)', subtitle: 'Trung → Việt nhanh & xếp thẻ/gõ Việt → Trung' },
  viet: { code: 'V', title: 'Viết (Gõ Pinyin & Chữ Hán)', subtitle: 'Chuẩn thanh điệu Pinyin & gõ chính xác chữ Hán' },
};

export interface NddvExercise {
  id: string;
  hsk_level: NddvHskLevel;
  context_tag: string;
  pillar: NddvPillar;
  exercise_type: NddvExerciseType;
  hanzi: string;
  pinyin: string;
  han_viet: string;
  meaning_vi: string;
  prompt_vi: string;
  keywords_vi: string[];
  tile_tokens: string[];
  reverse_pair_hanzi: string;
  reverse_pair_pinyin: string;
  reverse_pair_meaning: string;
  distractor_options: string[];
  grammar_note: string;
  is_free_sample: boolean;
  sort_order: number;
}

export interface UserNddvMastery {
  nghe_correct: number;
  nghe_total: number;
  doc_correct: number;
  doc_total: number;
  dich_correct: number;
  dich_total: number;
  viet_correct: number;
  viet_total: number;
  ai_quota_date: string;
  ai_quota_used: number;
  updated_at: string;
}

export interface UserNddvAttempt {
  exercise_id: string;
  hsk_level: NddvHskLevel;
  pillar: NddvPillar;
  exercise_type: NddvExerciseType;
  is_correct: boolean;
  user_answer: string;
  score: number;
  ai_feedback?: string;
  created_at: string;
}

export interface GuideVideoRecord {
  id: string;
  slug: string;
  title: string;
  description: string;
  video_url: string;
  duration_label: string;
  summary_steps: string[];
  target_route: string;
  order_index: number;
  is_active: boolean;
}

const MASTERY_STORAGE_KEY_PREFIX = 'hns_nddv_mastery_v1_';
const ATTEMPTS_STORAGE_KEY_PREFIX = 'hns_nddv_attempts_v1_';

export function getTodayQuotaDateKey(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function createEmptyMastery(): UserNddvMastery {
  return {
    nghe_correct: 0,
    nghe_total: 0,
    doc_correct: 0,
    doc_total: 0,
    dich_correct: 0,
    dich_total: 0,
    viet_correct: 0,
    viet_total: 0,
    ai_quota_date: getTodayQuotaDateKey(),
    ai_quota_used: 0,
    updated_at: new Date().toISOString(),
  };
}

export function getEffectiveAiQuotaUsed(mastery: UserNddvMastery): number {
  const today = getTodayQuotaDateKey();
  return mastery.ai_quota_date === today ? Math.max(0, mastery.ai_quota_used) : 0;
}

export function getRemainingAiQuota(mastery: UserNddvMastery): number {
  return Math.max(0, NDDV_DAILY_AI_LIMIT - getEffectiveAiQuotaUsed(mastery));
}

export function getPillarPercent(mastery: UserNddvMastery, pillar: NddvPillar): number {
  const correct = mastery[`${pillar}_correct`];
  const total = mastery[`${pillar}_total`];
  if (total <= 0) return 0;
  return Math.min(100, Math.round((correct / total) * 100));
}

export function getMasteryTierLabel(percent: number): {
  label: string;
  tone: 'low' | 'mid' | 'pass' | 'high';
} {
  if (percent >= 90) return { label: 'Thành thạo (≥90%)', tone: 'high' };
  if (percent >= 75) return { label: 'Đạt chuẩn NDĐV (≥75%)', tone: 'pass' };
  if (percent >= 50) return { label: 'Đang vào guồng (50–74%)', tone: 'mid' };
  return { label: 'Mới làm quen (<50%)', tone: 'low' };
}

export function diagnoseNddvPillars(mastery: UserNddvMastery): {
  strongest: { pillar: NddvPillar; percent: number };
  weakest: { pillar: NddvPillar; percent: number };
  rankedAsc: { pillar: NddvPillar; percent: number; total: number }[];
} {
  const pillars: NddvPillar[] = ['nghe', 'doc', 'dich', 'viet'];
  const stats = pillars.map((pillar) => ({
    pillar,
    percent: getPillarPercent(mastery, pillar),
    total: mastery[`${pillar}_total`],
  }));
  const rankedAsc = [...stats].sort((a, b) => {
    if (a.percent !== b.percent) return a.percent - b.percent;
    return a.total - b.total;
  });
  const weakest = rankedAsc[0];
  const strongest = [...stats].sort((a, b) => {
    if (b.percent !== a.percent) return b.percent - a.percent;
    return b.total - a.total;
  })[0];
  return { strongest, weakest, rankedAsc };
}

// =====================================================================
// SMART 0đ DETERMINISTIC GRADERS (PINYIN / HANZI / ZH->VI / VI->ZH)
// =====================================================================

const TONE_CHAR_MAP: Record<string, { base: string; tone: 1 | 2 | 3 | 4 }> = {
  ā: { base: 'a', tone: 1 }, á: { base: 'a', tone: 2 }, ǎ: { base: 'a', tone: 3 }, à: { base: 'a', tone: 4 },
  ē: { base: 'e', tone: 1 }, é: { base: 'e', tone: 2 }, ě: { base: 'e', tone: 3 }, è: { base: 'e', tone: 4 },
  ī: { base: 'i', tone: 1 }, í: { base: 'i', tone: 2 }, ǐ: { base: 'i', tone: 3 }, ì: { base: 'i', tone: 4 },
  ō: { base: 'o', tone: 1 }, ó: { base: 'o', tone: 2 }, ǒ: { base: 'o', tone: 3 }, ò: { base: 'o', tone: 4 },
  ū: { base: 'u', tone: 1 }, ú: { base: 'u', tone: 2 }, ǔ: { base: 'u', tone: 3 }, ù: { base: 'u', tone: 4 },
  ǖ: { base: 'v', tone: 1 }, ǘ: { base: 'v', tone: 2 }, ǚ: { base: 'v', tone: 3 }, ǜ: { base: 'v', tone: 4 },
  ü: { base: 'v', tone: 1 as 1 }, // handled specially below
};

interface ParsedSyllable {
  raw: string;
  base: string;
  tone: 0 | 1 | 2 | 3 | 4 | 5;
}

function normalizeCharToBaseAndTone(ch: string): { base: string; tone: 0 | 1 | 2 | 3 | 4 } {
  if (ch === 'ü') return { base: 'v', tone: 0 };
  const entry = TONE_CHAR_MAP[ch];
  if (entry) return { base: entry.base, tone: entry.tone };
  return { base: ch, tone: 0 };
}

const PINYIN_SYLLABLE_REGEX =
  /^(?:zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?(?:iang|iong|uang|ueng|iao|ian|uan|van|uai|ang|eng|ing|ong|ai|ei|ui|ao|ou|iu|ie|ve|ue|ia|ua|uo|an|en|in|un|vn|er|a|o|e|i|u|v)(?:ng(?![aeiouv])|n(?![aeiouv])|r(?![aeiouv]))?/i;

function splitWordByToneAndPinyin(rawToken: string): ParsedSyllable[] {
  const cleaned = rawToken
    .toLowerCase()
    .replace(/u:/g, 'v')
    .replace(/[^a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü0-5]/g, '');
  if (!cleaned) return [];

  // First split right after any tone digit (e.g., "nv3er2" -> ["nv3", "er2"], "xie4xie5" -> ["xie4", "xie5"])
  const digitParts = cleaned
    .replace(/([0-5])(?=[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü])/g, '$1 ')
    .split(' ')
    .filter(Boolean);

  const out: ParsedSyllable[] = [];
  for (const part of digitParts) {
    const trailingDigit = part.match(/([0-5]+)$/);
    const explicitDigit = trailingDigit ? Number(trailingDigit[1].slice(-1)) : 0;
    const explicitTone: 0 | 1 | 2 | 3 | 4 | 5 = trailingDigit
      ? explicitDigit === 0 || explicitDigit === 5
        ? 5
        : (explicitDigit as 1 | 2 | 3 | 4)
      : 0;
    const body = trailingDigit ? part.slice(0, -trailingDigit[1].length) : part;
    if (!body) continue;

    // Build parallel base string & per-char tones
    let baseAll = '';
    const charTones: (0 | 1 | 2 | 3 | 4)[] = [];
    for (const ch of body) {
      const { base, tone } = normalizeCharToBaseAndTone(ch);
      baseAll += base;
      charTones.push(tone);
    }

    // Split compound Pinyin words (e.g. "nǚér" -> ["nǚ", "ér"], "xièxie" -> ["xiè", "xie"])
    let cursor = 0;
    const subParts: { base: string; tone: 0 | 1 | 2 | 3 | 4 | 5 }[] = [];
    while (cursor < baseAll.length) {
      const slice = baseAll.slice(cursor);
      const match = slice.match(PINYIN_SYLLABLE_REGEX);
      if (!match || match[0].length === 0) {
        // Fallback: take rest as single syllable
        let t: 0 | 1 | 2 | 3 | 4 | 5 = 0;
        for (let k = cursor; k < charTones.length; k += 1) {
          if (charTones[k] > 0) { t = charTones[k]; break; }
        }
        subParts.push({ base: slice, tone: t });
        break;
      }
      let len = match[0].length;
      // Never swallow two tone-marked vowels in one syllable (e.g. "nǚér" must split as "nǚ" + "ér", not "nver")
      let firstToneIdx = -1;
      for (let k = cursor; k < cursor + len; k += 1) {
        if (charTones[k] > 0) {
          if (firstToneIdx === -1) {
            firstToneIdx = k;
          } else {
            len = k - cursor;
            break;
          }
        }
      }
      let t: 0 | 1 | 2 | 3 | 4 | 5 = 0;
      for (let k = cursor; k < cursor + len; k += 1) {
        if (charTones[k] > 0) { t = charTones[k]; break; }
      }
      subParts.push({ base: baseAll.slice(cursor, cursor + len), tone: t });
      cursor += len;
    }

    // Apply trailing explicit tone digit to the last sub-part if it had no tone mark
    if (explicitTone > 0 && subParts.length > 0 && subParts[subParts.length - 1].tone === 0) {
      subParts[subParts.length - 1].tone = explicitTone;
    }

    for (const sp of subParts) {
      let normalizedBase = sp.base.replace(/[0-5]/g, '');
      // Normalize j/q/x/y + u -> j/q/x/y + v so nv / nü / ju / jv match consistently
      if (/^[jqxy]u/.test(normalizedBase)) {
        normalizedBase = normalizedBase[0] + 'v' + normalizedBase.slice(2);
      }
      if (normalizedBase) {
        const displayRaw =
          subParts.length === 1 && digitParts.length === 1
            ? rawToken
            : sp.tone > 0 && sp.tone <= 4
              ? `${normalizedBase}${sp.tone}`
              : normalizedBase;
        out.push({ raw: displayRaw, base: normalizedBase, tone: sp.tone });
      }
    }
  }
  return out;
}

function tokenizePinyinPhrase(input: string): ParsedSyllable[] {
  const normalized = input
    .trim()
    .toLowerCase()
    .replace(/[，。！？；：、“”‘’（）().,!?;:'"`\-—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!normalized) return [];
  const tokens: ParsedSyllable[] = [];
  for (const part of normalized.split(' ')) {
    tokens.push(...splitWordByToneAndPinyin(part));
  }
  return tokens;
}

export interface PinyinGradeResult {
  status: 'correct' | 'tone_mismatch' | 'incorrect';
  score: number;
  message: string;
  syllableFeedback: {
    expected: string;
    actual: string;
    status: 'ok' | 'tone' | 'wrong';
  }[];
}

export function gradePinyinInput(userInput: string, targetPinyin: string): PinyinGradeResult {
  const targetTokens = tokenizePinyinPhrase(targetPinyin);
  const userTokens = tokenizePinyinPhrase(userInput);

  if (targetTokens.length === 0) {
    return { status: 'correct', score: 100, message: 'Đã ghi nhận đáp án.', syllableFeedback: [] };
  }

  if (userTokens.length === 0) {
    return {
      status: 'incorrect',
      score: 0,
      message: 'Bạn chưa nhập Pinyin. Hãy gõ có dấu hoặc kèm số (vd: ni3 hao3).',
      syllableFeedback: targetTokens.map((t) => ({ expected: t.raw, actual: '—', status: 'wrong' })),
    };
  }

  const targetConcatBase = targetTokens.map((t) => t.base).join('');
  const userConcatBase = userTokens.map((t) => t.base).join('');

  if (targetTokens.length === userTokens.length) {
    let okCount = 0;
    let toneMismatchCount = 0;
    const syllableFeedback: PinyinGradeResult['syllableFeedback'] = [];

    for (let i = 0; i < targetTokens.length; i += 1) {
      const exp = targetTokens[i];
      const act = userTokens[i];
      if (exp.base === act.base) {
        const expectedNeutral = exp.tone === 0 || exp.tone === 5;
        const actualNeutral = act.tone === 0 || act.tone === 5;
        if (exp.tone === act.tone || (expectedNeutral && actualNeutral)) {
          okCount += 1;
          syllableFeedback.push({ expected: exp.raw, actual: act.raw, status: 'ok' });
        } else {
          toneMismatchCount += 1;
          syllableFeedback.push({ expected: exp.raw, actual: act.raw, status: 'tone' });
        }
      } else {
        syllableFeedback.push({ expected: exp.raw, actual: act.raw, status: 'wrong' });
      }
    }

    if (okCount === targetTokens.length) {
      return {
        status: 'correct',
        score: 100,
        message: 'Chính xác tuyệt đối cả âm tiết lẫn thanh điệu!',
        syllableFeedback,
      };
    }

    if (okCount + toneMismatchCount === targetTokens.length) {
      const wrongTones = syllableFeedback
        .filter((s) => s.status === 'tone')
        .map((s) => `"${s.actual}" → chuẩn "${s.expected}"`)
        .join(', ');
      return {
        status: 'tone_mismatch',
        score: Math.max(55, Math.round((okCount / targetTokens.length) * 85)),
        message: `Đúng chữ nhưng lệch/thiếu thanh điệu ở: ${wrongTones}.`,
        syllableFeedback,
      };
    }

    const score = Math.round(((okCount + toneMismatchCount * 0.5) / targetTokens.length) * 100);
    return {
      status: 'incorrect',
      score,
      message: `Còn lệch âm tiết. Đáp án chuẩn: ${targetPinyin}.`,
      syllableFeedback,
    };
  }

  // Spaceless fallback check
  if (userConcatBase === targetConcatBase) {
    const userTones = userTokens.map((t) => (t.tone === 0 ? '' : t.tone === 5 ? '5' : String(t.tone))).join('');
    const targetToneDigits = targetTokens.map((t) => (t.tone === 0 ? '' : t.tone === 5 ? '5' : String(t.tone))).join('');
    if (userTones && userTones === targetToneDigits) {
      return {
        status: 'correct',
        score: 100,
        message: 'Chính xác! (Đã chấp nhận gõ liền và số thanh điệu).',
        syllableFeedback: targetTokens.map((t) => ({ expected: t.raw, actual: t.raw, status: 'ok' })),
      };
    }
    return {
      status: 'tone_mismatch',
      score: 65,
      message: `Đúng chữ "${targetConcatBase}" nhưng hãy tách âm và gắn đủ thanh điệu: ${targetPinyin}.`,
      syllableFeedback: targetTokens.map((t) => ({ expected: t.raw, actual: '?', status: 'tone' })),
    };
  }

  return {
    status: 'incorrect',
    score: 0,
    message: `Chưa khớp (${userTokens.length}/${targetTokens.length} âm tiết). Đáp án chuẩn: ${targetPinyin}.`,
    syllableFeedback: targetTokens.map((t, i) => ({
      expected: t.raw,
      actual: userTokens[i]?.raw ?? '—',
      status: userTokens[i]?.base === t.base ? 'tone' : 'wrong',
    })),
  };
}

export function normalizeHanziForCompare(input: string): string {
  return input
    .trim()
    .replace(/[\s\u3000，。！？；：、“”‘’（）()《》〈〉【】\[\].,!?;:'"\-—…·]/g, '');
}

export interface HanziGradeResult {
  status: 'correct' | 'incorrect';
  score: number;
  message: string;
  charDiffs: { char: string; expected: string; ok: boolean; missing?: boolean }[];
}

export function gradeHanziInput(userInput: string, targetHanzi: string): HanziGradeResult {
  const cleanUser = normalizeHanziForCompare(userInput);
  const cleanTarget = normalizeHanziForCompare(targetHanzi);

  if (!cleanTarget) {
    return { status: 'correct', score: 100, message: 'Đã ghi nhận.', charDiffs: [] };
  }

  const targetChars = Array.from(cleanTarget);
  const userChars = Array.from(cleanUser);

  if (cleanUser === cleanTarget) {
    return {
      status: 'correct',
      score: 100,
      message: 'Chuẩn xác từng chữ Hán!',
      charDiffs: targetChars.map((ch) => ({ char: ch, expected: ch, ok: true })),
    };
  }

  let matchCount = 0;
  const maxLen = Math.max(targetChars.length, userChars.length);
  const charDiffs: HanziGradeResult['charDiffs'] = [];
  for (let i = 0; i < maxLen; i += 1) {
    const exp = targetChars[i] ?? '';
    const act = userChars[i] ?? '';
    const ok = Boolean(exp && act && exp === act);
    if (ok) matchCount += 1;
    charDiffs.push({
      char: act || '□',
      expected: exp || '(dư)',
      ok,
      missing: Boolean(exp && !act),
    });
  }

  const score = Math.round((matchCount / targetChars.length) * 100);
  return {
    status: 'incorrect',
    score,
    message:
      cleanUser.length === 0
        ? `Bạn chưa nhập chữ Hán. Đáp án chuẩn: ${targetHanzi}`
        : `Đúng ${matchCount}/${targetChars.length} ký tự. Hãy sửa chữ được tô hổ phách bên dưới.`,
    charDiffs,
  };
}

function stripVietnameseDiacritics(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[.,!?;:"'()\-—/]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface KeywordGradeResult {
  status: 'correct' | 'incorrect';
  score: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  message: string;
}

export function gradeZhToViKeywords(
  userInput: string,
  keywords: readonly string[],
  meaningVi: string
): KeywordGradeResult {
  const cleanUser = stripVietnameseDiacritics(userInput);
  if (!cleanUser) {
    return {
      status: 'incorrect',
      score: 0,
      matchedKeywords: [],
      missingKeywords: [...keywords],
      message: 'Hãy gõ nghĩa tiếng Việt trước khi chấm.',
    };
  }

  const cleanMeaning = stripVietnameseDiacritics(meaningVi);
  if (cleanUser === cleanMeaning) {
    return {
      status: 'correct',
      score: 100,
      matchedKeywords: [...keywords],
      missingKeywords: [],
      message: 'Dịch rất sát nghĩa!',
    };
  }

  const effectiveKeywords = keywords.length > 0 ? keywords : meaningVi.split(/[;,/]/).map((s) => s.trim()).filter(Boolean);
  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];

  for (const kw of effectiveKeywords) {
    const cleanKw = stripVietnameseDiacritics(kw);
    if (!cleanKw) continue;
    if (cleanUser.includes(cleanKw)) {
      matchedKeywords.push(kw);
    } else {
      missingKeywords.push(kw);
    }
  }

  const ratio = effectiveKeywords.length > 0 ? matchedKeywords.length / effectiveKeywords.length : 0;
  const isPass = ratio >= 0.6 || (cleanMeaning.length >= 4 && cleanUser.includes(cleanMeaning));
  const score = isPass ? Math.max(75, Math.round(ratio * 100)) : Math.round(ratio * 100);

  return {
    status: isPass ? 'correct' : 'incorrect',
    score,
    matchedKeywords,
    missingKeywords,
    message: isPass
      ? `Đạt ý chính (${matchedKeywords.join(', ')}). Tham khảo chuẩn: "${meaningVi}".`
      : `Còn thiếu ý cốt lõi (${missingKeywords.join(', ')}). Tham khảo chuẩn: "${meaningVi}".`,
  };
}

// =====================================================================
// ADAPTIVE 60 / 25 / 15 SESSION BUILDER
// =====================================================================

export function buildAdaptiveNddvSession(
  pool: readonly NddvExercise[],
  mastery: UserNddvMastery,
  wrongIds: ReadonlySet<string>,
  size = 10
): NddvExercise[] {
  if (pool.length === 0) return [];
  if (pool.length <= size) return shuffleList(pool);

  const { rankedAsc } = diagnoseNddvPillars(mastery);
  const weakPillar = rankedAsc[0].pillar;
  const midPillars = new Set<NddvPillar>([rankedAsc[1].pillar, rankedAsc[2].pillar]);
  const strongPillar = rankedAsc[3].pillar;

  const weakTargetCount = Math.round(size * 0.6); // 6 of 10
  const midTargetCount = Math.round(size * 0.25); // 2-3 of 10
  const strongTargetCount = Math.max(1, size - weakTargetCount - midTargetCount); // 1-2 of 10

  const pickedIds = new Set<string>();
  const picked: NddvExercise[] = [];

  const take = (candidates: NddvExercise[], count: number) => {
    for (const item of shuffleList(candidates)) {
      if (picked.length >= size || count <= 0) break;
      if (pickedIds.has(item.id)) continue;
      pickedIds.add(item.id);
      picked.push(item);
      count -= 1;
    }
  };

  // 60%: Weakest pillar + previously wrong attempts
  const wrongPool = pool.filter((x) => wrongIds.has(x.id));
  const weakPool = pool.filter((x) => x.pillar === weakPillar);
  take(wrongPool, Math.min(3, weakTargetCount));
  take(weakPool, weakTargetCount - picked.length);

  // 25%: Middle pillars
  const midPool = pool.filter((x) => midPillars.has(x.pillar));
  take(midPool, midTargetCount);

  // 15%: Strongest pillar (keep rhythm & confidence)
  const strongPool = pool.filter((x) => x.pillar === strongPillar);
  take(strongPool, strongTargetCount);

  // Fill any remainder cleanly
  if (picked.length < size) {
    take([...pool], size - picked.length);
  }

  return shuffleList(picked);
}

// =====================================================================
// BUILT-IN HSK 1-3 (3.0) NDĐV EXERCISE BANK (48+ REAL-WORLD ITEMS)
// =====================================================================

export const DEFAULT_NDDV_EXERCISES: NddvExercise[] = [
  // ---------- HSK 1 (3.0) ----------
  {
    id: 'nddv-h1-1',
    hsk_level: 1,
    context_tag: 'doi-song',
    pillar: 'nghe',
    exercise_type: 'speaking_audio',
    hanzi: '您好，请问怎么走？',
    pinyin: 'Nín hǎo, qǐngwèn zěnme zǒu?',
    han_viet: 'Nâm hảo, thỉnh vấn chẩm ma tẩu',
    meaning_vi: 'Chào anh/chị, xin hỏi đi đường nào ạ?',
    prompt_vi: 'Bấm nghe mẫu rồi thu âm đọc lại lịch sự dùng 您 (nín) và 请问.',
    keywords_vi: ['chào', 'xin hỏi', 'đi'],
    tile_tokens: [],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: [],
    grammar_note: 'Dùng 您 (nín) thay 你 khi hỏi người lớn tuổi hoặc người lạ.',
    is_free_sample: true,
    sort_order: 1,
  },
  {
    id: 'nddv-h1-2',
    hsk_level: 1,
    context_tag: 'doi-song',
    pillar: 'viet',
    exercise_type: 'type_pinyin',
    hanzi: '谢谢您',
    pinyin: 'xièxie nín',
    han_viet: 'tạ tạ nâm',
    meaning_vi: 'cảm ơn ông/bà/anh/chị',
    prompt_vi: 'Nghe giọng Bắc Kinh và gõ đúng Pinyin (chấp nhận dấu hoặc số thanh điệu):',
    keywords_vi: ['cảm ơn'],
    tile_tokens: [],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: [],
    grammar_note: 'Chữ 谢 thứ hai đọc thanh nhẹ (xie), chữ 您 có âm mũi cuối -n.',
    is_free_sample: true,
    sort_order: 2,
  },
  {
    id: 'nddv-h1-3',
    hsk_level: 1,
    context_tag: 'mua-sam',
    pillar: 'viet',
    exercise_type: 'type_hanzi',
    hanzi: '多少钱',
    pinyin: 'duōshao qián',
    han_viet: 'đa thiểu tiền',
    meaning_vi: 'bao nhiêu tiền',
    prompt_vi: 'Gõ chữ Hán cho câu hỏi giá cửa miệng:',
    keywords_vi: ['bao nhiêu', 'tiền'],
    tile_tokens: [],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: [],
    grammar_note: 'Cụm hỏi giá dùng 多少钱 (duōshao qián) đặt cuối câu.',
    is_free_sample: true,
    sort_order: 3,
  },
  {
    id: 'nddv-h1-4',
    hsk_level: 1,
    context_tag: 'phuc-vu',
    pillar: 'dich',
    exercise_type: 'zh_to_vi',
    hanzi: '我想喝一杯热茶。',
    pinyin: 'Wǒ xiǎng hē yì bēi rè chá.',
    han_viet: 'Ngã tưởng hát nhất bôi nhiệt trà',
    meaning_vi: 'Tôi muốn uống một cốc trà nóng.',
    prompt_vi: 'Dịch nhanh câu sau sang tiếng Việt tự nhiên:',
    keywords_vi: ['muốn', 'uống', 'trà', 'nóng'],
    tile_tokens: [],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: [],
    grammar_note: 'Cấu trúc 想 + động từ = muốn làm gì; 杯 là lượng từ cho cốc/ly.',
    is_free_sample: true,
    sort_order: 4,
  },
  {
    id: 'nddv-h1-5',
    hsk_level: 1,
    context_tag: 'doi-song',
    pillar: 'dich',
    exercise_type: 'vi_to_zh',
    hanzi: '今天天气很好',
    pinyin: 'Jīntiān tiānqì hěn hǎo',
    han_viet: 'Kim thiên thiên khí ngận hảo',
    meaning_vi: 'Hôm nay thời tiết rất đẹp.',
    prompt_vi: 'Xếp thẻ từ hoặc gõ câu tiếng Trung đúng trật tự:',
    keywords_vi: ['hôm nay', 'thời tiết', 'đẹp'],
    tile_tokens: ['今天', '天气', '很', '好'],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: ['不', '明天'],
    grammar_note: 'Tính từ vị ngữ tiếng Trung đi kèm 很, không thêm 是.',
    is_free_sample: true,
    sort_order: 5,
  },
  {
    id: 'nddv-h1-6',
    hsk_level: 1,
    context_tag: 'doi-song',
    pillar: 'doc',
    exercise_type: 'reverse_pair',
    hanzi: '牛奶',
    pinyin: 'niúnǎi',
    han_viet: 'ngưu nãi',
    meaning_vi: 'sữa bò',
    prompt_vi: 'Chọn đúng từ khớp câu: "Sáng nào tôi cũng uống một cốc ___." (sữa bò)',
    keywords_vi: ['sữa bò'],
    tile_tokens: [],
    reverse_pair_hanzi: '奶牛',
    reverse_pair_pinyin: 'nǎiniú',
    reverse_pair_meaning: 'con bò sữa',
    distractor_options: [],
    grammar_note: 'Danh từ chính đứng sau: 牛奶 (sữa của bò) ≠ 奶牛 (bò cho sữa).',
    is_free_sample: true,
    sort_order: 6,
  },
  {
    id: 'nddv-h1-7',
    hsk_level: 1,
    context_tag: 'doi-song',
    pillar: 'doc',
    exercise_type: 'reverse_pair',
    hanzi: '牙刷',
    pinyin: 'yáshuā',
    han_viet: 'nha xoát',
    meaning_vi: 'bàn chải đánh răng',
    prompt_vi: 'Chọn đúng từ khớp câu: "Tôi mua một chiếc ___ mới." (bàn chải đánh răng)',
    keywords_vi: ['bàn chải'],
    tile_tokens: [],
    reverse_pair_hanzi: '刷牙',
    reverse_pair_pinyin: 'shuāyá',
    reverse_pair_meaning: 'đánh răng (động từ)',
    distractor_options: [],
    grammar_note: '牙刷 là đồ vật (bàn chải); 刷牙 là hành động (đánh răng).',
    is_free_sample: false,
    sort_order: 7,
  },
  {
    id: 'nddv-h1-8',
    hsk_level: 1,
    context_tag: 'di-lai',
    pillar: 'doc',
    exercise_type: 'reverse_pair',
    hanzi: '上车',
    pinyin: 'shàngchē',
    han_viet: 'thượng xa',
    meaning_vi: 'lên xe (động từ)',
    prompt_vi: 'Chọn đúng từ khớp câu: "Trời sắp mưa rồi, mau ___ đi!" (lên xe)',
    keywords_vi: ['lên xe'],
    tile_tokens: [],
    reverse_pair_hanzi: '车上',
    reverse_pair_pinyin: 'chēshàng',
    reverse_pair_meaning: 'ở trên xe (vị trí)',
    distractor_options: [],
    grammar_note: '上 đặt trước = hành động lên xe; 上 đặt sau = vị trí ở trên xe.',
    is_free_sample: false,
    sort_order: 8,
  },
  {
    id: 'nddv-h1-9',
    hsk_level: 1,
    context_tag: 'hoc-tap',
    pillar: 'doc',
    exercise_type: 'reverse_recall',
    hanzi: '学生',
    pinyin: 'xuésheng',
    han_viet: 'học sinh',
    meaning_vi: 'học sinh / sinh viên',
    prompt_vi: 'Nhìn nghĩa Việt, chọn đúng chữ Hán tương ứng:',
    keywords_vi: ['học sinh'],
    tile_tokens: [],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: ['老师', '学校', '医生'],
    grammar_note: 'Chữ 生 trong 学生 thường đọc thanh nhẹ (sheng).',
    is_free_sample: true,
    sort_order: 9,
  },
  {
    id: 'nddv-h1-10',
    hsk_level: 1,
    context_tag: 'phuc-vu',
    pillar: 'nghe',
    exercise_type: 'speaking_audio',
    hanzi: '请坐，喝点儿水。',
    pinyin: 'Qǐng zuò, hē diǎnr shuǐ.',
    han_viet: 'Thỉnh tọa, hát điểm nhi thủy',
    meaning_vi: 'Mời ngồi, uống chút nước đi.',
    prompt_vi: 'Nghe giọng Bắc Kinh và đọc lại tròn âm 儿 (diǎnr):',
    keywords_vi: ['mời ngồi', 'uống', 'nước'],
    tile_tokens: [],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: [],
    grammar_note: '点儿 (diǎnr) là nét uốn lưỡi đặc trưng miền Bắc, giúp lời mời tự nhiên.',
    is_free_sample: false,
    sort_order: 10,
  },
  {
    id: 'nddv-h1-11',
    hsk_level: 1,
    context_tag: 'hoc-tap',
    pillar: 'viet',
    exercise_type: 'type_pinyin',
    hanzi: '女儿',
    pinyin: 'nǚér',
    han_viet: 'nữ nhi',
    meaning_vi: 'con gái',
    prompt_vi: 'Gõ Pinyin của 女儿 (gợi ý: có thể gõ v thay cho ü, vd: nv3er2):',
    keywords_vi: ['con gái'],
    tile_tokens: [],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: [],
    grammar_note: 'Sau n/l vẫn giữ nguyên 2 dấu chấm của ü (nǚ); bàn phím gõ chữ v.',
    is_free_sample: false,
    sort_order: 11,
  },
  {
    id: 'nddv-h1-12',
    hsk_level: 1,
    context_tag: 'mua-sam',
    pillar: 'dich',
    exercise_type: 'vi_to_zh',
    hanzi: '这个很贵',
    pinyin: 'Zhège hěn guì',
    han_viet: 'Giá cá ngận quý',
    meaning_vi: 'Cái này rất đắt.',
    prompt_vi: 'Xếp thẻ từ hoặc gõ câu tiếng Trung:',
    keywords_vi: ['cái này', 'đắt'],
    tile_tokens: ['这个', '很', '贵'],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: ['便宜', '没有'],
    grammar_note: 'Đổi 很贵 thành 太贵了 để nhấn mạnh "đắt quá!".',
    is_free_sample: false,
    sort_order: 12,
  },
  {
    id: 'nddv-h1-13',
    hsk_level: 1,
    context_tag: 'van-phong',
    pillar: 'viet',
    exercise_type: 'type_hanzi',
    hanzi: '明天见',
    pinyin: 'míngtiān jiàn',
    han_viet: 'minh thiên kiến',
    meaning_vi: 'ngày mai gặp lại',
    prompt_vi: 'Gõ chữ Hán câu chào tạm biệt đồng nghiệp cuối ngày:',
    keywords_vi: ['ngày mai', 'gặp'],
    tile_tokens: [],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: [],
    grammar_note: 'Mốc thời gian + 见 dùng để hẹn gặp lại (明天见, 下周见).',
    is_free_sample: false,
    sort_order: 13,
  },
  {
    id: 'nddv-h1-14',
    hsk_level: 1,
    context_tag: 'di-lai',
    pillar: 'dich',
    exercise_type: 'zh_to_vi',
    hanzi: '我们坐地铁去吧。',
    pinyin: 'Wǒmen zuò dìtiě qù ba.',
    han_viet: 'Ngã môn tọa địa thiết khứ ba',
    meaning_vi: 'Chúng ta đi bằng tàu điện ngầm nhé.',
    prompt_vi: 'Dịch câu này sang tiếng Việt:',
    keywords_vi: ['chúng ta', 'tàu điện ngầm'],
    tile_tokens: [],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: [],
    grammar_note: '坐 + phương tiện + 去 + nơi chốn (ngồi tàu đi đâu).',
    is_free_sample: false,
    sort_order: 14,
  },
  {
    id: 'nddv-h1-15',
    hsk_level: 1,
    context_tag: 'cong-xuong',
    pillar: 'doc',
    exercise_type: 'reverse_recall',
    hanzi: '工作',
    pinyin: 'gōngzuò',
    han_viet: 'công tác',
    meaning_vi: 'làm việc / công việc',
    prompt_vi: 'Nhìn nghĩa Việt, chọn đúng chữ Hán tương ứng:',
    keywords_vi: ['làm việc'],
    tile_tokens: [],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: ['休息', '睡觉', '学习'],
    grammar_note: '工作 vừa là động từ (làm việc) vừa là danh từ (công việc).',
    is_free_sample: false,
    sort_order: 15,
  },
  {
    id: 'nddv-h1-16',
    hsk_level: 1,
    context_tag: 'phuc-vu',
    pillar: 'nghe',
    exercise_type: 'speaking_audio',
    hanzi: '不好意思，请等一下。',
    pinyin: 'Bù hǎoyìsi, qǐng děng yíxià.',
    han_viet: 'Bất hảo ý tứ, thỉnh đẳng nhất hạ',
    meaning_vi: 'Xin lỗi ngại quá, vui lòng chờ một chút ạ.',
    prompt_vi: 'Đọc rõ nhịp câu xin phép lịch sự trong ngành dịch vụ:',
    keywords_vi: ['xin lỗi', 'chờ'],
    tile_tokens: [],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: [],
    grammar_note: '不好意思 nhẹ nhàng hơn 对不起, dùng rất nhiều khi phục vụ khách.',
    is_free_sample: false,
    sort_order: 16,
  },

  // ---------- HSK 2 (3.0) ----------
  {
    id: 'nddv-h2-1',
    hsk_level: 2,
    context_tag: 'mua-sam',
    pillar: 'doc',
    exercise_type: 'reverse_pair',
    hanzi: '适合',
    pinyin: 'shìhé',
    han_viet: 'thích hợp',
    meaning_vi: 'phù hợp với (động từ + tân ngữ)',
    prompt_vi: 'Chọn đúng từ khớp câu: "Màu đen rất ___ bạn." (phù hợp với)',
    keywords_vi: ['phù hợp'],
    tile_tokens: [],
    reverse_pair_hanzi: '合适',
    reverse_pair_pinyin: 'héshì',
    reverse_pair_meaning: 'vừa vặn / thích hợp (tính từ đứng cuối)',
    distractor_options: [],
    grammar_note: '适合 + ai/cái gì; 合适 không mang tân ngữ trực tiếp (这双鞋很合适).',
    is_free_sample: true,
    sort_order: 17,
  },
  {
    id: 'nddv-h2-2',
    hsk_level: 2,
    context_tag: 'di-lai',
    pillar: 'doc',
    exercise_type: 'reverse_pair',
    hanzi: '故事',
    pinyin: 'gùshi',
    han_viet: 'cố sự',
    meaning_vi: 'câu chuyện',
    prompt_vi: 'Chọn đúng từ khớp câu: "Tối qua cô ấy kể một ___ rất hay." (câu chuyện)',
    keywords_vi: ['câu chuyện'],
    tile_tokens: [],
    reverse_pair_hanzi: '事故',
    reverse_pair_pinyin: 'shìgù',
    reverse_pair_meaning: 'tai nạn / sự cố',
    distractor_options: [],
    grammar_note: 'Đừng nhầm 故事 (truyện kể) với 事故 (tai nạn, sự cố ở đường/xưởng)!',
    is_free_sample: true,
    sort_order: 18,
  },
  {
    id: 'nddv-h2-3',
    hsk_level: 2,
    context_tag: 'di-lai',
    pillar: 'viet',
    exercise_type: 'type_pinyin',
    hanzi: '机场',
    pinyin: 'jīchǎng',
    han_viet: 'cơ trường',
    meaning_vi: 'sân bay',
    prompt_vi: 'Nghe giọng Bắc Kinh và gõ đúng Pinyin:',
    keywords_vi: ['sân bay'],
    tile_tokens: [],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: [],
    grammar_note: 'Âm đầu j đọc nhẹ như tr/ch không bật hơi, cuối -ng mở vòm họng.',
    is_free_sample: true,
    sort_order: 19,
  },
  {
    id: 'nddv-h2-4',
    hsk_level: 2,
    context_tag: 'phuc-vu',
    pillar: 'viet',
    exercise_type: 'type_hanzi',
    hanzi: '买单',
    pinyin: 'mǎidān',
    han_viet: 'mãi đơn',
    meaning_vi: 'tính tiền / thanh toán hóa đơn',
    prompt_vi: 'Gõ chữ Hán câu gọi nhân viên tính tiền ở nhà hàng:',
    keywords_vi: ['tính tiền'],
    tile_tokens: [],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: [],
    grammar_note: 'Dùng khẩu ngữ 服务员，买单！ ở nhà hàng, quán ăn.',
    is_free_sample: true,
    sort_order: 20,
  },
  {
    id: 'nddv-h2-5',
    hsk_level: 2,
    context_tag: 'van-phong',
    pillar: 'dich',
    exercise_type: 'zh_to_vi',
    hanzi: '您先忙，我一会儿再来。',
    pinyin: 'Nín xiān máng, wǒ yíhuìr zài lái.',
    han_viet: 'Nâm tiên mang, ngã nhất hội nhi tái lai',
    meaning_vi: 'Anh/chị cứ bận trước đi, lát nữa tôi quay lại.',
    prompt_vi: 'Dịch câu giao tiếp lịch sự nơi công sở sang tiếng Việt:',
    keywords_vi: ['bận', 'lát nữa', 'quay lại'],
    tile_tokens: [],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: [],
    grammar_note: '先 + V1，再 + V2 = làm việc này trước rồi mới làm việc kia.',
    is_free_sample: true,
    sort_order: 21,
  },
  {
    id: 'nddv-h2-6',
    hsk_level: 2,
    context_tag: 'mua-sam',
    pillar: 'dich',
    exercise_type: 'vi_to_zh',
    hanzi: '这件衣服可以试吗',
    pinyin: 'Zhè jiàn yīfu kěyǐ shì ma',
    han_viet: 'Giá kiện y phục khả dĩ thí ma',
    meaning_vi: 'Chiếc áo này có thể thử không?',
    prompt_vi: 'Xếp thẻ từ hoặc tự gõ câu hỏi thử đồ bằng tiếng Trung:',
    keywords_vi: ['áo', 'thử'],
    tile_tokens: ['这件', '衣服', '可以', '试', '吗'],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: ['买', '不'],
    grammar_note: 'Lượng từ cho áo quần là 件 (jiàn); 试一下 = thử một chút.',
    is_free_sample: true,
    sort_order: 22,
  },
  {
    id: 'nddv-h2-7',
    hsk_level: 2,
    context_tag: 'cong-xuong',
    pillar: 'nghe',
    exercise_type: 'speaking_audio',
    hanzi: '请把门关上。',
    pinyin: 'Qǐng bǎ mén guān shàng.',
    han_viet: 'Thỉnh bả môn quan thượng',
    meaning_vi: 'Vui lòng đóng cửa lại.',
    prompt_vi: 'Luyện đọc câu chữ 把 ngắn gọn thường dùng trong nhà xưởng:',
    keywords_vi: ['đóng cửa'],
    tile_tokens: [],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: [],
    grammar_note: 'Câu chữ 把: 把 + vật + động từ + kết quả (把门关上).',
    is_free_sample: false,
    sort_order: 23,
  },
  {
    id: 'nddv-h2-8',
    hsk_level: 2,
    context_tag: 'hoc-tap',
    pillar: 'doc',
    exercise_type: 'reverse_recall',
    hanzi: '准备',
    pinyin: 'zhǔnbèi',
    han_viet: 'chuẩn bị',
    meaning_vi: 'chuẩn bị',
    prompt_vi: 'Nhìn nghĩa Việt, chọn đúng chữ Hán tương ứng:',
    keywords_vi: ['chuẩn bị'],
    tile_tokens: [],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: ['决定', '开始', '帮助'],
    grammar_note: 'Khớp 100% âm Hán Việt: 准备 = chuẩn bị.',
    is_free_sample: false,
    sort_order: 24,
  },
  {
    id: 'nddv-h2-9',
    hsk_level: 2,
    context_tag: 'di-lai',
    pillar: 'dich',
    exercise_type: 'vi_to_zh',
    hanzi: '往左边走',
    pinyin: 'wǎng zuǒbian zǒu',
    han_viet: 'vãng tả biên tẩu',
    meaning_vi: 'đi về phía bên trái',
    prompt_vi: 'Xếp thẻ từ hoặc gõ câu chỉ đường:',
    keywords_vi: ['bên trái', 'đi'],
    tile_tokens: ['往', '左边', '走'],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: ['右边', '去'],
    grammar_note: 'Chỉ hướng dùng 往 + hướng + 走 (往左边走 / 往右拐).',
    is_free_sample: false,
    sort_order: 25,
  },
  {
    id: 'nddv-h2-10',
    hsk_level: 2,
    context_tag: 'doi-song',
    pillar: 'viet',
    exercise_type: 'type_pinyin',
    hanzi: '方便',
    pinyin: 'fāngbiàn',
    han_viet: 'phương tiện',
    meaning_vi: 'thuận tiện / tiện lợi',
    prompt_vi: 'Nghe rồi gõ đúng Pinyin (lưu ý thanh điệu chữ 便):',
    keywords_vi: ['tiện lợi'],
    tile_tokens: [],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: [],
    grammar_note: 'Trong 方便 đọc biàn (thanh 4); trong 便宜 (rẻ) đọc piányi.',
    is_free_sample: false,
    sort_order: 26,
  },
  {
    id: 'nddv-h2-11',
    hsk_level: 2,
    context_tag: 'van-phong',
    pillar: 'nghe',
    exercise_type: 'speaking_audio',
    hanzi: '没关系，我马上处理。',
    pinyin: 'Méi guānxi, wǒ mǎshàng chǔlǐ.',
    han_viet: 'Một quan hệ, ngã mã thượng xử lý',
    meaning_vi: 'Không sao đâu, tôi xử lý ngay lập tức.',
    prompt_vi: 'Thu âm câu phản hồi trấn an chuyên nghiệp:',
    keywords_vi: ['không sao', 'xử lý'],
    tile_tokens: [],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: [],
    grammar_note: '马上 (ngay lập tức) luôn đặt trước động từ 处理 (xử lý).',
    is_free_sample: false,
    sort_order: 27,
  },
  {
    id: 'nddv-h2-12',
    hsk_level: 2,
    context_tag: 'thuong-luong',
    pillar: 'dich',
    exercise_type: 'zh_to_vi',
    hanzi: '这个比那个便宜一点儿。',
    pinyin: 'Zhège bǐ nàge piányi yìdiǎnr.',
    han_viet: 'Giá cá tỷ na cá tiện nghi nhất điểm nhi',
    meaning_vi: 'Cái này rẻ hơn cái kia một chút.',
    prompt_vi: 'Dịch nhanh câu so sánh khi mua sắm/thương lượng:',
    keywords_vi: ['rẻ hơn', 'một chút'],
    tile_tokens: [],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: [],
    grammar_note: 'Câu so sánh A 比 B + tính từ + 一点儿 (không thêm 很).',
    is_free_sample: false,
    sort_order: 28,
  },
  {
    id: 'nddv-h2-13',
    hsk_level: 2,
    context_tag: 'bao-tri',
    pillar: 'viet',
    exercise_type: 'type_hanzi',
    hanzi: '检查',
    pinyin: 'jiǎnchá',
    han_viet: 'kiểm tra',
    meaning_vi: 'kiểm tra / rà soát',
    prompt_vi: 'Gõ chữ Hán cho từ "kiểm tra" (dùng hàng ngày khi bảo trì thiết bị):',
    keywords_vi: ['kiểm tra'],
    tile_tokens: [],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: [],
    grammar_note: 'Khớp Hán Việt: 检查 (kiểm tra) — 检查一下机器.',
    is_free_sample: false,
    sort_order: 29,
  },
  {
    id: 'nddv-h2-14',
    hsk_level: 2,
    context_tag: 'hoc-tap',
    pillar: 'doc',
    exercise_type: 'reverse_recall',
    hanzi: '清楚',
    pinyin: 'qīngchu',
    han_viet: 'thanh sở',
    meaning_vi: 'rõ ràng',
    prompt_vi: 'Chọn chữ Hán đúng nghĩa "rõ ràng" (vd: nghe rõ, nhìn rõ):',
    keywords_vi: ['rõ ràng'],
    tile_tokens: [],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: ['奇怪', '热情', '满意'],
    grammar_note: 'Bổ ngữ kết quả: 听清楚 (nghe rõ), 看清楚 (nhìn rõ).',
    is_free_sample: false,
    sort_order: 30,
  },
  {
    id: 'nddv-h2-15',
    hsk_level: 2,
    context_tag: 'mua-sam',
    pillar: 'nghe',
    exercise_type: 'speaking_audio',
    hanzi: '一共一百二十块。',
    pinyin: 'Yígòng yìbǎi èrshí kuài.',
    han_viet: 'Nhất cộng nhất bách nhị thập khối',
    meaning_vi: 'Tổng cộng 120 tệ.',
    prompt_vi: 'Đọc đúng biến điệu chữ 一 (yígòng, yìbǎi):',
    keywords_vi: ['tổng cộng', '120'],
    tile_tokens: [],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: [],
    grammar_note: 'Trước thanh 4 (共), 一 biến sang thanh 2 (yí); trước thanh 3 (百) đọc yì.',
    is_free_sample: false,
    sort_order: 31,
  },
  {
    id: 'nddv-h2-16',
    hsk_level: 2,
    context_tag: 'phuc-vu',
    pillar: 'viet',
    exercise_type: 'type_hanzi',
    hanzi: '马上好',
    pinyin: 'mǎshàng hǎo',
    han_viet: 'mã thượng hảo',
    meaning_vi: 'sắp xong ngay rồi',
    prompt_vi: 'Gõ chữ Hán câu báo khách "xong ngay đây ạ":',
    keywords_vi: ['xong ngay'],
    tile_tokens: [],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: [],
    grammar_note: 'Cụm ngắn 马上好 hoặc 马上来 dùng liên tục trong phục vụ khách.',
    is_free_sample: false,
    sort_order: 32,
  },

  // ---------- HSK 3 (3.0) ----------
  {
    id: 'nddv-h3-1',
    hsk_level: 3,
    context_tag: 'cong-xuong',
    pillar: 'doc',
    exercise_type: 'reverse_pair',
    hanzi: '工人',
    pinyin: 'gōngrén',
    han_viet: 'công nhân',
    meaning_vi: 'người công nhân',
    prompt_vi: 'Chọn đúng từ khớp câu: "Xưởng cần tuyển thêm mười ___." (người công nhân)',
    keywords_vi: ['công nhân'],
    tile_tokens: [],
    reverse_pair_hanzi: '人工',
    reverse_pair_pinyin: 'réngōng',
    reverse_pair_meaning: 'nhân công / thủ công',
    distractor_options: [],
    grammar_note: '工人 là con người (công nhân); 人工 là chi phí/cách làm (人工费, 人工智能).',
    is_free_sample: true,
    sort_order: 33,
  },
  {
    id: 'nddv-h3-2',
    hsk_level: 3,
    context_tag: 'bao-tri',
    pillar: 'nghe',
    exercise_type: 'speaking_audio',
    hanzi: '这台机器需要马上维修。',
    pinyin: 'Zhè tái jīqì xūyào mǎshàng wéixiū.',
    han_viet: 'Giá đài cơ khí nhu yếu mã thượng duy tu',
    meaning_vi: 'Chiếc máy này cần bảo trì sửa chữa ngay.',
    prompt_vi: 'Nghe mẫu và thu âm rõ thanh điệu của 维修 (wéixiū):',
    keywords_vi: ['máy', 'sửa chữa', 'ngay'],
    tile_tokens: [],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: [],
    grammar_note: 'Lượng từ cho máy móc thiết bị là 台 (tái).',
    is_free_sample: true,
    sort_order: 34,
  },
  {
    id: 'nddv-h3-3',
    hsk_level: 3,
    context_tag: 'thuong-luong',
    pillar: 'viet',
    exercise_type: 'type_pinyin',
    hanzi: '确认订单',
    pinyin: 'quèrèn dìngdān',
    han_viet: 'xác nhận đính đơn',
    meaning_vi: 'xác nhận đơn đặt hàng',
    prompt_vi: 'Nghe giọng Bắc Kinh và gõ đúng Pinyin (chấp nhận dấu hoặc số):',
    keywords_vi: ['xác nhận', 'đơn hàng'],
    tile_tokens: [],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: [],
    grammar_note: 'Chữ 认 (rèn) có vần cuối -n, chữ 订 (dìng) có vần cuối -ng.',
    is_free_sample: true,
    sort_order: 35,
  },
  {
    id: 'nddv-h3-4',
    hsk_level: 3,
    context_tag: 'van-phong',
    pillar: 'viet',
    exercise_type: 'type_hanzi',
    hanzi: '安排时间',
    pinyin: 'ānpái shíjiān',
    han_viet: 'an bài thời gian',
    meaning_vi: 'sắp xếp thời gian',
    prompt_vi: 'Gõ chữ Hán cho cụm "sắp xếp thời gian":',
    keywords_vi: ['sắp xếp', 'thời gian'],
    tile_tokens: [],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: [],
    grammar_note: '安排 + lịch trình/phòng họp/nhân sự rất hay dùng nơi công sở.',
    is_free_sample: true,
    sort_order: 36,
  },
  {
    id: 'nddv-h3-5',
    hsk_level: 3,
    context_tag: 'thuong-luong',
    pillar: 'dich',
    exercise_type: 'zh_to_vi',
    hanzi: '如果数量多，我们可以再便宜一点。',
    pinyin: 'Rúguǒ shùliàng duō, wǒmen kěyǐ zài piányi yìdiǎn.',
    han_viet: 'Như quả số lượng đa, ngã môn khả dĩ tái tiện nghi nhất điểm',
    meaning_vi: 'Nếu số lượng nhiều, chúng tôi có thể giảm rẻ hơn một chút.',
    prompt_vi: 'Dịch câu đàm phán thương lượng này sang tiếng Việt:',
    keywords_vi: ['nếu', 'số lượng', 'nhiều', 'rẻ'],
    tile_tokens: [],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: [],
    grammar_note: '如果..., 就/可以... là cặp liên từ điều kiện cực hay dùng khi báo giá.',
    is_free_sample: true,
    sort_order: 37,
  },
  {
    id: 'nddv-h3-6',
    hsk_level: 3,
    context_tag: 'cong-xuong',
    pillar: 'dich',
    exercise_type: 'vi_to_zh',
    hanzi: '请大家注意安全',
    pinyin: 'Qǐng dàjiā zhùyì ānquán',
    han_viet: 'Thỉnh đại gia chú ý an toàn',
    meaning_vi: 'Xin mọi người chú ý an toàn.',
    prompt_vi: 'Xếp thẻ từ hoặc gõ câu nhắc nhở an toàn lao động:',
    keywords_vi: ['mọi người', 'chú ý', 'an toàn'],
    tile_tokens: ['请', '大家', '注意', '安全'],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: ['但是', '已经'],
    grammar_note: '大家 (mọi người) thường đi sau 请 để mở đầu thông báo nội bộ.',
    is_free_sample: true,
    sort_order: 38,
  },
  {
    id: 'nddv-h3-7',
    hsk_level: 3,
    context_tag: 'bao-tri',
    pillar: 'doc',
    exercise_type: 'reverse_pair',
    hanzi: '事故',
    pinyin: 'shìgù',
    han_viet: 'sự cố',
    meaning_vi: 'sự cố / tai nạn kỹ thuật',
    prompt_vi: 'Chọn đúng từ khớp câu: "Phải kiểm tra dây điện để tránh xảy ra ___." (sự cố)',
    keywords_vi: ['sự cố'],
    tile_tokens: [],
    reverse_pair_hanzi: '故事',
    reverse_pair_pinyin: 'gùshi',
    reverse_pair_meaning: 'câu chuyện',
    distractor_options: [],
    grammar_note: '发生事故 = xảy ra sự cố/tai nạn; 讲故事 = kể câu chuyện.',
    is_free_sample: false,
    sort_order: 39,
  },
  {
    id: 'nddv-h3-8',
    hsk_level: 3,
    context_tag: 'hoc-tap',
    pillar: 'doc',
    exercise_type: 'reverse_pair',
    hanzi: '语言',
    pinyin: 'yǔyán',
    han_viet: 'ngữ ngôn',
    meaning_vi: 'ngôn ngữ (hệ thống tiếng nói)',
    prompt_vi: 'Chọn đúng từ khớp câu: "Tiếng Trung là một ___ rất thú vị." (ngôn ngữ)',
    keywords_vi: ['ngôn ngữ'],
    tile_tokens: [],
    reverse_pair_hanzi: '言语',
    reverse_pair_pinyin: 'yányǔ',
    reverse_pair_meaning: 'lời ăn tiếng nói',
    distractor_options: [],
    grammar_note: '学习语言 = học ngôn ngữ; 注意言语 = chú ý lời ăn tiếng nói.',
    is_free_sample: false,
    sort_order: 40,
  },
  {
    id: 'nddv-h3-9',
    hsk_level: 3,
    context_tag: 'van-phong',
    pillar: 'dich',
    exercise_type: 'zh_to_vi',
    hanzi: '麻烦您把合同发给我看一下。',
    pinyin: 'Máfan nín bǎ hétong fā gěi wǒ kàn yíxià.',
    han_viet: 'Ma phiền nâm bả hợp đồng phát cấp ngã khán nhất hạ',
    meaning_vi: 'Phiền anh/chị gửi hợp đồng cho tôi xem qua một chút.',
    prompt_vi: 'Dịch câu công sở thực tế sang tiếng Việt:',
    keywords_vi: ['phiền', 'gửi', 'hợp đồng'],
    tile_tokens: [],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: [],
    grammar_note: '麻烦您... là cách nhờ vả rất lịch sự, tự nhiên hơn 请您.',
    is_free_sample: false,
    sort_order: 41,
  },
  {
    id: 'nddv-h3-10',
    hsk_level: 3,
    context_tag: 'bao-tri',
    pillar: 'viet',
    exercise_type: 'type_hanzi',
    hanzi: '解决',
    pinyin: 'jiějué',
    han_viet: 'giải quyết',
    meaning_vi: 'giải quyết (vấn đề / lỗi)',
    prompt_vi: 'Gõ chữ Hán cho từ "giải quyết" (解决问题):',
    keywords_vi: ['giải quyết'],
    tile_tokens: [],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: [],
    grammar_note: 'Khớp Hán Việt: 解决 = giải quyết.',
    is_free_sample: false,
    sort_order: 42,
  },
  {
    id: 'nddv-h3-11',
    hsk_level: 3,
    context_tag: 'thuong-luong',
    pillar: 'nghe',
    exercise_type: 'speaking_audio',
    hanzi: '我们下周一准时发货。',
    pinyin: 'Wǒmen xià zhōuyī zhǔnshí fāhuò.',
    han_viet: 'Ngã môn hạ chu nhất chuẩn thời phát hóa',
    meaning_vi: 'Thứ hai tuần sau chúng tôi gửi hàng đúng hẹn.',
    prompt_vi: 'Nghe mẫu rồi đọc dứt khoát từ 准时 (zhǔnshí) và 发货 (fāhuò):',
    keywords_vi: ['thứ hai', 'gửi hàng', 'đúng hẹn'],
    tile_tokens: [],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: [],
    grammar_note: '准时 (đúng giờ/đúng hẹn) đứng ngay trước động từ.',
    is_free_sample: false,
    sort_order: 43,
  },
  {
    id: 'nddv-h3-12',
    hsk_level: 3,
    context_tag: 'cong-xuong',
    pillar: 'viet',
    exercise_type: 'type_pinyin',
    hanzi: '质量标准',
    pinyin: 'zhìliàng biāozhǔn',
    han_viet: 'chất lượng tiêu chuẩn',
    meaning_vi: 'tiêu chuẩn chất lượng',
    prompt_vi: 'Nghe giọng Bắc Kinh và gõ đúng Pinyin (chú ý âm cuốn lưỡi zh):',
    keywords_vi: ['tiêu chuẩn', 'chất lượng'],
    tile_tokens: [],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: [],
    grammar_note: 'Trong tiếng Trung, "chất lượng" đứng trước "tiêu chuẩn" (质量标准).',
    is_free_sample: false,
    sort_order: 44,
  },
  {
    id: 'nddv-h3-13',
    hsk_level: 3,
    context_tag: 'van-phong',
    pillar: 'doc',
    exercise_type: 'reverse_recall',
    hanzi: '经理',
    pinyin: 'jīnglǐ',
    han_viet: 'kinh lý',
    meaning_vi: 'giám đốc / quản lý',
    prompt_vi: 'Nhìn nghĩa Việt, chọn đúng chữ Hán tương ứng:',
    keywords_vi: ['giám đốc'],
    tile_tokens: [],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: ['邻居', '司机', '客人'],
    grammar_note: 'Khi xưng hô gọi Họ + 经理 (vd: 张经理, 王经理).',
    is_free_sample: false,
    sort_order: 45,
  },
  {
    id: 'nddv-h3-14',
    hsk_level: 3,
    context_tag: 'thuong-luong',
    pillar: 'dich',
    exercise_type: 'vi_to_zh',
    hanzi: '先寄两个样品给我',
    pinyin: 'Xiān jì liǎng ge yàngpǐn gěi wǒ',
    han_viet: 'Tiên ký lưỡng cá dạng phẩm cấp ngã',
    meaning_vi: 'Gửi trước hai hàng mẫu cho tôi.',
    prompt_vi: 'Xếp thẻ từ hoặc gõ câu tiếng Trung thương lượng mẫu thử:',
    keywords_vi: ['gửi', 'hàng mẫu'],
    tile_tokens: ['先', '寄', '两个', '样品', '给我'],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: ['已经', '因为'],
    grammar_note: 'Số lượng 2 đi với lượng từ dùng 两 (liǎng), không dùng 二 (èr).',
    is_free_sample: false,
    sort_order: 46,
  },
  {
    id: 'nddv-h3-15',
    hsk_level: 3,
    context_tag: 'bao-tri',
    pillar: 'dich',
    exercise_type: 'zh_to_vi',
    hanzi: '这个零件换完就可以用了。',
    pinyin: 'Zhège língjiàn huàn wán jiù kěyǐ yòng le.',
    han_viet: 'Giá cá linh kiện hoán hoàn tựu khả dĩ dụng liễu',
    meaning_vi: 'Linh kiện này thay xong là có thể dùng được ngay.',
    prompt_vi: 'Dịch nhanh câu kỹ thuật bảo trì sang tiếng Việt:',
    keywords_vi: ['linh kiện', 'thay xong', 'dùng'],
    tile_tokens: [],
    reverse_pair_hanzi: '',
    reverse_pair_pinyin: '',
    reverse_pair_meaning: '',
    distractor_options: [],
    grammar_note: 'V + 完 + 就 = làm xong là liền...',
    is_free_sample: false,
    sort_order: 47,
  },
  {
    id: 'nddv-h3-16',
    hsk_level: 3,
    context_tag: 'mua-sam',
    pillar: 'doc',
    exercise_type: 'reverse_pair',
    hanzi: '合适',
    pinyin: 'héshì',
    han_viet: 'hợp thích',
    meaning_vi: 'vừa vặn / thích hợp (tính từ)',
    prompt_vi: 'Chọn đúng từ khớp câu: "Giá cả đợt này rất ___." (hợp lý, thích hợp)',
    keywords_vi: ['thích hợp'],
    tile_tokens: [],
    reverse_pair_hanzi: '适合',
    reverse_pair_pinyin: 'shìhé',
    reverse_pair_meaning: 'phù hợp với + tân ngữ (động từ)',
    distractor_options: [],
    grammar_note: 'Sau 很/非常 dùng tính từ 合适; muốn nối tân ngữ phía sau dùng 适合.',
    is_free_sample: false,
    sort_order: 48,
  },
];

// =====================================================================
// BUILT-IN GUIDE VIDEOS (FALLBACK WHEN guide_videos EMPTY/MISSING)
// =====================================================================

export const DEFAULT_GUIDE_VIDEOS: GuideVideoRecord[] = [
  {
    id: 'guide-bat-dau',
    slug: 'bat-dau-tu-so-0',
    title: 'Lộ trình bắt đầu học tiếng Trung từ con số 0',
    description: 'Cách đi đúng thứ tự trong 7 ngày đầu để không bị ngợp chữ Hán.',
    video_url: '',
    duration_label: '03:20',
    summary_steps: [
      'Mở mục "Từ số 0" để nghe kỹ 21 thanh mẫu, 36 vận mẫu và 4 thanh điệu.',
      'Làm ngay 29 bài tập sửa liền để phân biệt âm bật hơi và vần mũi -n / -ng.',
      'Luyện 40 câu giao tiếp cửa miệng trước khi chuyển sang bảng 300 từ HSK 1.',
    ],
    target_route: '/nhap-mon',
    order_index: 1,
    is_active: true,
  },
  {
    id: 'guide-nddv',
    slug: 'luyen-tap-chuan-nddv',
    title: 'Cách dùng Phòng Luyện Tập NDĐV (Nghe – Đọc – Dịch – Viết)',
    description: 'Hiểu thuật toán 60/25/15 khắc phục điểm yếu và mẹo gõ Pinyin, chữ Hán siêu nhanh.',
    video_url: '',
    duration_label: '04:15',
    summary_steps: [
      'Chọn cấp độ HSK 1–3 và bối cảnh công việc/đời sống bạn đang cần.',
      'Bấm nút vàng "Luyện nhanh 10 câu khắc phục điểm yếu" — 60% câu đánh thẳng trụ cột thấp nhất.',
      'Khi gõ Pinyin có thể gõ có dấu (nǐ) hoặc số (ni3), gõ v thay ü; AI chấm sâu có hạn mức 20 lượt/ngày.',
    ],
    target_route: '/luyen-tap-nddv',
    order_index: 2,
    is_active: true,
  },
  {
    id: 'guide-personal-vocab',
    slug: 'so-tu-vung-ca-nhan',
    title: 'Cách tạo Sổ Từ Vựng Cá Nhân (Biến tấu HSK 1+) & In PDF A4',
    description: 'Tạo bộ từ theo nghề nghiệp riêng (bếp, xưởng, văn phòng...) và xuất file ôn offline.',
    video_url: '',
    duration_label: '03:45',
    summary_steps: [
      'Vào mục "Cá nhân" → mở "Tài Liệu Ôn Từ Vựng Cá Nhân".',
      'Bấm "+ Thêm bối cảnh mong muốn" để chọn bộ mẫu sẵn hoặc nhờ AI tạo bộ từ riêng.',
      'Học 2 dòng đối chiếu (Gốc HSK 1 → Biến tấu HSK 1+), chấm SRS rồi bấm "In / Xuất PDF".',
    ],
    target_route: '/tai-lieu-cua-toi',
    order_index: 3,
    is_active: true,
  },
  {
    id: 'guide-phonetic-ai',
    slug: 'cham-phat-am-ai-bac-kinh',
    title: 'Mẹo thu âm để AI chấm phát âm Bắc Kinh chuẩn xác nhất',
    description: 'Tránh bị cụt âm cuối và phân biệt các cặp gần âm như 您 (nín) – 你 (nǐ).',
    video_url: '',
    duration_label: '02:50',
    summary_steps: [
      'Nói ở khoảng cách vừa phải (15–20cm) và giữ máy yên tĩnh, không ồn nền.',
      'Chờ hết vòng thu +400ms đệm cuối rồi mới thả để giữ trọn âm mũi -n / -ng.',
      'Đọc kỹ mẹo khẩu hình lưỡi và nghe lại giọng Bắc Kinh 0.75x rồi thu lại ngay.',
    ],
    target_route: '/luyen-phat-am',
    order_index: 4,
    is_active: true,
  },
  {
    id: 'guide-vip-qr',
    slug: 'thanh-toan-vietqr-kich-hoat-vip',
    title: 'Hướng dẫn mở khóa Trọn đời qua VietQR & Mã kích hoạt',
    description: 'Thanh toán 1 lần, không thu phí tháng và tự kích hoạt mã trên nhiều thiết bị.',
    video_url: '',
    duration_label: '02:30',
    summary_steps: [
      'Vào mục "Tài liệu VIP", chọn gói lẻ HSK 1/2/3 hoặc Combo Trọn Đời 329.000đ.',
      'Quét mã VietQR chuyển khoản đúng nội dung đơn hàng để nhận mã VIP tức thì.',
      'Nhập mã vào khung kích hoạt tại /tai-lieu (hỗ trợ đăng nhập tối đa 5 thiết bị cá nhân).',
    ],
    target_route: '/tai-lieu',
    order_index: 5,
    is_active: true,
  },
];

// =====================================================================
// SUPABASE + LOCALSTORAGE SYNC HELPERS
// =====================================================================

function isMissingTable(error: { code?: string | null; message?: string | null } | null | undefined): boolean {
  if (!error) return false;
  const text = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase();
  return error.code === '42P01' || error.code === 'PGRST205' || text.includes('does not exist') || text.includes('schema cache');
}

function normalizeStringArray(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((x) => String(x ?? '').trim()).filter(Boolean);
  }
  return [];
}

export function normalizeNddvExerciseRow(raw: Record<string, unknown>, idx = 0): NddvExercise | null {
  const hanzi = String(raw.hanzi ?? '').trim();
  const meaning_vi = String(raw.meaning_vi ?? '').trim();
  if (!hanzi || !meaning_vi) return null;

  const rawLvl = Number(raw.hsk_level);
  const hsk_level: NddvHskLevel = rawLvl === 2 ? 2 : rawLvl === 3 ? 3 : 1;

  const rawPillar = String(raw.pillar ?? 'doc').trim().toLowerCase();
  const pillar: NddvPillar = (['nghe', 'doc', 'dich', 'viet'].includes(rawPillar)
    ? rawPillar
    : 'doc') as NddvPillar;

  const validTypes: NddvExerciseType[] = [
    'speaking_audio',
    'type_pinyin',
    'type_hanzi',
    'zh_to_vi',
    'vi_to_zh',
    'reverse_recall',
    'reverse_pair',
  ];
  const rawType = String(raw.exercise_type ?? 'reverse_recall').trim().toLowerCase();
  const exercise_type: NddvExerciseType = validTypes.includes(rawType as NddvExerciseType)
    ? (rawType as NddvExerciseType)
    : 'reverse_recall';

  return {
    id: String(raw.id ?? `nddv-db-${idx}`),
    hsk_level,
    context_tag: String(raw.context_tag ?? 'doi-song').trim() || 'doi-song',
    pillar,
    exercise_type,
    hanzi,
    pinyin: String(raw.pinyin ?? '').trim(),
    han_viet: String(raw.han_viet ?? '').trim(),
    meaning_vi,
    prompt_vi: String(raw.prompt_vi ?? '').trim(),
    keywords_vi: normalizeStringArray(raw.keywords_vi),
    tile_tokens: normalizeStringArray(raw.tile_tokens),
    reverse_pair_hanzi: String(raw.reverse_pair_hanzi ?? '').trim(),
    reverse_pair_pinyin: String(raw.reverse_pair_pinyin ?? '').trim(),
    reverse_pair_meaning: String(raw.reverse_pair_meaning ?? '').trim(),
    distractor_options: normalizeStringArray(raw.distractor_options),
    grammar_note: String(raw.grammar_note ?? '').trim(),
    is_free_sample: Boolean(raw.is_free_sample),
    sort_order: Number(raw.sort_order ?? idx + 1) || idx + 1,
  };
}

export async function loadNddvExercises(): Promise<{
  exercises: NddvExercise[];
  fromSupabase: boolean;
  missingTable: boolean;
}> {
  const supabase = getBrowserSupabaseClient();
  if (!supabase) {
    return { exercises: DEFAULT_NDDV_EXERCISES, fromSupabase: false, missingTable: false };
  }

  try {
    const { data, error } = await supabase
      .from('hsk_nddv_exercises')
      .select('*')
      .order('hsk_level', { ascending: true })
      .order('sort_order', { ascending: true });

    if (error) {
      return {
        exercises: DEFAULT_NDDV_EXERCISES,
        fromSupabase: false,
        missingTable: isMissingTable(error),
      };
    }

    if (!Array.isArray(data) || data.length === 0) {
      return { exercises: DEFAULT_NDDV_EXERCISES, fromSupabase: true, missingTable: false };
    }

    const parsed = (data as Record<string, unknown>[])
      .map((r, i) => normalizeNddvExerciseRow(r, i))
      .filter((x): x is NddvExercise => Boolean(x));

    return {
      exercises: parsed.length > 0 ? parsed : DEFAULT_NDDV_EXERCISES,
      fromSupabase: true,
      missingTable: false,
    };
  } catch {
    return { exercises: DEFAULT_NDDV_EXERCISES, fromSupabase: false, missingTable: false };
  }
}

export async function loadGuideVideos(includeInactive = false): Promise<{
  videos: GuideVideoRecord[];
  fromSupabase: boolean;
  missingTable: boolean;
}> {
  const supabase = getBrowserSupabaseClient();
  if (!supabase) {
    return { videos: DEFAULT_GUIDE_VIDEOS, fromSupabase: false, missingTable: false };
  }

  try {
    let query = supabase
      .from('guide_videos')
      .select('*')
      .order('order_index', { ascending: true });
    if (!includeInactive) {
      query = query.eq('is_active', true);
    }
    const { data, error } = await query;

    if (error) {
      return {
        videos: DEFAULT_GUIDE_VIDEOS,
        fromSupabase: false,
        missingTable: isMissingTable(error),
      };
    }

    if (!Array.isArray(data) || data.length === 0) {
      return { videos: DEFAULT_GUIDE_VIDEOS, fromSupabase: true, missingTable: false };
    }

    const parsed: GuideVideoRecord[] = (data as Record<string, unknown>[])
      .map((r, i) => ({
        id: String(r.id ?? `guide-${i}`),
        slug: String(r.slug ?? `guide-${i}`).trim(),
        title: String(r.title ?? '').trim(),
        description: String(r.description ?? '').trim(),
        video_url: String(r.video_url ?? '').trim(),
        duration_label: String(r.duration_label ?? '').trim(),
        summary_steps: normalizeStringArray(r.summary_steps),
        target_route: String(r.target_route ?? '').trim(),
        order_index: Number(r.order_index ?? i + 1) || i + 1,
        is_active: typeof r.is_active === 'boolean' ? r.is_active : true,
      }))
      .filter((v) => v.title.length > 0);

    return {
      videos: parsed.length > 0 ? parsed : DEFAULT_GUIDE_VIDEOS,
      fromSupabase: true,
      missingTable: false,
    };
  } catch {
    return { videos: DEFAULT_GUIDE_VIDEOS, fromSupabase: false, missingTable: false };
  }
}

export function readLocalNddvMastery(userId?: string | null): UserNddvMastery {
  if (typeof window === 'undefined') return createEmptyMastery();
  try {
    const raw = window.localStorage.getItem(`${MASTERY_STORAGE_KEY_PREFIX}${userId || 'guest'}`);
    if (!raw) return createEmptyMastery();
    const parsed = JSON.parse(raw) as Partial<UserNddvMastery>;
    return {
      nghe_correct: Math.max(0, Number(parsed.nghe_correct ?? 0) || 0),
      nghe_total: Math.max(0, Number(parsed.nghe_total ?? 0) || 0),
      doc_correct: Math.max(0, Number(parsed.doc_correct ?? 0) || 0),
      doc_total: Math.max(0, Number(parsed.doc_total ?? 0) || 0),
      dich_correct: Math.max(0, Number(parsed.dich_correct ?? 0) || 0),
      dich_total: Math.max(0, Number(parsed.dich_total ?? 0) || 0),
      viet_correct: Math.max(0, Number(parsed.viet_correct ?? 0) || 0),
      viet_total: Math.max(0, Number(parsed.viet_total ?? 0) || 0),
      ai_quota_date: String(parsed.ai_quota_date ?? getTodayQuotaDateKey()),
      ai_quota_used: Math.max(0, Number(parsed.ai_quota_used ?? 0) || 0),
      updated_at: String(parsed.updated_at ?? new Date().toISOString()),
    };
  } catch {
    return createEmptyMastery();
  }
}

export function writeLocalNddvMastery(userId: string | null | undefined, mastery: UserNddvMastery): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${MASTERY_STORAGE_KEY_PREFIX}${userId || 'guest'}`,
      JSON.stringify(mastery)
    );
  } catch {
    // ignore storage quota errors
  }
}

export function readLocalWrongExerciseIds(userId?: string | null): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(`${ATTEMPTS_STORAGE_KEY_PREFIX}${userId || 'guest'}`);
    if (!raw) return new Set();
    const list = JSON.parse(raw) as string[];
    return new Set(Array.isArray(list) ? list : []);
  } catch {
    return new Set();
  }
}

export function writeLocalWrongExerciseIds(
  userId: string | null | undefined,
  ids: ReadonlySet<string>
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${ATTEMPTS_STORAGE_KEY_PREFIX}${userId || 'guest'}`,
      JSON.stringify(Array.from(ids).slice(-200))
    );
  } catch {
    // ignore
  }
}

export async function loadUserNddvProgress(userId?: string | null): Promise<{
  mastery: UserNddvMastery;
  wrongIds: Set<string>;
  cloudSynced: boolean;
}> {
  const localMastery = readLocalNddvMastery(userId);
  const localWrong = readLocalWrongExerciseIds(userId);
  if (!userId) {
    return { mastery: localMastery, wrongIds: localWrong, cloudSynced: false };
  }

  const supabase = getBrowserSupabaseClient();
  if (!supabase) {
    return { mastery: localMastery, wrongIds: localWrong, cloudSynced: false };
  }

  try {
    const [masteryRes, attemptsRes] = await Promise.all([
      supabase.from('user_nddv_mastery').select('*').eq('user_id', userId).maybeSingle(),
      supabase
        .from('user_nddv_attempts')
        .select('exercise_id, is_correct')
        .eq('user_id', userId)
        .eq('is_correct', false)
        .order('created_at', { ascending: false })
        .limit(120),
    ]);

    if (masteryRes.error) {
      return { mastery: localMastery, wrongIds: localWrong, cloudSynced: false };
    }

    const row = masteryRes.data as Record<string, unknown> | null;
    const mastery: UserNddvMastery = row
      ? {
          nghe_correct: Math.max(0, Number(row.nghe_correct ?? 0) || 0),
          nghe_total: Math.max(0, Number(row.nghe_total ?? 0) || 0),
          doc_correct: Math.max(0, Number(row.doc_correct ?? 0) || 0),
          doc_total: Math.max(0, Number(row.doc_total ?? 0) || 0),
          dich_correct: Math.max(0, Number(row.dich_correct ?? 0) || 0),
          dich_total: Math.max(0, Number(row.dich_total ?? 0) || 0),
          viet_correct: Math.max(0, Number(row.viet_correct ?? 0) || 0),
          viet_total: Math.max(0, Number(row.viet_total ?? 0) || 0),
          ai_quota_date: String(row.ai_quota_date ?? getTodayQuotaDateKey()),
          ai_quota_used: Math.max(0, Number(row.ai_quota_used ?? 0) || 0),
          updated_at: String(row.updated_at ?? new Date().toISOString()),
        }
      : localMastery;

    const wrongIds = new Set<string>(localWrong);
    if (!attemptsRes.error && Array.isArray(attemptsRes.data)) {
      for (const a of attemptsRes.data as { exercise_id?: string }[]) {
        if (typeof a.exercise_id === 'string' && a.exercise_id) {
          wrongIds.add(a.exercise_id);
        }
      }
    }

    writeLocalNddvMastery(userId, mastery);
    writeLocalWrongExerciseIds(userId, wrongIds);
    return { mastery, wrongIds, cloudSynced: true };
  } catch {
    return { mastery: localMastery, wrongIds: localWrong, cloudSynced: false };
  }
}

export async function recordNddvAttemptAndMastery(
  userId: string | null | undefined,
  prevMastery: UserNddvMastery,
  attempt: UserNddvAttempt,
  options?: { consumeAiQuota?: boolean }
): Promise<UserNddvMastery> {
  const today = getTodayQuotaDateKey();
  const baseUsed = prevMastery.ai_quota_date === today ? prevMastery.ai_quota_used : 0;

  const nextMastery: UserNddvMastery = {
    ...prevMastery,
    [`${attempt.pillar}_correct`]:
      prevMastery[`${attempt.pillar}_correct`] + (attempt.is_correct ? 1 : 0),
    [`${attempt.pillar}_total`]: prevMastery[`${attempt.pillar}_total`] + 1,
    ai_quota_date: today,
    ai_quota_used: options?.consumeAiQuota ? baseUsed + 1 : baseUsed,
    updated_at: new Date().toISOString(),
  };

  writeLocalNddvMastery(userId, nextMastery);

  if (!userId) return nextMastery;
  const supabase = getBrowserSupabaseClient();
  if (!supabase) return nextMastery;

  try {
    await Promise.allSettled([
      supabase.from('user_nddv_mastery').upsert({
        user_id: userId,
        nghe_correct: nextMastery.nghe_correct,
        nghe_total: nextMastery.nghe_total,
        doc_correct: nextMastery.doc_correct,
        doc_total: nextMastery.doc_total,
        dich_correct: nextMastery.dich_correct,
        dich_total: nextMastery.dich_total,
        viet_correct: nextMastery.viet_correct,
        viet_total: nextMastery.viet_total,
        ai_quota_date: nextMastery.ai_quota_date,
        ai_quota_used: nextMastery.ai_quota_used,
        updated_at: nextMastery.updated_at,
      }),
      supabase.from('user_nddv_attempts').insert({
        user_id: userId,
        exercise_id: attempt.exercise_id,
        hsk_level: attempt.hsk_level,
        pillar: attempt.pillar,
        exercise_type: attempt.exercise_type,
        is_correct: attempt.is_correct,
        user_answer: attempt.user_answer.slice(0, 500),
        score: Math.max(0, Math.min(100, Math.round(attempt.score))),
        ai_feedback: (attempt.ai_feedback ?? '').slice(0, 800),
        created_at: attempt.created_at,
      }),
    ]);
  } catch {
    // Non-fatal; localStorage stays up to date
  }

  return nextMastery;
}

export interface SharedDailyAiQuota {
  date: string;
  used: number;
  remaining: number;
  limit: number;
}

export function readSharedDailyAiQuota(userId: string | null | undefined): SharedDailyAiQuota {
  const today = getTodayQuotaDateKey();
  const mastery = readLocalNddvMastery(userId);
  const used = mastery.ai_quota_date === today ? Math.max(0, mastery.ai_quota_used) : 0;
  return {
    date: today,
    used,
    remaining: Math.max(0, NDDV_DAILY_AI_LIMIT - used),
    limit: NDDV_DAILY_AI_LIMIT,
  };
}

export async function recordSharedDailyAiQuotaUse(
  userId: string | null | undefined,
  serverUsed?: number
): Promise<SharedDailyAiQuota> {
  const today = getTodayQuotaDateKey();
  const mastery = readLocalNddvMastery(userId);
  const localBase = mastery.ai_quota_date === today ? Math.max(0, mastery.ai_quota_used) : 0;
  const nextUsed =
    typeof serverUsed === 'number' && Number.isFinite(serverUsed) && serverUsed >= 0
      ? Math.max(localBase, Math.round(serverUsed))
      : localBase + 1;

  const nextMastery: UserNddvMastery = {
    ...mastery,
    ai_quota_date: today,
    ai_quota_used: nextUsed,
    updated_at: new Date().toISOString(),
  };
  writeLocalNddvMastery(userId, nextMastery);

  // Sync to Supabase if user is signed in and server didn't already persist it
  if (userId && typeof serverUsed !== 'number') {
    const supabase = getBrowserSupabaseClient();
    if (supabase) {
      try {
        await supabase.from('user_nddv_mastery').upsert({
          user_id: userId,
          nghe_correct: nextMastery.nghe_correct,
          nghe_total: nextMastery.nghe_total,
          doc_correct: nextMastery.doc_correct,
          doc_total: nextMastery.doc_total,
          dich_correct: nextMastery.dich_correct,
          dich_total: nextMastery.dich_total,
          viet_correct: nextMastery.viet_correct,
          viet_total: nextMastery.viet_total,
          ai_quota_date: nextMastery.ai_quota_date,
          ai_quota_used: nextMastery.ai_quota_used,
          updated_at: nextMastery.updated_at,
        });
      } catch {
        // Non-fatal; localStorage stays in sync
      }
    }
  }

  return {
    date: today,
    used: nextUsed,
    remaining: Math.max(0, NDDV_DAILY_AI_LIMIT - nextUsed),
    limit: NDDV_DAILY_AI_LIMIT,
  };
}

