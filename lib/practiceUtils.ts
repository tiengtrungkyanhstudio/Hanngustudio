import { normalizeVocabList, type Lesson, type VocabItem } from '@/lib/types';

export function shuffleArray<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function formatShortLessonTitle(title: string): string {
  const trimmed = title.trim();
  if (!trimmed) return 'Bài học';
  const colonIdx = trimmed.indexOf(':');
  if (colonIdx > 0 && colonIdx <= 14) {
    return trimmed.slice(0, colonIdx).trim();
  }
  const dashIdx = trimmed.indexOf(' - ');
  if (dashIdx > 0 && dashIdx <= 14) {
    return trimmed.slice(0, dashIdx).trim();
  }
  return trimmed.length > 22 ? `${trimmed.slice(0, 21)}…` : trimmed;
}

export interface ClozeQuestion {
  id: string;
  lessonId: string;
  lessonTitle: string;
  fullSentence: string;
  blankSentence: string;
  targetHanzi: string;
  targetPinyin: string;
  targetMeaning: string;
  sentenceMeaning: string;
  options: string[];
}

export type RuleCategory = 'grammar' | 'phonetics' | 'writing';

export interface RuleCard {
  id: string;
  category: RuleCategory;
  sourceLabel: string;
  title: string;
  formula: string;
  explanation: string;
  exampleHanzi: string;
  examplePinyin?: string;
  exampleMeaning: string;
}

const HANZI_CHAR_REGEX = /[\u4e00-\u9fff]/;
const HANZI_SEQUENCE_REGEX =
  /[\u4e00-\u9fff][\u4e00-\u9fff，、；：\s]{1,42}[。？！?!]|[\u4e00-\u9fff][\u4e00-\u9fff，、\s]{2,36}[\u4e00-\u9fff]/g;
const VIETNAMESE_DIACRITICS_REGEX =
  /[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ]/i;

function stripMarkdownFormatting(line: string): string {
  return line
    .replace(/^#{1,6}\s+/, '')
    .replace(/^>\s*/, '')
    .replace(/^[-*+]\s+/, '')
    .replace(/^\d+[.)]\s+/, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .trim();
}

function cleanChineseSentence(raw: string): string {
  return raw
    .replace(/^[A-Za-z0-9]{1,3}\s*[:：]\s*/, '')
    .replace(/^["'“”‘’「」『』]+|["'“”‘’「」『』]+$/g, '')
    .replace(/\s+/g, '')
    .trim();
}

function extractChineseAndHintFromLine(rawLine: string): {
  sentence: string;
  meaning: string;
} | null {
  const cleaned = stripMarkdownFormatting(rawLine);
  if (!cleaned || !HANZI_CHAR_REGEX.test(cleaned)) return null;

  // Handle markdown table row: | Chinese | Pinyin | Meaning |
  if (cleaned.startsWith('|') && cleaned.includes('|')) {
    const cells = cleaned
      .split('|')
      .map((c) => c.trim())
      .filter(Boolean);
    const zhCell = cells.find((c) => HANZI_CHAR_REGEX.test(c) && c.replace(/[^\u4e00-\u9fff]/g, '').length >= 3);
    if (!zhCell) return null;
    const viCell = cells.find(
      (c) => c !== zhCell && (VIETNAMESE_DIACRITICS_REGEX.test(c) || !HANZI_CHAR_REGEX.test(c))
    );
    const sentence = cleanChineseSentence(zhCell);
    return sentence.replace(/[^\u4e00-\u9fff]/g, '').length >= 3
      ? { sentence, meaning: viCell ?? '' }
      : null;
  }

  // Try splitting Chinese part from separator like — / – / - / :
  const sepMatch = cleaned.match(/^(.+?)\s*(?:—|–|->|=>|:\s)\s*(.+)$/);
  if (sepMatch && HANZI_CHAR_REGEX.test(sepMatch[1])) {
    const left = sepMatch[1]
      .replace(/\([^)]*\)/g, '')
      .replace(/（[^）]*）/g, '')
      .trim();
    const sentence = cleanChineseSentence(left);
    const right = sepMatch[2].trim();
    if (sentence.replace(/[^\u4e00-\u9fff]/g, '').length >= 3) {
      return {
        sentence,
        meaning: HANZI_CHAR_REGEX.test(right) ? '' : right,
      };
    }
  }

  // Find longest/best Chinese sentence segment inside the line
  const matches = cleaned.match(HANZI_SEQUENCE_REGEX);
  if (matches && matches.length > 0) {
    const candidate = cleanChineseSentence(matches[0]);
    const hanziCount = candidate.replace(/[^\u4e00-\u9fff]/g, '').length;
    if (hanziCount >= 3) {
      // Look for Vietnamese meaning in parentheses or trailing text
      let meaning = '';
      const parenMatches = cleaned.match(/\(([^)]+)\)/g) ?? [];
      for (const p of parenMatches) {
        const inner = p.slice(1, -1).trim();
        if (VIETNAMESE_DIACRITICS_REGEX.test(inner) && !HANZI_CHAR_REGEX.test(inner)) {
          meaning = inner;
          break;
        }
      }
      if (!meaning) {
        const trailing = cleaned.slice(cleaned.indexOf(matches[0]) + matches[0].length).trim();
        const cleanedTrailing = trailing.replace(/^[-–—:()（）\s]+/, '').trim();
        if (cleanedTrailing && !HANZI_CHAR_REGEX.test(cleanedTrailing)) {
          meaning = cleanedTrailing;
        }
      }
      return { sentence: candidate, meaning };
    }
  }

  return null;
}

export function extractClozeSentences(
  targetLessons: Lesson[],
  allPublishedLessons: Lesson[]
): ClozeQuestion[] {
  const buildFromLessons = (lessonsToScan: Lesson[], fallbackVocabPool: VocabItem[]): ClozeQuestion[] => {
    const questions: ClozeQuestion[] = [];
    const seenSentences = new Set<string>();

    const allVocabHanzi = Array.from(
      new Set(fallbackVocabPool.map((v) => v.hanzi.trim()).filter(Boolean))
    );

    for (const lesson of lessonsToScan) {
      const lessonVocab = normalizeVocabList(lesson.vocab_list);
      const combinedVocab = [...lessonVocab, ...fallbackVocabPool];
      // Prefer longer multi-character vocab words first for meaningful blanks
      const sortedCandidates = [...combinedVocab]
        .filter((v) => v.hanzi.trim().length >= 1)
        .sort((a, b) => b.hanzi.trim().length - a.hanzi.trim().length);

      const lines = (lesson.content_markdown ?? '').split('\n');
      for (const line of lines) {
        const extracted = extractChineseAndHintFromLine(line);
        if (!extracted) continue;

        const { sentence, meaning } = extracted;
        const pureHanzi = sentence.replace(/[^\u4e00-\u9fff]/g, '');
        if (pureHanzi.length < 3 || pureHanzi.length > 48) continue;
        if (seenSentences.has(sentence)) continue;

        // Find a vocab item contained inside sentence (strictly shorter than sentence itself)
        let matchedVocab: VocabItem | null = null;
        for (const candidate of sortedCandidates) {
          const word = candidate.hanzi.trim();
          if (!word || !HANZI_CHAR_REGEX.test(word)) continue;
          if (word.length >= pureHanzi.length) continue;
          if (sentence.includes(word)) {
            matchedVocab = candidate;
            break;
          }
        }

        // If no vocab match from vocab_list, pick a clean 1-2 char Chinese token from sentence
        if (!matchedVocab) {
          const chars = Array.from(pureHanzi);
          if (chars.length < 4) continue;
          const midIdx = Math.floor(chars.length / 2);
          const token = chars.slice(Math.max(0, midIdx - 1), Math.min(chars.length, midIdx + 1)).join('');
          if (!token || !sentence.includes(token)) continue;
          matchedVocab = {
            hanzi: token,
            pinyin: '',
            meaning: meaning || 'Từ còn thiếu trong câu',
          };
        }

        const targetWord = matchedVocab.hanzi.trim();
        const blankSentence = sentence.replace(targetWord, ' ______ ');

        // Build 3 distinct distractors from vocab pool
        const distractorPool = shuffleArray(
          allVocabHanzi.filter((h) => h !== targetWord && HANZI_CHAR_REGEX.test(h))
        );
        const distractors = distractorPool.slice(0, 3);
        const fallbackDistractors = ['什么', '朋友', '喜欢', '今天', '老师', '学习'];
        for (const fb of fallbackDistractors) {
          if (distractors.length >= 3) break;
          if (fb !== targetWord && !distractors.includes(fb)) {
            distractors.push(fb);
          }
        }

        const options = shuffleArray([targetWord, ...distractors.slice(0, 3)]);
        seenSentences.add(sentence);

        questions.push({
          id: `cloze-${lesson.id}-${questions.length}`,
          lessonId: lesson.id,
          lessonTitle: lesson.title,
          fullSentence: sentence,
          blankSentence,
          targetHanzi: targetWord,
          targetPinyin: matchedVocab.pinyin,
          targetMeaning: matchedVocab.meaning,
          sentenceMeaning:
            meaning ||
            (matchedVocab.meaning
              ? `Câu có chứa từ "${matchedVocab.meaning}" (${matchedVocab.pinyin || targetWord})`
              : ''),
          options,
        });
      }
    }

    return questions;
  };

  const fullVocabPool = allPublishedLessons.flatMap((l) => normalizeVocabList(l.vocab_list));
  const primary = buildFromLessons(targetLessons, fullVocabPool);
  if (primary.length > 0) {
    return shuffleArray(primary);
  }

  // Fallback to scanning all published lessons if specific lesson markdown had no dialogue sentences
  if (targetLessons.length < allPublishedLessons.length) {
    return shuffleArray(buildFromLessons(allPublishedLessons, fullVocabPool));
  }

  return [];
}

export function extractGrammarRulesFromLessons(lessons: Lesson[]): RuleCard[] {
  const cards: RuleCard[] = [];

  for (const lesson of lessons) {
    const md = lesson.content_markdown ?? '';
    if (!md.trim()) continue;

    const lines = md.split('\n');
    let currentHeading = '';
    let buffer: string[] = [];

    const flushBlock = (heading: string, bodyLines: string[], idx: number) => {
      const cleanedLines = bodyLines
        .map((l) => stripMarkdownFormatting(l))
        .filter((l) => l.length > 0);
      if (cleanedLines.length === 0) return;

      const headingLower = heading.toLowerCase();
      const isDialogueOnly =
        headingLower.includes('hội thoại') && !headingLower.includes('ngữ pháp');
      if (isDialogueOnly) return;

      // Look for a Chinese example inside the block
      let exampleHanzi = '';
      let exampleMeaning = '';
      for (const l of cleanedLines) {
        const parsed = extractChineseAndHintFromLine(l);
        if (parsed) {
          exampleHanzi = parsed.sentence;
          exampleMeaning = parsed.meaning;
          break;
        }
        const match = l.match(/[\u4e00-\u9fff][\u4e00-\u9fff\s，。？！?!]{1,30}/);
        if (match && !exampleHanzi) {
          exampleHanzi = match[0].trim();
        }
      }

      // If there's no Chinese text at all in this section and it's not clearly grammar, skip
      const combinedBody = cleanedLines.join(' · ');
      const isGrammarLike =
        headingLower.includes('ngữ pháp') ||
        headingLower.includes('cấu trúc') ||
        headingLower.includes('mẫu câu') ||
        headingLower.includes('quy tắc') ||
        headingLower.includes('cách dùng') ||
        headingLower.includes('trọng tâm') ||
        combinedBody.includes('+') ||
        HANZI_CHAR_REGEX.test(combinedBody);

      if (!isGrammarLike) return;

      const formulaLine =
        cleanedLines.find((l) => l.includes('+') || l.includes('=') || l.includes('...')) ??
        cleanedLines[0];

      const explanationText = cleanedLines
        .filter((l) => l !== formulaLine)
        .slice(0, 3)
        .join(' — ');

      if (!exampleHanzi) {
        const vocab = normalizeVocabList(lesson.vocab_list);
        if (vocab[0]) {
          exampleHanzi = vocab[0].hanzi;
          exampleMeaning = `${vocab[0].pinyin ? `${vocab[0].pinyin} · ` : ''}${vocab[0].meaning}`;
        }
      }

      cards.push({
        id: `grammar-${lesson.id}-${idx}`,
        category: 'grammar',
        sourceLabel: formatShortLessonTitle(lesson.title),
        title: heading || `Trọng tâm ${formatShortLessonTitle(lesson.title)}`,
        formula: formulaLine,
        explanation: explanationText || combinedBody,
        exampleHanzi,
        exampleMeaning,
      });
    };

    let blockCounter = 0;
    for (const line of lines) {
      const headingMatch = line.match(/^#{1,4}\s+(.+)$/);
      if (headingMatch) {
        if (buffer.length > 0) {
          flushBlock(currentHeading, buffer, blockCounter++);
          buffer = [];
        }
        currentHeading = stripMarkdownFormatting(headingMatch[1]);
      } else {
        buffer.push(line);
      }
    }
    if (buffer.length > 0) {
      flushBlock(currentHeading, buffer, blockCounter++);
    }

    // Also inspect bold bullet rules like: - **Cấu trúc ...**: ...
    for (let i = 0; i < lines.length; i += 1) {
      const boldBullet = lines[i].match(/^[-*+\d.]+\s*\*\*([^*]+)\*\*\s*[:：—-]?\s*(.+)$/);
      if (boldBullet) {
        const title = boldBullet[1].trim();
        const rest = stripMarkdownFormatting(boldBullet[2]);
        const alreadyIncluded = cards.some(
          (c) => c.sourceLabel === formatShortLessonTitle(lesson.title) && c.title === title
        );
        if (!alreadyIncluded && (rest.includes('+') || HANZI_CHAR_REGEX.test(rest) || HANZI_CHAR_REGEX.test(title))) {
          const ex = extractChineseAndHintFromLine(rest);
          cards.push({
            id: `grammar-b-${lesson.id}-${i}`,
            category: 'grammar',
            sourceLabel: formatShortLessonTitle(lesson.title),
            title,
            formula: rest.split(/[—–]/)[0]?.trim() || rest,
            explanation: rest,
            exampleHanzi: ex?.sentence || (title.match(/[\u4e00-\u9fff]+/)?.[0] ?? ''),
            exampleMeaning: ex?.meaning || '',
          });
        }
      }
    }
  }

  // Deduplicate by title + formula
  const seen = new Set<string>();
  return cards.filter((c) => {
    const key = `${c.title}::${c.formula}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export const PHONETICS_RULE_CARDS: RuleCard[] = [
  {
    id: 'phon-tone3-sandhi',
    category: 'phonetics',
    sourceLabel: 'Biến điệu thanh 3',
    title: 'Hai thanh 3 đi liền nhau (3 + 3 → 2 + 3)',
    formula: 'Thanh 3 + Thanh 3  →  Thanh 2 + Thanh 3',
    explanation:
      'Khi hai âm tiết đều mang thanh 3 đứng cạnh nhau, âm tiết đứng trước đọc thành thanh 2 (dấu sắc đi lên), âm tiết sau giữ nguyên thanh 3.',
    exampleHanzi: '你好',
    examplePinyin: 'nǐ hǎo → ní hǎo',
    exampleMeaning: 'Xin chào (đọc là ní hǎo)',
  },
  {
    id: 'phon-three-tone3',
    category: 'phonetics',
    sourceLabel: 'Biến điệu thanh 3',
    title: 'Ba thanh 3 đi liền nhau (3 + 3 + 3)',
    formula: '3 + 3 + 3  →  2 + 2 + 3  hoặc  3(nửa) + 2 + 3',
    explanation:
      'Tùy nhịp ngắt nghĩa: nếu 2 chữ đầu kết hợp thành 1 từ (như 很喜欢), đọc 2 + 2 + 3; nếu tách 1 + 2 (như 我很好), đọc nửa thanh 3 + thanh 2 + thanh 3.',
    exampleHanzi: '我很好',
    examplePinyin: 'wǒ hěn hǎo → wǒ hén hǎo',
    exampleMeaning: 'Tôi rất khỏe',
  },
  {
    id: 'phon-bu-sandhi',
    category: 'phonetics',
    sourceLabel: 'Biến điệu chữ 不',
    title: 'Biến điệu của 不 (bù → bú)',
    formula: '不 (bù) + Thanh 4  →  bú + Thanh 4',
    explanation:
      'Chữ 不 vốn mang thanh 4 (bù). Khi đứng trước một âm tiết khác mang thanh 4, 不 đổi thành thanh 2 (bú). Trước thanh 1, 2, 3 vẫn giữ là bù.',
    exampleHanzi: '不是',
    examplePinyin: 'bù shì → bú shì',
    exampleMeaning: 'Không phải (đọc là bú shì)',
  },
  {
    id: 'phon-yi-sandhi',
    category: 'phonetics',
    sourceLabel: 'Biến điệu chữ 一',
    title: 'Biến điệu của 一 (yī → yí / yì)',
    formula: '一 + Thanh 4 → yí  |  一 + Thanh 1/2/3 → yì  |  Đếm số → yī',
    explanation:
      'Khi đếm số hoặc đứng cuối từ đọc thanh 1 (yī). Đứng trước thanh 4 đọc thành thanh 2 (yí, ví dụ 一个 yí gè). Đứng trước thanh 1, 2, 3 đọc thành thanh 4 (yì, ví dụ 一起 yìqǐ).',
    exampleHanzi: '一个人',
    examplePinyin: 'yī gè rén → yí gè rén',
    exampleMeaning: 'Một người (一 trước thanh 4 đọc là yí)',
  },
  {
    id: 'phon-aspiration',
    category: 'phonetics',
    sourceLabel: 'Phát âm phụ âm đầu',
    title: 'Phân biệt âm bật hơi và không bật hơi',
    formula: 'Không bật hơi: b, d, g, j, zh, z  ↔  Bật hơi: p, t, k, q, ch, c',
    explanation:
      'Nhóm b/d/g/j/zh/z phát âm nhẹ, không đẩy luồng hơi mạnh ra miệng. Nhóm p/t/k/q/ch/c phải bật luồng hơi rõ rệt (thử đặt tờ giấy trước miệng sẽ thấy giấy rung).',
    exampleHanzi: '爸爸怕',
    examplePinyin: 'bàba pà',
    exampleMeaning: 'Bố sợ (b không bật hơi, p bật hơi mạnh)',
  },
  {
    id: 'phon-jqx-umlaut',
    category: 'phonetics',
    sourceLabel: 'Quy tắc ghép Pinyin',
    title: 'Nhóm j, q, x đi với vận mẫu ü',
    formula: 'j / q / x + ü  →  ju, qu, xu (bỏ hai dấu chấm trên u)',
    explanation:
      'Nhóm j, q, x không bao giờ đi với u thường. Khi viết ju, qu, xu thì luôn phải tròn môi đọc là ü. Chỉ n và l giữ nguyên dấu hai chấm (nü, lü) để phân biệt với nu, lu.',
    exampleHanzi: '去学校',
    examplePinyin: 'qù xuéxiào',
    exampleMeaning: 'Đi đến trường (qu = qü, xu = xü)',
  },
  {
    id: 'phon-retroflex',
    category: 'phonetics',
    sourceLabel: 'Phát âm chuẩn Bắc Kinh',
    title: 'Âm đầu lưỡi z/c/s và âm uốn lưỡi zh/ch/sh/r',
    formula: 'z, c, s (đầu lưỡi chạm răng)  ↔  zh, ch, sh, r (uốn cong đầu lưỡi lên ngạc)',
    explanation:
      'Trong tiếng phổ thông Bắc Kinh (zh-CN), nhóm zh/ch/sh/r phải cong đầu lưỡi chạm vòm miệng trên, khác hẳn với z/c/s đặt thẳng đầu lưỡi sau răng cửa.',
    exampleHanzi: '老师早上好',
    examplePinyin: 'lǎoshī zǎoshang hǎo',
    exampleMeaning: 'Chào buổi sáng thầy/cô (sh uốn lưỡi, z thẳng lưỡi)',
  },
  {
    id: 'phon-erhua',
    category: 'phonetics',
    sourceLabel: 'Phát âm chuẩn Bắc Kinh',
    title: 'Thanh nhẹ (轻声) và Âm uốn lưỡi (儿化)',
    formula: 'Âm tiết thanh nhẹ đọc ngắn, nhẹ  |  Vần + r → uốn lưỡi mượt',
    explanation:
      'Các trợ từ 的, 了, 吗, 呢 và âm lặp lại (爸爸, 谢谢) đọc thanh nhẹ ngắn gọn. Từ có đuôi 儿 (như 一点儿 yìdiǎnr, 哪儿 nǎr) đọc nối liền âm r uốn lưỡi ở cuối.',
    exampleHanzi: '一点儿',
    examplePinyin: 'yìdiǎnr',
    exampleMeaning: 'Một chút (đọc nối âm uốn lưỡi ở cuối)',
  },
];

export const WRITING_RULE_CARDS: RuleCard[] = [
  {
    id: 'write-rule-1',
    category: 'writing',
    sourceLabel: '7 quy tắc bút thuận',
    title: 'Quy tắc 1: Ngang trước, sổ sau (先横后竖)',
    formula: 'Nét ngang (一) viết trước  →  Nét sổ dọc (丨) viết sau',
    explanation:
      'Khi nét ngang và nét sổ giao nhau hoặc tạo thành khung chữ, luôn kéo nét ngang từ trái sang phải trước rồi mới kéo nét sổ từ trên xuống dưới.',
    exampleHanzi: '十',
    examplePinyin: 'shí (2 nét)',
    exampleMeaning: 'Số mười: viết nét ngang 一 trước, nét sổ 丨 sau',
  },
  {
    id: 'write-rule-2',
    category: 'writing',
    sourceLabel: '7 quy tắc bút thuận',
    title: 'Quy tắc 2: Phẩy trước, mác sau (先撇后捺)',
    formula: 'Nét phẩy sang trái (丿) trước  →  Nét mác sang phải (㇏) sau',
    explanation:
      'Với các chữ có cặp nét phẩy và mác đối xứng tạo dáng chân đế, luôn đưa nét phẩy xuống bên trái trước rồi mới kéo nét mác sang bên phải.',
    exampleHanzi: '人',
    examplePinyin: 'rén (2 nét)',
    exampleMeaning: 'Con người: nét phẩy 丿 trước, nét mác ㇏ sau (tương tự 大, 天, 八)',
  },
  {
    id: 'write-rule-3',
    category: 'writing',
    sourceLabel: '7 quy tắc bút thuận',
    title: 'Quy tắc 3: Trên trước, dưới sau (从上到下)',
    formula: 'Bộ phận phía trên viết trước  →  Bộ phận phía dưới viết sau',
    explanation:
      'Chữ có kết cấu tầng trên - dưới hoặc nhiều nét xếp chồng lên nhau luôn viết tuần tự từ đỉnh chữ đi xuống đáy chữ.',
    exampleHanzi: '三',
    examplePinyin: 'sān (3 nét)',
    exampleMeaning: 'Số ba: viết từ nét ngang trên cùng xuống nét ngang dưới cùng (tương tự 早, 李)',
  },
  {
    id: 'write-rule-4',
    category: 'writing',
    sourceLabel: '7 quy tắc bút thuận',
    title: 'Quy tắc 4: Trái trước, phải sau (从左到右)',
    formula: 'Bộ thủ bên trái viết trước  →  Phần bên phải viết sau',
    explanation:
      'Phần lớn chữ Hán ghép hai bộ trái - phải (như 你, 好, 明, 语) đều hoàn thành trọn vẹn bộ bên trái trước khi chuyển sang viết phần bên phải.',
    exampleHanzi: '好',
    examplePinyin: 'hǎo (6 nét)',
    exampleMeaning: 'Tốt/Khỏe: viết hết bộ Nữ (女) bên trái rồi mới viết bộ Tử (子) bên phải',
  },
  {
    id: 'write-rule-5',
    category: 'writing',
    sourceLabel: '7 quy tắc bút thuận',
    title: 'Quy tắc 5: Ngoài trước, trong sau (从外到内)',
    formula: 'Khung bao ngoài viết trước  →  Nội dung bên trong viết sau',
    explanation:
      'Với các chữ có khung bao phía trên hoặc hai bên (như 同, 问, 风, 月), viết nét bao bên ngoài trước rồi mới điền phần lõi bên trong.',
    exampleHanzi: '问',
    examplePinyin: 'wèn (6 nét)',
    exampleMeaning: 'Hỏi: viết bộ Môn (门) bên ngoài trước, chữ Khẩu (口) bên trong sau',
  },
  {
    id: 'write-rule-6',
    category: 'writing',
    sourceLabel: '7 quy tắc bút thuận',
    title: 'Quy tắc 6: Vào trước, đóng sau (先里头后封口)',
    formula: 'Viết 3 cạnh khung → Điền phần bên trong → Đóng nét đáy cuối cùng',
    explanation:
      'Với khung bao kín 4 mặt (bộ Vi 囗), viết nét sổ trái + ngang gập phải trước, viết hết chữ bên trong, rồi mới kéo nét ngang dưới cùng để đóng cửa.',
    exampleHanzi: '国',
    examplePinyin: 'guó (8 nét)',
    exampleMeaning: 'Đất nước: mở khung 冂 → viết 玉 bên trong → đóng nét ngang đáy 一 cuối cùng',
  },
  {
    id: 'write-rule-7',
    category: 'writing',
    sourceLabel: '7 quy tắc bút thuận',
    title: 'Quy tắc 7: Giữa trước, hai bên sau (先中间后两边)',
    formula: 'Trục đứng ở chính giữa trước  →  Nét trái  →  Nét phải',
    explanation:
      'Với chữ có hình đối xứng quanh một nét trục giữa thẳng đứng (như 小, 水, 山, 办), luôn viết nét giữa làm tâm trước rồi mới thêm hai nét hai bên.',
    exampleHanzi: '小',
    examplePinyin: 'xiǎo (3 nét)',
    exampleMeaning: 'Nhỏ bé: nét sổ móc giữa (亅) trước → chấm trái → chấm phải (tương tự 水)',
  },
  {
    id: 'write-rule-8',
    category: 'writing',
    sourceLabel: '8 nét cơ bản (永字八法)',
    title: 'Tám nét cơ bản gói gọn trong chữ 永 (Vĩnh)',
    formula: 'Chấm (丶) · Ngang (一) · Sổ (丨) · Móc (亅) · Hất (㇀) · Phẩy (丿) · Ngắn phẩy · Mác (㇏)',
    explanation:
      'Thư pháp truyền thống dùng chữ 永 để luyện đủ 8 nét nền tảng của chữ Hán. Nắm chắc cách đặt bút và thu bút 8 nét này sẽ giúp viết cân đối mọi chữ Hán.',
    exampleHanzi: '永',
    examplePinyin: 'yǒng (5 nét tổng hợp)',
    exampleMeaning: 'Vĩnh cửu: chữ mẫu kinh điển chứa đủ 8 thế bút cơ bản',
  },
];
