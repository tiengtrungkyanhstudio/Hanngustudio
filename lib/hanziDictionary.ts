import { HANZI_RAW_PART_A, type HanziRawTuple } from '@/lib/hanziDataA';
import { HANZI_RAW_PART_B } from '@/lib/hanziDataB';
import { HANZI_RAW_PART_C } from '@/lib/hanziDataC';
import { HANZI_RAW_PART_D } from '@/lib/hanziDataD';

export interface HanziExampleWord {
  word: string;
  pinyin: string;
  meaning: string;
}

export interface HanziDictEntry {
  char: string;
  pinyin: string;
  pinyinPlain: string;
  pinyinNumbered: string;
  hanViet: string;
  radical: string;
  meaning: string;
  examples: ReadonlyArray<HanziExampleWord>;
}

const TONE_MAP: Record<string, { base: string; tone: number }> = {
  ā: { base: 'a', tone: 1 },
  á: { base: 'a', tone: 2 },
  ǎ: { base: 'a', tone: 3 },
  à: { base: 'a', tone: 4 },
  ē: { base: 'e', tone: 1 },
  é: { base: 'e', tone: 2 },
  ě: { base: 'e', tone: 3 },
  è: { base: 'e', tone: 4 },
  ī: { base: 'i', tone: 1 },
  í: { base: 'i', tone: 2 },
  ǐ: { base: 'i', tone: 3 },
  ì: { base: 'i', tone: 4 },
  ō: { base: 'o', tone: 1 },
  ó: { base: 'o', tone: 2 },
  ǒ: { base: 'o', tone: 3 },
  ò: { base: 'o', tone: 4 },
  ū: { base: 'u', tone: 1 },
  ú: { base: 'u', tone: 2 },
  ǔ: { base: 'u', tone: 3 },
  ù: { base: 'u', tone: 4 },
  ǖ: { base: 'v', tone: 1 },
  ǘ: { base: 'v', tone: 2 },
  ǚ: { base: 'v', tone: 3 },
  ǜ: { base: 'v', tone: 4 },
  ü: { base: 'v', tone: 0 },
};

export function normalizePinyinVariants(raw: string): {
  plain: string;
  numbered: string;
  altPlain: string;
  altNumbered: string;
} {
  const lower = raw.trim().toLowerCase();
  let plain = '';
  let altPlain = '';
  let tone = 0;

  for (const ch of lower) {
    const mapped = TONE_MAP[ch];
    if (mapped) {
      if (mapped.base === 'v') {
        plain += 'v';
        altPlain += 'u';
      } else {
        plain += mapped.base;
        altPlain += mapped.base;
      }
      if (mapped.tone > 0) {
        tone = mapped.tone;
      }
    } else if (/[a-z]/.test(ch)) {
      plain += ch;
      altPlain += ch;
    }
  }

  const numbered = tone > 0 ? `${plain}${tone}` : plain;
  const altNumbered = tone > 0 ? `${altPlain}${tone}` : altPlain;
  return { plain, numbered, altPlain, altNumbered };
}

function normalizeVietnameseSearch(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

function buildDictionary(): {
  list: ReadonlyArray<HanziDictEntry>;
  byChar: ReadonlyMap<string, HanziDictEntry>;
} {
  const allTuples: ReadonlyArray<HanziRawTuple> = [
    ...HANZI_RAW_PART_A,
    ...HANZI_RAW_PART_B,
    ...HANZI_RAW_PART_C,
    ...HANZI_RAW_PART_D,
  ];

  const byChar = new Map<string, HanziDictEntry>();
  const list: HanziDictEntry[] = [];

  for (const tuple of allTuples) {
    const [char, pinyin, hanViet, radical, meaning, rawExamples] = tuple;
    if (byChar.has(char)) continue;
    const { plain, numbered } = normalizePinyinVariants(pinyin);
    const entry: HanziDictEntry = {
      char,
      pinyin,
      pinyinPlain: plain,
      pinyinNumbered: numbered,
      hanViet,
      radical,
      meaning,
      examples: rawExamples.slice(0, 3).map(([word, exPinyin, exMeaning]) => ({
        word,
        pinyin: exPinyin,
        meaning: exMeaning,
      })),
    };
    byChar.set(char, entry);
    list.push(entry);
  }

  return { list, byChar };
}

const BUILT = buildDictionary();

export const HANZI_DICTIONARY: ReadonlyArray<HanziDictEntry> = BUILT.list;
const DICT_MAP = BUILT.byChar;

export function getHanziEntry(char: string): HanziDictEntry | null {
  if (!char) return null;
  return DICT_MAP.get(char) ?? null;
}

export function searchHanziDictionary(query: string, limit = 12): HanziDictEntry[] {
  const trimmed = query.trim();
  if (!trimmed) {
    return HANZI_DICTIONARY.slice(0, limit);
  }

  const lowerQuery = trimmed.toLowerCase();
  const hanziMatches: string[] = Array.from(
    trimmed.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g) ?? []
  );
  const trailingToneMatch = lowerQuery.match(/([1-5])$/);
  const explicitTone = trailingToneMatch ? Number(trailingToneMatch[1]) : 0;
  const parsedQuery = normalizePinyinVariants(lowerQuery);
  const queryPlain = parsedQuery.plain;
  const queryAltPlain = parsedQuery.altPlain;
  const queryNumbered = explicitTone > 0 ? `${queryPlain}${explicitTone}` : parsedQuery.numbered;
  const queryAltNumbered =
    explicitTone > 0 ? `${queryAltPlain}${explicitTone}` : parsedQuery.altNumbered;
  const hasTone = explicitTone > 0 || parsedQuery.numbered !== parsedQuery.plain;
  const queryVi = normalizeVietnameseSearch(trimmed);

  const scored: Array<{ entry: HanziDictEntry; score: number; index: number }> = [];

  HANZI_DICTIONARY.forEach((entry, index) => {
    let score = 0;

    // 1. Direct Hanzi character match
    if (hanziMatches.length > 0) {
      const charIdx = hanziMatches.indexOf(entry.char);
      if (charIdx !== -1) {
        score = Math.max(score, 1000 - charIdx * 10);
      } else if (entry.examples.some((ex) => hanziMatches.some((h) => ex.word.includes(h)))) {
        score = Math.max(score, 420);
      }
    }

    // 2. Tone-marked or numbered or plain Pinyin match
    const { altPlain, altNumbered } = normalizePinyinVariants(entry.pinyin);
    const entryToneMarked = entry.pinyin.toLowerCase();

    if (entryToneMarked === lowerQuery) {
      score = Math.max(score, 960);
    } else if (
      hasTone &&
      (entry.pinyinNumbered === queryNumbered || altNumbered === queryAltNumbered)
    ) {
      score = Math.max(score, 940);
    } else if (
      queryPlain.length > 0 &&
      (entry.pinyinPlain === queryPlain || altPlain === queryAltPlain)
    ) {
      score = Math.max(score, hasTone ? 640 : 890);
    } else if (
      queryPlain.length > 0 &&
      (entry.pinyinPlain.startsWith(queryPlain) || altPlain.startsWith(queryAltPlain))
    ) {
      score = Math.max(score, 720);
    } else if (
      queryPlain.length >= 3 &&
      (entry.pinyinPlain.includes(queryPlain) || altPlain.includes(queryAltPlain))
    ) {
      score = Math.max(score, 540);
    }

    // 3. Hán Việt or Vietnamese meaning match (if query contains letters)
    if (queryVi.length >= 2 && hanziMatches.length === 0) {
      const hvNorm = normalizeVietnameseSearch(entry.hanViet);
      const meanNorm = normalizeVietnameseSearch(entry.meaning);
      if (hvNorm === queryVi) {
        score = Math.max(score, 680);
      } else if (hvNorm.startsWith(queryVi)) {
        score = Math.max(score, 520);
      } else if (queryVi.length >= 3 && meanNorm.includes(queryVi)) {
        score = Math.max(score, 440);
      }
    }

    if (score > 0) {
      scored.push({ entry, score, index });
    }
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.index - b.index;
  });

  return scored.slice(0, limit).map((item) => item.entry);
}
