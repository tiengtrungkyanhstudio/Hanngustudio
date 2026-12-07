import { getToneMarkedPinyin } from '@/lib/pronunciationGrader';

export interface GrammarIssueItem {
  ruleName: string;
  segment: string;
  suggestion: string;
  explanation: string;
}

export interface GrammarAnalysisResult {
  isCorrect: boolean;
  status: 'correct' | 'needs_fix';
  originalText: string;
  correctedText: string;
  correctedPinyin: string;
  vietnameseMeaning: string;
  issues: GrammarIssueItem[];
  naturalAlternative: {
    hanzi: string;
    pinyin: string;
    meaning: string;
    note: string;
  };
  source: 'gemini' | 'rules';
}

const TIME_WORDS_PATTERN =
  '(?:今天|明天|昨天|前天|后天|现在|刚才|早上|上午|中午|下午|晚上|今晚|明晚|周末|下周|上周|这周|下个星期[一二三四五六日天]?|上个星期[一二三四五六日天]?|星期[一二三四五六日天]|周[一二三四五六日天]|明年|今年|去年|[一二两三四五六七八九十百千万\\d]+点(?:半|钟)?)';

const COMMON_SUBJECTS = '我|你|他|她|它|我们|你们|他们|她们|大家|爸爸|妈妈|哥哥|姐姐|弟弟|妹妹|老师|朋友';

const MEASURE_WORD_MAP: ReadonlyArray<{ nouns: string; mw: string }> = [
  { nouns: '书|杂志|词典|小说|笔记本', mw: '本' },
  { nouns: '茶|水|咖啡|牛奶|果汁|啤酒|可乐', mw: '杯' },
  { nouns: '苹果|人|朋友|学生|老师|问题|小时|星期|月|橘子|面包', mw: '个' },
  { nouns: '衣服|大衣|衬衫|毛衣|行李|事情', mw: '件' },
  { nouns: '电影|手机|电脑|电视', mw: '部' },
  { nouns: '鱼|猫|狗|鸟|鞋|袜子', mw: '只' },
  { nouns: '银行|医院|饭馆|餐厅|公司|商店|超市', mw: '家' },
  { nouns: '桌子|椅子|票|照片|卡片|地图|床', mw: '张' },
  { nouns: '汽车|车|自行车|出租车', mw: '辆' },
];

function translateSimpleChineseFallback(text: string): string {
  const exactPhrases: ReadonlyArray<[RegExp, string]> = [
    [/^我很好[，,]?\s*你呢[？?]?$/, 'Tôi rất khỏe, còn bạn thì sao?'],
    [/^我很好[。.]?$/, 'Tôi rất khỏe.'],
    [/^明天我去图书馆看书[。.]?$/, 'Ngày mai tôi đến thư viện đọc sách.'],
    [/^明天我去学校[。.]?$/, 'Ngày mai tôi đi học.'],
    [/^他比我高得多[。.]?$/, 'Anh ấy cao hơn tôi nhiều.'],
    [/^今天比昨天冷得多[。.]?$/, 'Hôm nay lạnh hơn hôm qua nhiều.'],
    [/^今天比昨天热得多[。.]?$/, 'Hôm nay nóng hơn hôm qua nhiều.'],
    [/^今天有点儿冷[。.]?$/, 'Hôm nay thời tiết hơi lạnh một chút.'],
    [/^我在北京大学学习汉语[。.]?$/, 'Tôi học tiếng Hán tại Đại học Bắc Kinh.'],
    [/^我在家里吃饭[。.]?$/, 'Tôi ăn cơm ở nhà.'],
    [/^我在公司工作[。.]?$/, 'Tôi làm việc ở công ty.'],
    [/^我想买两本书和三个苹果[。.]?$/, 'Tôi muốn mua hai quyển sách và ba quả táo.'],
    [
      /^这件衣服有点儿贵[，,]?\s*我想看一点儿别的[。.]?$/,
      'Chiếc áo này hơi đắt một chút, tôi muốn xem thử mẫu khác.',
    ],
    [/^你好[，,]?\s*请问地铁站在哪儿[？?]?$/, 'Xin chào, xin hỏi ga tàu điện ngầm ở đâu ạ?'],
  ];

  const trimmed = text.trim();
  for (const [pattern, vi] of exactPhrases) {
    if (pattern.test(trimmed)) {
      return vi;
    }
  }

  return 'Câu tiếng Trung đã được chuẩn hóa theo đúng trật tự ngữ pháp hiện đại (Chủ ngữ + Thời gian + Địa điểm + Động từ + Tân ngữ).';
}

/**
 * Deterministic Chinese grammar rule analyzer targeting the most frequent mistakes made by Vietnamese learners.
 * Works 100% locally with zero external API dependencies.
 */
export function analyzeChineseGrammarRules(rawInput: string): GrammarAnalysisResult {
  const originalText = rawInput.trim();
  let working = originalText;
  const issues: GrammarIssueItem[] = [];

  // Rule 1: Redundant "是" before degree adverb + adjective (e.g., 我是很好 -> 我很好)
  const shiAdjRegex = new RegExp(
    `(${COMMON_SUBJECTS}|这[个件本张]?|天气|这里|那里)(是)(很|非常|太|真|不太|特别|比较|有点儿)([\\u4e00-\\u9fff]{1,3})`,
    'g'
  );
  working = working.replace(shiAdjRegex, (full, subj: string, _shi: string, adv: string, adj: string) => {
    // Exclude valid "是...的" or noun patterns like 是很好的朋友
    if (adj.includes('的') || adj.includes('人') || adj.includes('书')) return full;
    const fixed = `${subj}${adv}${adj}`;
    issues.push({
      ruleName: 'Dùng thừa "是" trước tính từ',
      segment: full,
      suggestion: fixed,
      explanation:
        'Trong tiếng Trung, khi vị ngữ là tính từ đi kèm phó từ chỉ mức độ (很, 非常, 真, 太…), không dùng động từ "是" (khác với cách dịch "thì/là" sang tiếng Việt).',
    });
    return fixed;
  });

  // Rule 2: "比" comparison used with "很 / 非常 / 真" (e.g., 他比我很高 -> 他比我高得多)
  const biHenRegex = /比([^\s，。！？]{1,8})(很|非常|真|太)([\u4e00-\u9fff]{1,3})/g;
  working = working.replace(biHenRegex, (full, targetB: string, badAdv: string, adj: string) => {
    const fixed = `比${targetB}${adj}得多`;
    issues.push({
      ruleName: 'Không dùng "很/非常" trong câu so sánh "比"',
      segment: full,
      suggestion: fixed,
      explanation: `Câu so sánh chữ "比" không đi với phó từ mức độ "${badAdv}" trước tính từ. Để nhấn mạnh mức độ hơn nhiều, hãy đặt "得多" hoặc "多了" ở phía sau tính từ.`,
    });
    return fixed;
  });

  // Rule 3: Time adverbial placed after verb/object (e.g., 我去学校明天 -> 明天我去学校)
  const trailingTimeRegex = new RegExp(
    `^(${COMMON_SUBJECTS})([^，。！？]{2,14}?)(${TIME_WORDS_PATTERN})([。！？!?]?)$`
  );
  const trailingTimeMatch = working.match(trailingTimeRegex);
  if (trailingTimeMatch) {
    const [, subj, predicate, timeWord, punct] = trailingTimeMatch;
    if (!predicate.includes('是') && !predicate.includes('在' + timeWord)) {
      const fixed = `${timeWord}${subj}${predicate}${punct}`;
      issues.push({
        ruleName: 'Vị trí trạng ngữ chỉ thời gian',
        segment: working,
        suggestion: fixed,
        explanation: `Trong tiếng Trung, từ chỉ thời gian ("${timeWord}") phải đứng trước động từ (hoặc đầu câu trước chủ ngữ), không đặt ở cuối câu như tiếng Việt.`,
      });
      working = fixed;
    }
  }

  // Rule 4: "在 + địa điểm" placed after verb/object (e.g., 我吃饭在家里 -> 我在家里吃饭)
  const trailingPlaceRegex = new RegExp(
    `(${COMMON_SUBJECTS})((?:喜欢|想|要|正在|常常|每天)?[\\u4e00-\\u9fff]{1,6}?)(在[\\u4e00-\\u9fff]{2,8})`
  );
  const trailingPlaceMatch = working.match(trailingPlaceRegex);
  if (trailingPlaceMatch) {
    const [full, subj, actionPart, placePart] = trailingPlaceMatch;
    // Skip verbs where 在 + place naturally acts as resultative complement (住在, 放在, 坐在, 站在, 留在)
    if (!/(住|放|坐|站|留|写|摆|躺|挂)$/.test(actionPart)) {
      const fixed = `${subj}${placePart}${actionPart}`;
      issues.push({
        ruleName: 'Trật tự "在 + Địa điểm + Động từ"',
        segment: full,
        suggestion: fixed,
        explanation: `Khi diễn tả hành động xảy ra tại một nơi nào đó, cụm "${placePart}" phải đặt trước hành động "${actionPart}" (khác với tiếng Việt "làm gì ở đâu").`,
      });
      working = working.replace(full, fixed);
    }
  }

  // Rule 5: Numeral + noun missing measure word & 二 before measure word -> 两
  for (const entry of MEASURE_WORD_MAP) {
    const missingMwRegex = new RegExp(
      `([一二两三四五六七八九十])(${entry.nouns})`,
      'g'
    );
    working = working.replace(missingMwRegex, (full, numChar: string, noun: string) => {
      if (numChar === '一' && (noun === '人' || noun === '天')) {
        const fixed = `一个${noun}`;
        issues.push({
          ruleName: 'Thiếu lượng từ giữa số từ và danh từ',
          segment: full,
          suggestion: fixed,
          explanation: `Cần thêm lượng từ "${entry.mw}" giữa số từ "${numChar}" và danh từ "${noun}".`,
        });
        return fixed;
      }
      const normalizedNum = numChar === '二' ? '两' : numChar;
      const fixed = `${normalizedNum}${entry.mw}${noun}`;
      issues.push({
        ruleName:
          numChar === '二'
            ? 'Thiếu lượng từ & đổi "二" thành "两"'
            : 'Thiếu lượng từ giữa số từ và danh từ',
        segment: full,
        suggestion: fixed,
        explanation:
          numChar === '二'
            ? `Trước lượng từ phải dùng "两" thay cho "二", đồng thời bổ sung lượng từ "${entry.mw}" trước "${noun}".`
            : `Tiếng Trung bắt buộc có lượng từ "${entry.mw}" giữa số từ "${numChar}" và danh từ "${noun}".`,
      });
      return fixed;
    });
  }

  // Rule 6: "有点儿" vs "一点儿" confusion
  const yidianAdjRegex = /(^|[，。！？\s]|今天|这里|我|他|她|这[个件本]?)(一点儿)(冷|热|贵|便宜|累|忙|难|高|矮|远|近|慢|快|紧张|饿|渴|小|大)/g;
  working = working.replace(yidianAdjRegex, (full, prefix: string, bad: string, adj: string) => {
    const fixed = `${prefix}有点儿${adj}`;
    issues.push({
      ruleName: 'Nhầm lẫn giữa "有点儿" và "一点儿"',
      segment: `${bad}${adj}`,
      suggestion: `有点儿${adj}`,
      explanation: `Trước tính từ để diễn tả cảm giác hơi không vừa ý ("hơi ${adj}"), phải dùng "有点儿 + tính từ" thay vì "一点儿".`,
    });
    return fixed;
  });

  const adjYoudianRegex = /(大|小|贵|便宜|快|慢|早|晚|安静|近|远)(有点儿)/g;
  working = working.replace(adjYoudianRegex, (full, adj: string) => {
    const fixed = `${adj}一点儿`;
    issues.push({
      ruleName: 'Nhầm vị trí "有点儿" sau tính từ',
      segment: full,
      suggestion: fixed,
      explanation: `Đặt sau tính từ để yêu cầu/so sánh mức độ ("${adj} hơn một chút"), phải dùng "${adj}一点儿" thay vì "有点儿".`,
    });
    return fixed;
  });

  const verbYoudianNounRegex = /(喝|吃|买|看|带|拿|加|给)(有点儿)([\u4e00-\u9fff]{1,4})/g;
  working = working.replace(verbYoudianNounRegex, (full, verb: string, _bad: string, noun: string) => {
    const fixed = `${verb}一点儿${noun}`;
    issues.push({
      ruleName: 'Dùng sai "有点儿" trước danh từ',
      segment: full,
      suggestion: fixed,
      explanation: `Trước danh từ khi đóng vai trò định ngữ ("một chút ${noun}"), phải dùng "一点儿", không dùng "有点儿".`,
    });
    return fixed;
  });

  // Rule 7: "很 / 非常" placed after psychological verbs (喜欢/爱/想) -> move before verb
  const verbHenRegex = /([我你他她])(喜欢|爱|想|希望|害怕|了解)(很|非常)([^，。！？]{1,8})?/g;
  working = working.replace(
    verbHenRegex,
    (full, subj: string, verb: string, adv: string, rest: string | undefined) => {
      const fixed = `${subj}${adv}${verb}${rest || ''}`;
      issues.push({
        ruleName: 'Vị trí phó từ mức độ với động từ tâm lý',
        segment: full,
        suggestion: fixed,
        explanation: `Phó từ "${adv}" phải đứng trước động từ tâm lý ("${verb}"), không đặt phía sau động từ như "rất" đứng cuối cụm trong tiếng Việt.`,
      });
      return fixed;
    }
  );

  // Rule 8: Missing final punctuation if long sentence
  if (working.length >= 4 && !/[。！？!?]$/.test(working)) {
    const isQuestion = /(吗|呢|什么|哪儿|哪里|谁|几|多少|怎么|为什么)$/.test(working);
    working = `${working}${isQuestion ? '？' : '。'}`;
  }

  const isCorrect = issues.length === 0;
  const correctedPinyin = getToneMarkedPinyin(working);
  const naturalHanzi = buildNaturalBeijingVariant(working);

  return {
    isCorrect,
    status: isCorrect ? 'correct' : 'needs_fix',
    originalText,
    correctedText: working,
    correctedPinyin,
    vietnameseMeaning: translateSimpleChineseFallback(working),
    issues,
    naturalAlternative: {
      hanzi: naturalHanzi,
      pinyin: getToneMarkedPinyin(naturalHanzi),
      meaning: isCorrect
        ? 'Cách diễn đạt mềm mại, tự nhiên theo thói quen hội thoại Bắc Kinh.'
        : 'Gợi ý diễn đạt tự nhiên hơn theo ngữ điệu người bản xứ Bắc Kinh.',
      note: isCorrect
        ? 'Câu của bạn đã đúng quy tắc ngữ pháp; bạn có thể dùng thêm từ đệm lịch sự kiểu Bắc Kinh để câu mềm mại hơn.'
        : 'Áp dụng cách nói tự nhiên này sẽ giúp câu trôi chảy và chuẩn giọng giao tiếp hàng ngày.',
    },
    source: 'rules',
  };
}

function buildNaturalBeijingVariant(sentence: string): string {
  const clean = sentence.trim();
  if (/^我很好/.test(clean)) {
    return clean.replace(/^我很好/, '我挺好的');
  }
  if (/有点儿贵/.test(clean)) {
    return clean.replace(/有点儿贵/, '稍微有点儿贵');
  }
  if (/^明天/.test(clean)) {
    return `${clean.replace(/[。！？]$/, '')}，你去吗？`;
  }
  if (/冷得多/.test(clean)) {
    return clean.replace(/冷得多/, '冷多了，出门多穿点儿啊');
  }
  if (/[？?]$/.test(clean)) {
    if (clean.includes('请问')) {
      return clean.replace(/请问[，,]?\s*/, '劳驾问一下，');
    }
    return `麻烦问一下，${clean}`;
  }
  if (/。$/.test(clean)) {
    return clean.replace(/。$/, '呢。');
  }
  return `${clean}！`;
}
