import { pinyin } from 'pinyin-pro';

export type SyllableGradeLevel = 'correct' | 'tone_or_near' | 'wrong_or_missing';

export interface AnalyzedHanziToken {
  char: string;
  pinyin: string;
  numberedPinyin: string;
  baseSyllable: string;
  tone: number; // 0 = neutral, 1..4 = Mandarin tones
  initial: string;
  final: string;
}

export interface GradedCharacterResult {
  index: number;
  targetChar: string;
  targetPinyin: string;
  targetBase: string;
  targetTone: number;
  targetInitial: string;
  targetFinal: string;
  recognizedChar: string | null;
  recognizedPinyin: string | null;
  recognizedTone: number | null;
  recognizedInitial: string | null;
  recognizedFinal: string | null;
  status: SyllableGradeLevel;
  scoreWeight: number;
  reason: string;
}

export interface PronunciationGradeReport {
  targetSentence: string;
  recognizedText: string;
  overallScore: number; // 0..100
  correctCount: number;
  nearCount: number;
  wrongCount: number;
  extraWordCount: number;
  tokens: GradedCharacterResult[];
  summaryComment: string;
}

const HANZI_CHAR_REGEX = /^[\u4e00-\u9fff\u3400-\u4dbf]$/;

export function extractHanziString(text: string): string {
  return Array.from(text)
    .filter((ch) => HANZI_CHAR_REGEX.test(ch))
    .join('');
}

export function getToneMarkedPinyin(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  return pinyin(trimmed, {
    toneSandhi: { yi: true, bu: true, thirdTone: true },
  });
}

export function getNumberedTonePinyin(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  return pinyin(trimmed, {
    toneType: 'num',
    toneSandhi: { yi: true, bu: true, thirdTone: true },
  });
}

function stripToneMarks(syllable: string): string {
  return syllable
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ü/g, 'v')
    .toLowerCase()
    .trim();
}

export function analyzeHanziSequence(text: string): AnalyzedHanziToken[] {
  const hanziOnly = extractHanziString(text);
  if (!hanziOnly) return [];

  const data = pinyin(hanziOnly, {
    type: 'all',
    toneSandhi: { yi: true, bu: true, thirdTone: true },
  });

  const numberedList = pinyin(hanziOnly, {
    type: 'array',
    toneType: 'num',
    toneSandhi: { yi: true, bu: true, thirdTone: true },
  });

  return data.map((item, idx) => ({
    char: item.origin,
    pinyin: item.pinyin || item.origin,
    numberedPinyin:
      numberedList[idx] ||
      `${stripToneMarks(item.pinyin || '')}${typeof item.num === 'number' ? item.num : 0}`,
    baseSyllable: stripToneMarks(item.pinyin || ''),
    tone: typeof item.num === 'number' ? item.num : 0,
    initial: (item.initial || '').toLowerCase(),
    final: (item.final || '').toLowerCase(),
  }));
}

const CONFUSABLE_INITIAL_PAIRS: ReadonlyArray<[string, string]> = [
  ['zh', 'z'],
  ['ch', 'c'],
  ['sh', 's'],
  ['n', 'l'],
  ['q', 'ch'],
  ['x', 's'],
  ['j', 'z'],
  ['j', 'q'],
  ['zh', 'j'],
  ['sh', 'x'],
  ['f', 'h'],
  ['r', 'l'],
  ['b', 'p'],
  ['d', 't'],
  ['g', 'k'],
  ['z', 'c'],
  ['zh', 'ch'],
];

const CONFUSABLE_FINAL_PAIRS: ReadonlyArray<[string, string]> = [
  ['an', 'ang'],
  ['en', 'eng'],
  ['in', 'ing'],
  ['ian', 'iang'],
  ['uan', 'uang'],
  ['u', 'v'],
  ['u', 'ü'],
  ['ou', 'uo'],
  ['ie', 'ei'],
  ['ui', 'iu'],
];

function isPairInSet(a: string, b: string, pairs: ReadonlyArray<[string, string]>): boolean {
  if (!a || !b || a === b) return false;
  return pairs.some(([x, y]) => (a === x && b === y) || (a === y && b === x));
}

function isNearSyllable(a: AnalyzedHanziToken, b: AnalyzedHanziToken): {
  near: boolean;
  detail: string;
} {
  // Exact same base syllable with different tone
  if (a.baseSyllable && a.baseSyllable === b.baseSyllable && a.tone !== b.tone) {
    return {
      near: true,
      detail: `Đúng âm tiết "${a.baseSyllable}", nhưng lệch thanh điệu (mẫu thanh ${formatToneName(
        a.tone
      )}, máy nghe thành thanh ${formatToneName(b.tone)}).`,
    };
  }

  // Same final, confusable initial
  if (
    a.final &&
    a.final === b.final &&
    isPairInSet(a.initial, b.initial, CONFUSABLE_INITIAL_PAIRS)
  ) {
    return {
      near: true,
      detail: `Nhầm cặp thanh mẫu dễ lẫn "${a.initial}" ↔ "${b.initial}" (mẫu ${a.pinyin}, máy nghe ${b.pinyin}).`,
    };
  }

  // Same initial, confusable final (e.g., an/ang, en/eng, in/ing)
  if (
    a.initial === b.initial &&
    isPairInSet(a.final, b.final, CONFUSABLE_FINAL_PAIRS)
  ) {
    return {
      near: true,
      detail: `Nhầm cặp vận mẫu mũi trước/sau "${a.final}" ↔ "${b.final}" (mẫu ${a.pinyin}, máy nghe ${b.pinyin}).`,
    };
  }

  // Close Levenshtein distance (<= 1) on base syllable
  if (a.baseSyllable && b.baseSyllable && levenshtein(a.baseSyllable, b.baseSyllable) <= 1) {
    return {
      near: true,
      detail: `Âm gần giống (${a.pinyin} vs ${b.pinyin})${
        a.tone !== b.tone
          ? `, kèm lệch thanh ${formatToneName(a.tone)} → ${formatToneName(b.tone)}`
          : ''
      }.`,
    };
  }

  return { near: false, detail: '' };
}

function formatToneName(tone: number): string {
  return tone === 0 ? 'nhẹ' : `${tone}`;
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;
  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function isExactAudioMatch(target: AnalyzedHanziToken, rec: AnalyzedHanziToken): boolean {
  if (target.char === rec.char) return true;
  if (target.baseSyllable && target.baseSyllable === rec.baseSyllable) {
    if (target.tone === rec.tone) return true;
    // Allow spoken tone sandhi tolerance on 一 / 不 / neutral particles
    if ((target.char === '一' || target.char === '不') && rec.tone > 0) return true;
    if (target.tone === 0 && rec.tone > 0) return true;
  }
  return false;
}

function pairAlignmentScore(target: AnalyzedHanziToken, rec: AnalyzedHanziToken): number {
  if (target.char === rec.char) return 5;
  if (isExactAudioMatch(target, rec)) return 4;
  if (isNearSyllable(target, rec).near) return 2;
  return -2;
}

/**
 * Aligns target Hanzi tokens and recognized speech tokens using Needleman-Wunsch / LCS DP
 * so omitted or extra recognized syllables never cascade into false mismatches down the sentence.
 */
export function gradePronunciation(
  targetSentence: string,
  recognizedText: string
): PronunciationGradeReport {
  const targetTokens = analyzeHanziSequence(targetSentence);
  const recTokens = analyzeHanziSequence(recognizedText);

  const n = targetTokens.length;
  const m = recTokens.length;

  if (n === 0) {
    return {
      targetSentence,
      recognizedText,
      overallScore: 0,
      correctCount: 0,
      nearCount: 0,
      wrongCount: 0,
      extraWordCount: m,
      tokens: [],
      summaryComment: 'Chưa có chữ Hán hợp lệ trong câu mẫu.',
    };
  }

  const gapPenalty = -1.2;
  const dp: number[][] = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));
  const trace: Array<Array<'diag' | 'up' | 'left'>> = Array.from({ length: n + 1 }, () =>
    Array(m + 1).fill('diag')
  );

  for (let i = 1; i <= n; i += 1) {
    dp[i][0] = i * gapPenalty;
    trace[i][0] = 'up';
  }
  for (let j = 1; j <= m; j += 1) {
    dp[0][j] = j * gapPenalty;
    trace[0][j] = 'left';
  }

  for (let i = 1; i <= n; i += 1) {
    for (let j = 1; j <= m; j += 1) {
      const diag = dp[i - 1][j - 1] + pairAlignmentScore(targetTokens[i - 1], recTokens[j - 1]);
      const up = dp[i - 1][j] + gapPenalty;
      const left = dp[i][j - 1] + gapPenalty;

      if (diag >= up && diag >= left) {
        dp[i][j] = diag;
        trace[i][j] = 'diag';
      } else if (up >= left) {
        dp[i][j] = up;
        trace[i][j] = 'up';
      } else {
        dp[i][j] = left;
        trace[i][j] = 'left';
      }
    }
  }

  // Backtrack alignment
  const matchedRecForTarget: Array<AnalyzedHanziToken | null> = Array(n).fill(null);
  let matchedRecCount = 0;
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && trace[i][j] === 'diag') {
      matchedRecForTarget[i - 1] = recTokens[j - 1];
      matchedRecCount += 1;
      i -= 1;
      j -= 1;
    } else if (i > 0 && (j === 0 || trace[i][j] === 'up')) {
      matchedRecForTarget[i - 1] = null;
      i -= 1;
    } else {
      j -= 1;
    }
  }

  let correctCount = 0;
  let nearCount = 0;
  let wrongCount = 0;
  let totalPoints = 0;

  const gradedTokens: GradedCharacterResult[] = targetTokens.map((t, idx) => {
    const r = matchedRecForTarget[idx];
    if (!r) {
      wrongCount += 1;
      return {
        index: idx,
        targetChar: t.char,
        targetPinyin: t.pinyin,
        targetBase: t.baseSyllable,
        targetTone: t.tone,
        targetInitial: t.initial,
        targetFinal: t.final,
        recognizedChar: null,
        recognizedPinyin: null,
        recognizedTone: null,
        recognizedInitial: null,
        recognizedFinal: null,
        status: 'wrong_or_missing',
        scoreWeight: 0,
        reason: `Bỏ sót âm tiết "${t.char}" (${t.pinyin}, thanh ${formatToneName(t.tone)}).`,
      };
    }

    if (isExactAudioMatch(t, r)) {
      correctCount += 1;
      totalPoints += 100;
      const homophoneNote =
        t.char !== r.char
          ? ` (máy ghi chữ đồng âm "${r.char}" cùng âm ${r.pinyin})`
          : '';
      return {
        index: idx,
        targetChar: t.char,
        targetPinyin: t.pinyin,
        targetBase: t.baseSyllable,
        targetTone: t.tone,
        targetInitial: t.initial,
        targetFinal: t.final,
        recognizedChar: r.char,
        recognizedPinyin: r.pinyin,
        recognizedTone: r.tone,
        recognizedInitial: r.initial,
        recognizedFinal: r.final,
        status: 'correct',
        scoreWeight: 100,
        reason: `Phát âm chuẩn xác thanh ${formatToneName(t.tone)} (${t.pinyin})${homophoneNote}.`,
      };
    }

    const nearCheck = isNearSyllable(t, r);
    if (nearCheck.near) {
      nearCount += 1;
      totalPoints += 55;
      return {
        index: idx,
        targetChar: t.char,
        targetPinyin: t.pinyin,
        targetBase: t.baseSyllable,
        targetTone: t.tone,
        targetInitial: t.initial,
        targetFinal: t.final,
        recognizedChar: r.char,
        recognizedPinyin: r.pinyin,
        recognizedTone: r.tone,
        recognizedInitial: r.initial,
        recognizedFinal: r.final,
        status: 'tone_or_near',
        scoreWeight: 55,
        reason: nearCheck.detail,
      };
    }

    wrongCount += 1;
    return {
      index: idx,
      targetChar: t.char,
      targetPinyin: t.pinyin,
      targetBase: t.baseSyllable,
      targetTone: t.tone,
      targetInitial: t.initial,
      targetFinal: t.final,
      recognizedChar: r.char,
      recognizedPinyin: r.pinyin,
      recognizedTone: r.tone,
      recognizedInitial: r.initial,
      recognizedFinal: r.final,
      status: 'wrong_or_missing',
      scoreWeight: 0,
      reason: `Sai âm tiết: cần đọc "${t.char}" (${t.pinyin}, thanh ${formatToneName(
        t.tone
      )}), máy nhận thành "${r.char}" (${r.pinyin}, thanh ${formatToneName(r.tone)}).`,
    };
  });

  const extraWordCount = Math.max(0, m - matchedRecCount);
  const rawScore = Math.round(totalPoints / n);
  const extraPenalty = extraWordCount > 2 ? Math.min(10, (extraWordCount - 2) * 2) : 0;
  const overallScore = Math.max(0, Math.min(100, rawScore - extraPenalty));

  let summaryComment = 'Hãy bấm vào từng chữ chưa đạt để nghe lại mẫu 0.75x và đọc lại chậm hơn.';
  if (overallScore >= 90) {
    summaryComment = 'Xuất sắc! Phát âm thanh điệu và âm đầu/vần rất chuẩn xác như người Bắc Kinh.';
  } else if (overallScore >= 75) {
    summaryComment =
      'Khá tốt! Bạn đã đọc đúng phần lớn câu, chỉ cần chỉnh nhẹ vài âm tiết lệch thanh điệu.';
  } else if (overallScore >= 50) {
    summaryComment =
      'Đạt mức trung bình. Chú ý nghe mẫu từng chữ bị đánh dấu vàng/nâu để giữ chắc thanh điệu.';
  }

  return {
    targetSentence,
    recognizedText,
    overallScore,
    correctCount,
    nearCount,
    wrongCount,
    extraWordCount,
    tokens: gradedTokens,
    summaryComment,
  };
}
