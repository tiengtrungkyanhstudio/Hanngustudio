import { DAILY_40_SENTENCES } from '@/lib/beginnerZeroData';
import {
  HANZI_DICTIONARY,
  getHanziEntry,
  normalizePinyinVariants,
} from '@/lib/hanziDictionary';
import { HSK1_VOCAB_ITEMS } from '@/lib/hsk1EbookData';
import { HSK1_RADICALS_36 } from '@/lib/hsk1RadicalsData';
import { HSK1_GRAMMAR_25_RULES } from '@/lib/hsk1Grammar25Data';
import { DEFAULT_FLASHCARDS } from '@/lib/learningData';
import {
  extractCleanVariantGlyphs,
  findRadicalByGlyph,
  RADICALS_214,
  type KangxiRadicalEntry,
} from '@/lib/radicals214Data';

export interface QuickLookupRadicalPart {
  char: string;
  charPinyin: string;
  charHanViet: string;
  charMeaning: string;
  radicalLabel: string;
  kangxiRadical: KangxiRadicalEntry | null;
  mnemonicNote?: string;
}

export interface QuickLookupEntry {
  id: string;
  hanzi: string;
  pinyin: string;
  hanViet: string;
  meaning: string;
  exampleHanzi?: string;
  examplePinyin?: string;
  exampleMeaning?: string;
  sourceLabel: string;
  sourceKind: 'vocab' | 'sentence' | 'hanzi' | 'grammar';
  searchHanzi: string;
  searchPinyinSpaced: string;
  searchPinyinCompact: string;
  searchPinyinAltCompact: string;
  searchHanViet: string;
  searchMeaning: string;
}

function normalizeVietnameseText(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

function buildPinyinSearchKeys(rawPinyin: string): {
  spaced: string;
  compact: string;
  altCompact: string;
} {
  const cleaned = rawPinyin
    .replace(/[.,!?;:"'()（）？！，。/]/g, ' ')
    .trim();
  const tokens = cleaned
    .split(/\s+/)
    .map((token) => normalizePinyinVariants(token))
    .filter((v) => v.plain.length > 0);

  const spaced = tokens.map((t) => t.plain).join(' ');
  const compact = tokens.map((t) => t.plain).join('');
  const altCompact = tokens.map((t) => t.altPlain).join('');
  return { spaced, compact, altCompact };
}

function isCjkCharacter(ch: string): boolean {
  const code = ch.codePointAt(0) ?? 0;
  return code >= 0x4e00 && code <= 0x9fff;
}

const HSK1_RADICAL_MNEMONIC_BY_GLYPH: Map<string, string> = (() => {
  const map = new Map<string, string>();
  for (const item of HSK1_RADICALS_36) {
    const parts = item.radical
      .split('/')
      .map((p) => p.trim())
      .filter(Boolean);
    for (const part of parts) {
      map.set(part, item.visualMnemonic);
    }
    const audioChar = Array.from(item.audioText.trim())[0];
    if (audioChar && !map.has(audioChar)) {
      map.set(audioChar, item.visualMnemonic);
    }
  }
  return map;
})();

const EXTRA_FALLBACK_RADICAL_MAP: Record<string, string> = {
  好: '女',
  你: '人',
  他: '人',
  她: '女',
  们: '人',
  谢: '言',
  请: '言',
  语: '言',
  说: '言',
  话: '言',
  谁: '言',
  学: '子',
  字: '子',
  家: '宀',
  安: '宀',
  吃: '口',
  喝: '口',
  吗: '口',
  呢: '口',
  吧: '口',
  听: '口',
  叫: '口',
  名: '口',
  国: '囗',
  回: '囗',
  四: '囗',
  水: '水',
  汉: '水',
  没: '水',
  法: '水',
  洗: '水',
  茶: '艸',
  菜: '艸',
  花: '艸',
  块: '土',
  在: '土',
  地: '土',
  坐: '土',
  钱: '金',
  钟: '金',
  去: '厶',
  走: '走',
  这: '辵',
  那: '邑',
  哪: '口',
  道: '辵',
  近: '辵',
  远: '辵',
  还: '辵',
  看: '目',
  睡: '目',
  眼: '目',
  想: '心',
  忙: '心',
  快: '心',
  您: '心',
  怎: '心',
  爱: '爫',
  我: '戈',
  是: '日',
  明: '日',
  时: '日',
  今: '人',
  天: '大',
  太: '大',
  大: '大',
  小: '小',
  少: '小',
  多: '夕',
  买: '乙',
  卖: '十',
  手: '手',
  打: '手',
  找: '手',
  做: '人',
  工: '工',
  作: '人',
  车: '車',
  开: '廾',
  关: '八',
  门: '門',
  问: '門',
  间: '門',
  电: '田',
  脑: '肉',
  机: '木',
  桌: '木',
  椅: '木',
  本: '木',
  书: '乙',
  饭: '食',
  馆: '食',
  医: '匚',
  院: '阜',
  阿: '阜',
  阳: '阜',
  阴: '阜',
  都: '邑',
  邻: '邑',
  邮: '邑',
  朋: '月',
  友: '又',
  老: '老',
  师: '巾',
  生: '生',
  兴: '八',
  高: '高',
  客: '宀',
  气: '气',
  读: '言',
  认: '言',
  识: '言',
  课: '言',
  诉: '言',
  贵: '貝',
  苹: '艸',
  错: '金',
  银: '金',
  进: '辵',
  送: '辵',
  边: '辵',
  饮: '食',
  饿: '食',
  马: '馬',
  鱼: '魚',
  鸟: '鳥',
  鸡: '鳥',
  见: '見',
  觉: '見',
  视: '見',
  飞: '飛',
  风: '風',
  雨: '雨',
  雪: '雨',
  零: '雨',
  面: '面',
  黑: '黑',
  白: '白',
  百: '白',
  的: '白',
};

export function decomposeHanziRadicals(hanzi: string): QuickLookupRadicalPart[] {
  const chars = Array.from(hanzi.trim()).filter(isCjkCharacter);
  const uniqueChars: string[] = [];
  for (const ch of chars) {
    if (!uniqueChars.includes(ch)) {
      uniqueChars.push(ch);
    }
  }

  return uniqueChars.map((ch) => {
    const dict = getHanziEntry(ch);
    let radicalGlyph = dict
      ? Array.from(dict.radical.split('(')[0]?.trim() || ch)[0] || ch
      : EXTRA_FALLBACK_RADICAL_MAP[ch] ?? ch;
    if (radicalGlyph === '阝') {
      if (dict?.radical.includes('Phụ') || dict?.radical.includes('trái')) {
        radicalGlyph = '阜';
      } else if (dict?.radical.includes('Ấp') || dict?.radical.includes('phải')) {
        radicalGlyph = '邑';
      } else if (EXTRA_FALLBACK_RADICAL_MAP[ch]) {
        radicalGlyph = EXTRA_FALLBACK_RADICAL_MAP[ch];
      }
    }
    const kangxiRadical = findRadicalByGlyph(radicalGlyph) ?? findRadicalByGlyph(ch);
    const mnemonicNote =
      (kangxiRadical ? HSK1_RADICAL_MNEMONIC_BY_GLYPH.get(kangxiRadical.radical) : undefined) ??
      HSK1_RADICAL_MNEMONIC_BY_GLYPH.get(radicalGlyph);

    return {
      char: ch,
      charPinyin: dict?.pinyin ?? kangxiRadical?.pinyin ?? '',
      charHanViet: dict?.hanViet ?? kangxiRadical?.hanViet ?? '',
      charMeaning: dict?.meaning ?? kangxiRadical?.meaning ?? '',
      radicalLabel: dict?.radical ?? (kangxiRadical ? `${kangxiRadical.radical} (${kangxiRadical.hanViet})` : radicalGlyph),
      kangxiRadical,
      mnemonicNote,
    };
  });
}

function buildQuickLookupIndex(): ReadonlyArray<QuickLookupEntry> {
  const entries: QuickLookupEntry[] = [];
  const seenHanzi = new Map<string, number>();

  const pushEntry = (raw: Omit<QuickLookupEntry, 'searchHanzi' | 'searchPinyinSpaced' | 'searchPinyinCompact' | 'searchPinyinAltCompact' | 'searchHanViet' | 'searchMeaning'>) => {
    const cleanHanzi = raw.hanzi.trim();
    if (!cleanHanzi) return;

    const existingIdx = seenHanzi.get(cleanHanzi);
    if (existingIdx !== undefined) {
      const existing = entries[existingIdx];
      // Enrich missing example or Han-Viet if another dataset has it
      if (!existing.exampleHanzi && raw.exampleHanzi) {
        entries[existingIdx] = {
          ...existing,
          exampleHanzi: raw.exampleHanzi,
          examplePinyin: raw.examplePinyin,
          exampleMeaning: raw.exampleMeaning,
        };
      }
      if (!existing.hanViet && raw.hanViet) {
        entries[existingIdx] = {
          ...entries[existingIdx],
          hanViet: raw.hanViet,
          searchHanViet: normalizeVietnameseText(raw.hanViet),
        };
      }
      return;
    }

    const pinyinKeys = buildPinyinSearchKeys(raw.pinyin);
    seenHanzi.set(cleanHanzi, entries.length);
    entries.push({
      ...raw,
      hanzi: cleanHanzi,
      searchHanzi: cleanHanzi.toLowerCase(),
      searchPinyinSpaced: pinyinKeys.spaced,
      searchPinyinCompact: pinyinKeys.compact,
      searchPinyinAltCompact: pinyinKeys.altCompact,
      searchHanViet: normalizeVietnameseText(raw.hanViet),
      searchMeaning: normalizeVietnameseText(raw.meaning),
    });
  };

  // 1. HSK 1 (3.0) 300 Từ Vựng Chuẩn
  for (const item of HSK1_VOCAB_ITEMS) {
    pushEntry({
      id: `vocab-${item.id}`,
      hanzi: item.hanzi,
      pinyin: item.pinyin,
      hanViet: item.hanViet,
      meaning: item.meaning,
      exampleHanzi: item.exampleHanzi,
      examplePinyin: item.examplePinyin,
      exampleMeaning: item.exampleMeaning,
      sourceLabel: 'HSK 1 (3.0)',
      sourceKind: 'vocab',
    });
  }

  // 2. Default Flashcards (bao gồm HSK 1-3)
  for (const fc of DEFAULT_FLASHCARDS) {
    pushEntry({
      id: `fc-${fc.id}`,
      hanzi: fc.hanzi,
      pinyin: fc.pinyin,
      hanViet: fc.han_viet,
      meaning: fc.meaning,
      exampleHanzi: fc.example_sentence,
      examplePinyin: fc.example_pinyin,
      exampleMeaning: fc.example_meaning,
      sourceLabel: `HSK ${fc.hsk_level}`,
      sourceKind: 'vocab',
    });
  }

  // 3. Kho 40 câu giao tiếp thực tế
  for (const sentence of DAILY_40_SENTENCES) {
    pushEntry({
      id: `daily-${sentence.id}`,
      hanzi: sentence.hanzi,
      pinyin: sentence.pinyin,
      hanViet: sentence.hanViet,
      meaning: sentence.meaning,
      sourceLabel: '40 Câu Thực Tế',
      sourceKind: 'sentence',
    });
  }

  // 4. Từ điển chữ Hán đơn lẻ (bổ sung từng chữ Hán gốc)
  for (const h of HANZI_DICTIONARY) {
    const firstExample = h.examples[0];
    pushEntry({
      id: `char-${h.char}`,
      hanzi: h.char,
      pinyin: h.pinyin,
      hanViet: h.hanViet,
      meaning: h.meaning,
      exampleHanzi: firstExample?.word,
      examplePinyin: firstExample?.pinyin,
      exampleMeaning: firstExample?.meaning,
      sourceLabel: 'Chữ Hán đơn',
      sourceKind: 'hanzi',
    });
  }

  // 5. Mẫu câu ví dụ từ 25 cấu trúc ngữ pháp HSK 1
  for (const g of HSK1_GRAMMAR_25_RULES) {
    const ex = g.examples[0];
    if (ex) {
      pushEntry({
        id: `gram-${g.id}`,
        hanzi: ex.hanzi,
        pinyin: ex.pinyin,
        hanViet: '',
        meaning: `${ex.meaning} — (${g.title})`,
        sourceLabel: 'Mẫu câu HSK 1',
        sourceKind: 'grammar',
      });
    }
  }

  return entries;
}

export const QUICK_LOOKUP_ENTRIES: ReadonlyArray<QuickLookupEntry> = buildQuickLookupIndex();

export function searchQuickLookup(rawQuery: string, limit = 36): QuickLookupEntry[] {
  const trimmed = rawQuery.trim();
  if (!trimmed) return [];

  const normText = normalizeVietnameseText(trimmed);
  const pinyinQuery = buildPinyinSearchKeys(trimmed);
  const compactQuery = pinyinQuery.compact || normText.replace(/\s+/g, '');
  const lowerQuery = trimmed.toLowerCase();

  const scored: { entry: QuickLookupEntry; score: number }[] = [];

  for (const entry of QUICK_LOOKUP_ENTRIES) {
    let score = 0;

    // 1. Khớp Chữ Hán
    if (entry.searchHanzi === lowerQuery) {
      score = 120;
    } else if (entry.searchHanzi.includes(lowerQuery)) {
      score = entry.sourceKind === 'vocab' ? 95 : 85;
    }

    // 2. Khớp Pinyin (có dấu hoặc không dấu, có khoảng trắng hoặc viết liền như "nihao")
    if (score === 0 && compactQuery.length > 0) {
      if (
        entry.searchPinyinCompact === compactQuery ||
        entry.searchPinyinAltCompact === compactQuery ||
        entry.searchPinyinSpaced === normText
      ) {
        score = entry.sourceKind === 'vocab' ? 115 : 105;
      } else if (
        entry.searchPinyinCompact.startsWith(compactQuery) ||
        entry.searchPinyinSpaced.startsWith(normText)
      ) {
        score = 88;
      } else if (
        entry.searchPinyinCompact.includes(compactQuery) ||
        entry.searchPinyinAltCompact.includes(compactQuery) ||
        entry.searchPinyinSpaced.includes(normText)
      ) {
        score = 68;
      }
    }

    // 3. Khớp Âm Hán-Việt
    if (score === 0 && normText.length > 0 && entry.searchHanViet) {
      if (entry.searchHanViet === normText) {
        score = 92;
      } else if (entry.searchHanViet.includes(normText)) {
        score = 72;
      }
    }

    // 4. Khớp Nghĩa tiếng Việt
    if (score === 0 && normText.length > 0) {
      if (entry.searchMeaning === normText) {
        score = 90;
      } else if (entry.searchMeaning.includes(normText)) {
        score = entry.sourceKind === 'vocab' ? 76 : 64;
      }
    }

    if (score > 0) {
      // Ưu tiên từ ngắn/đúng trọng tâm trước
      const lengthPenalty = Math.min(10, Math.floor(Array.from(entry.hanzi).length / 3));
      scored.push({ entry, score: score - lengthPenalty });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.entry);
}

export function searchRadicals214(
  rawQuery: string,
  strokeFilter: number | 'all' = 'all'
): KangxiRadicalEntry[] {
  const trimmed = rawQuery.trim();
  const norm = normalizeVietnameseText(trimmed);
  const compact = norm.replace(/\s+/g, '');
  const numericQuery = compact.replace(/^#/, '');
  const pinyinQuery = buildPinyinSearchKeys(trimmed);
  const queryPinyinCompact = pinyinQuery.compact || compact;
  const queryPinyinAltCompact = pinyinQuery.altCompact || compact;
  const lowerRaw = trimmed.toLowerCase();

  return RADICALS_214.filter((item) => {
    if (strokeFilter !== 'all' && item.strokes !== strokeFilter) {
      return false;
    }
    if (!trimmed) return true;

    const cleanVariants = extractCleanVariantGlyphs(item.variants);
    const glyphMatch =
      item.radical.includes(trimmed) ||
      trimmed.includes(item.radical) ||
      cleanVariants.some((v) => v.includes(trimmed) || trimmed.includes(v)) ||
      (item.variants?.some((v) => v.toLowerCase().includes(lowerRaw)) ?? false);

    if (glyphMatch) return true;

    if (numericQuery && /^\d+$/.test(numericQuery) && String(item.number) === numericQuery) {
      return true;
    }

    const itemPinyinKeys = buildPinyinSearchKeys(item.pinyin);
    const pinyinMatch =
      item.pinyin.toLowerCase().includes(lowerRaw) ||
      (queryPinyinCompact.length > 0 &&
        (itemPinyinKeys.compact.includes(queryPinyinCompact) ||
          itemPinyinKeys.altCompact.includes(queryPinyinCompact) ||
          itemPinyinKeys.compact.includes(queryPinyinAltCompact)));

    if (pinyinMatch) return true;

    const hanVietNorm = normalizeVietnameseText(item.hanViet);
    const meaningNorm = normalizeVietnameseText(item.meaning);
    const sampleMatch = item.sampleChars.some((c) => c.includes(trimmed));

    return hanVietNorm.includes(norm) || meaningNorm.includes(norm) || sampleMatch;
  });
}

const HSK1_VOCAB_BY_RADICAL_MAP: Map<number, QuickLookupEntry[]> = (() => {
  const map = new Map<number, QuickLookupEntry[]>();
  const hsk1Entries = QUICK_LOOKUP_ENTRIES.filter(
    (e) => e.sourceLabel === 'HSK 1 (3.0)' || e.sourceLabel === 'HSK 1'
  );

  for (const entry of hsk1Entries) {
    const matchedNumbers = new Set<number>();
    const parts = decomposeHanziRadicals(entry.hanzi);
    for (const part of parts) {
      if (part.kangxiRadical) {
        matchedNumbers.add(part.kangxiRadical.number);
      }
    }

    // Kiểm tra thêm ký tự bộ thủ trực tiếp hoặc biến thể đơn nghĩa có mặt trong chữ HSK 1
    const chars = Array.from(entry.hanzi);
    for (const rad of RADICALS_214) {
      if (matchedNumbers.has(rad.number)) continue;
      if (chars.includes(rad.radical)) {
        matchedNumbers.add(rad.number);
        continue;
      }
      const cleanVars = extractCleanVariantGlyphs(rad.variants);
      if (cleanVars.some((v) => v !== '阝' && chars.includes(v))) {
        matchedNumbers.add(rad.number);
      }
    }

    for (const radNum of matchedNumbers) {
      const list = map.get(radNum) ?? [];
      if (!list.some((item) => item.hanzi === entry.hanzi)) {
        list.push(entry);
        map.set(radNum, list);
      }
    }
  }

  return map;
})();

export function findHsk1VocabForRadical(
  radicalNumber: number,
  limit = 10
): QuickLookupEntry[] {
  const list = HSK1_VOCAB_BY_RADICAL_MAP.get(radicalNumber) ?? [];
  return limit > 0 ? list.slice(0, limit) : list;
}

export function findMatchingRadicalsForQuickLookup(
  rawQuery: string,
  limit = 4
): KangxiRadicalEntry[] {
  const trimmed = rawQuery.trim();
  if (!trimmed) return [];
  const norm = normalizeVietnameseText(trimmed);
  const compact = norm.replace(/\s+/g, '');
  const lowerRaw = trimmed.toLowerCase();

  const matches: { radical: KangxiRadicalEntry; score: number }[] = [];

  for (const r of RADICALS_214) {
    const cleanVars = extractCleanVariantGlyphs(r.variants);
    const pKeys = buildPinyinSearchKeys(r.pinyin);
    const hvNorm = normalizeVietnameseText(r.hanViet);
    let score = 0;

    if (r.radical === trimmed || cleanVars.includes(trimmed)) {
      score = 120;
    } else if (
      pKeys.compact === compact ||
      pKeys.altCompact === compact ||
      r.pinyin.toLowerCase() === lowerRaw
    ) {
      score = 95;
    } else if (hvNorm === norm) {
      score = 90;
    }

    if (score > 0) {
      matches.push({ radical: r, score });
    }
  }

  matches.sort((a, b) => b.score - a.score || a.radical.number - b.radical.number);
  return matches.slice(0, limit).map((m) => m.radical);
}
