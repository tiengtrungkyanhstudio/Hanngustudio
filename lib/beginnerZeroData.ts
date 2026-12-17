export type MouthDiagramType =
  | 'bilabial-plain'
  | 'bilabial-aspirated'
  | 'labiodental'
  | 'alveolar-plain'
  | 'alveolar-aspirated'
  | 'velar-plain'
  | 'velar-aspirated'
  | 'palatal-plain'
  | 'palatal-aspirated'
  | 'retroflex-plain'
  | 'retroflex-aspirated'
  | 'dental-plain'
  | 'dental-aspirated'
  | 'vowel-open'
  | 'vowel-rounded-u'
  | 'vowel-nasal-front'
  | 'vowel-nasal-back'
  | 'vowel-retroflex-er';

export interface PinyinSoundItem {
  id: string;
  symbol: string;
  category: 'initial' | 'final' | 'tone';
  groupLabel: string;
  /** Chữ Hán đại diện chuẩn để TTS Bắc Kinh phát âm chuẩn xác và AI chấm phát âm */
  sampleHanzi: string;
  samplePinyin: string;
  sampleMeaning: string;
  isAspirated?: boolean;
  isRetroflex?: boolean;
  mouthDiagram: MouthDiagramType;
  vietnameseTip: string;
  contrastPair?: string;
}

export interface ToneContourOption {
  toneNumber: 1 | 2 | 3 | 4;
  label: string;
  mark: string;
  contourDesc: string;
  mnemonic: string;
}

export interface ToneGamePrompt {
  id: string;
  syllableBase: string;
  toneNumber: 1 | 2 | 3 | 4;
  hanzi: string;
  pinyin: string;
  meaning: string;
  hintTip: string;
}

export interface StrokeTraceChar {
  char: string;
  pinyin: string;
  meaning: string;
  strokeCount: number;
  strokeOrderRule: string;
  strokeSteps: readonly string[];
}

export interface BeginnerDayVocabItem {
  hanzi: string;
  pinyin: string;
  meaning: string;
  audioText: string;
}

export interface BeginnerAssembleQuestion {
  id: string;
  promptVi: string;
  tiles: readonly { hanzi: string; pinyin: string }[];
  correctHanzi: string;
  correctPinyin: string;
  explanation: string;
}

export interface BeginnerDayPlan {
  day: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  title: string;
  subtitle: string;
  estimatedMinutes: number;
  isFreePublic: boolean;
  vocabSteps: readonly BeginnerDayVocabItem[];
  traceItems: readonly StrokeTraceChar[];
  assembleQuestions: readonly BeginnerAssembleQuestion[];
  speakChallenge: {
    hanzi: string;
    pinyin: string;
    meaning: string;
  };
  badgeTitle: string;
}

export const BEGINNER_INITIALS_21: readonly PinyinSoundItem[] = [
  // Nhóm 1: Âm hai môi & môi răng (b p m f)
  {
    id: 'init-b',
    symbol: 'b',
    category: 'initial',
    groupLabel: 'Âm hai môi (b p m f)',
    sampleHanzi: '波',
    samplePinyin: 'bō',
    sampleMeaning: 'sóng (đọc gần như pô không bật hơi)',
    isAspirated: false,
    mouthDiagram: 'bilabial-plain',
    vietnameseTip:
      'Khép chặt hai môi rồi mở nhẹ như chữ "p" tiếng Việt (KHÔNG đọc là "bờ" nặng như tiếng Việt, KHÔNG bật hơi ra tay).',
    contrastPair: 'Cặp đối chiếu: b (không bật hơi) ↔ p (bật hơi mạnh)',
  },
  {
    id: 'init-p',
    symbol: 'p',
    category: 'initial',
    groupLabel: 'Âm hai môi (b p m f)',
    sampleHanzi: '坡',
    samplePinyin: 'pō',
    sampleMeaning: 'con dốc (bật luồng hơi mạnh làm bay tờ giấy)',
    isAspirated: true,
    mouthDiagram: 'bilabial-aspirated',
    vietnameseTip:
      'Đặt một tờ giấy mỏng trước miệng: ngậm chặt hai môi rồi đẩy luồng hơi thật mạnh ra ngoài ("phô") sao cho tờ giấy rung/bay lên.',
    contrastPair: 'Cặp đối chiếu: p (bật hơi mạnh) ↔ b (giữ hơi)',
  },
  {
    id: 'init-m',
    symbol: 'm',
    category: 'initial',
    groupLabel: 'Âm hai môi (b p m f)',
    sampleHanzi: '摸',
    samplePinyin: 'mō',
    sampleMeaning: 'sờ, chạm',
    mouthDiagram: 'bilabial-plain',
    vietnameseTip: 'Khép nhẹ hai môi, phát âm giống hệt chữ "m" tiếng Việt, hơi đi ra đường mũi.',
  },
  {
    id: 'init-f',
    symbol: 'f',
    category: 'initial',
    groupLabel: 'Âm hai môi (b p m f)',
    sampleHanzi: '佛',
    samplePinyin: 'fó',
    sampleMeaning: 'Phật (đọc như "ph" tiếng Việt)',
    mouthDiagram: 'labiodental',
    vietnameseTip:
      'Răng cửa trên chạm nhẹ vào môi dưới rồi thổi hơi nhẹ ra ngoài, giống hệt âm "ph" trong "phở" của tiếng Việt.',
  },

  // Nhóm 2: Âm đầu lưỡi giữa (d t n l)
  {
    id: 'init-d',
    symbol: 'd',
    category: 'initial',
    groupLabel: 'Âm đầu lưỡi giữa (d t n l)',
    sampleHanzi: '得',
    samplePinyin: 'dé',
    sampleMeaning: 'đạt được (đọc gần "t" tiếng Việt)',
    isAspirated: false,
    mouthDiagram: 'alveolar-plain',
    vietnameseTip:
      'Đầu lưỡi chạm chân răng trên rồi buông nhẹ như chữ "t" trong "tốt" tiếng Việt (KHÔNG đọc là "đờ", không bật hơi mạnh).',
    contrastPair: 'Cặp đối chiếu: d (như "t" nhẹ) ↔ t (bật hơi mạnh "th")',
  },
  {
    id: 'init-t',
    symbol: 't',
    category: 'initial',
    groupLabel: 'Âm đầu lưỡi giữa (d t n l)',
    sampleHanzi: '特',
    samplePinyin: 'tè',
    sampleMeaning: 'đặc biệt (bật hơi mạnh như "th" tiếng Việt)',
    isAspirated: true,
    mouthDiagram: 'alveolar-aspirated',
    vietnameseTip:
      'Đầu lưỡi chạm lợi trên rồi bật luồng hơi thật mạnh ra giống âm "th" trong "thỏ", kiểm tra bằng tờ giấy trước miệng.',
    contrastPair: 'Cặp đối chiếu: t (bật hơi mạnh) ↔ d (không bật hơi)',
  },
  {
    id: 'init-n',
    symbol: 'n',
    category: 'initial',
    groupLabel: 'Âm đầu lưỡi giữa (d t n l)',
    sampleHanzi: '呢',
    samplePinyin: 'ne',
    sampleMeaning: 'nhỉ, nhé',
    mouthDiagram: 'alveolar-plain',
    vietnameseTip: 'Đầu lưỡi chạm sát chân răng trên, âm vang ra đường mũi giống hệt chữ "n" tiếng Việt.',
  },
  {
    id: 'init-l',
    symbol: 'l',
    category: 'initial',
    groupLabel: 'Âm đầu lưỡi giữa (d t n l)',
    sampleHanzi: '乐',
    samplePinyin: 'lè',
    sampleMeaning: 'vui vẻ',
    mouthDiagram: 'alveolar-plain',
    vietnameseTip: 'Đầu lưỡi chạm chân răng trên, luồng hơi đi qua hai bên rìa lưỡi giống hệt chữ "l" tiếng Việt.',
  },

  // Nhóm 3: Âm cuống lưỡi (g k h)
  {
    id: 'init-g',
    symbol: 'g',
    category: 'initial',
    groupLabel: 'Âm cuống lưỡi (g k h)',
    sampleHanzi: '哥',
    samplePinyin: 'gē',
    sampleMeaning: 'anh trai (đọc gần "c/k" tiếng Việt)',
    isAspirated: false,
    mouthDiagram: 'velar-plain',
    vietnameseTip:
      'Cuống lưỡi nâng lên chạm vòm họng mềm rồi buông nhẹ như chữ "c/k" trong "cá" tiếng Việt (KHÔNG đọc là "gờ").',
    contrastPair: 'Cặp đối chiếu: g (không bật hơi) ↔ k (bật hơi mạnh "kh")',
  },
  {
    id: 'init-k',
    symbol: 'k',
    category: 'initial',
    groupLabel: 'Âm cuống lưỡi (g k h)',
    sampleHanzi: '科',
    samplePinyin: 'kē',
    sampleMeaning: 'môn học (bật hơi mạnh từ họng)',
    isAspirated: true,
    mouthDiagram: 'velar-aspirated',
    vietnameseTip:
      'Nâng cuống lưỡi lên vòm họng rồi đẩy luồng hơi mạnh thoát ra ("khơ"), mạnh và sắc hơn chữ "kh" tiếng Việt.',
    contrastPair: 'Cặp đối chiếu: k (bật hơi mạnh) ↔ g (giữ hơi)',
  },
  {
    id: 'init-h',
    symbol: 'h',
    category: 'initial',
    groupLabel: 'Âm cuống lưỡi (g k h)',
    sampleHanzi: '喝',
    samplePinyin: 'hē',
    sampleMeaning: 'uống (hơi ma sát nhẹ ở cuống họng)',
    mouthDiagram: 'velar-plain',
    vietnameseTip:
      'Gần giống âm "kh/h" nhẹ tiếng Việt: hơi ma sát nhẹ ở cuống họng trước khi mở ra nguyên âm (như trong "hǎo", "hē").',
  },

  // Nhóm 4: Âm mặt lưỡi (j q x)
  {
    id: 'init-j',
    symbol: 'j',
    category: 'initial',
    groupLabel: 'Âm mặt lưỡi (j q x)',
    sampleHanzi: '鸡',
    samplePinyin: 'jī',
    sampleMeaning: 'con gà (đọc gần "ch" mềm không bật hơi)',
    isAspirated: false,
    mouthDiagram: 'palatal-plain',
    vietnameseTip:
      'Cười nhẹ kéo khóe miệng sang hai bên, mặt lưỡi nâng chạm vòm miệng cứng đọc gần như "ch" nhẹ nhưng thanh thoát hơn.',
    contrastPair: 'Cặp đối chiếu: j (không bật hơi) ↔ q (bật hơi mạnh)',
  },
  {
    id: 'init-q',
    symbol: 'q',
    category: 'initial',
    groupLabel: 'Âm mặt lưỡi (j q x)',
    sampleHanzi: '七',
    samplePinyin: 'qī',
    sampleMeaning: 'số 7 (bật hơi sắc qua kẽ răng)',
    isAspirated: true,
    mouthDiagram: 'palatal-aspirated',
    vietnameseTip:
      'Khẩu hình giống "j" (kéo khóe miệng) nhưng đẩy một luồng hơi sắc bén bật mạnh qua mặt lưỡi ("chxì"), tờ giấy trước miệng phải rung.',
    contrastPair: 'Cặp đối chiếu: q (bật hơi mạnh) ↔ j (không bật hơi)',
  },
  {
    id: 'init-x',
    symbol: 'x',
    category: 'initial',
    groupLabel: 'Âm mặt lưỡi (j q x)',
    sampleHanzi: '西',
    samplePinyin: 'xī',
    sampleMeaning: 'hướng Tây (gần "x" nhẹ kéo khóe miệng)',
    mouthDiagram: 'palatal-plain',
    vietnameseTip:
      'Đặt đầu lưỡi thấp sau răng dưới, mặt lưỡi nâng nhẹ và mỉm cười nhẹ thổi âm "x" thật mảnh và thanh.',
  },

  // Nhóm 5: Âm uốn lưỡi (zh ch sh r)
  {
    id: 'init-zh',
    symbol: 'zh',
    category: 'initial',
    groupLabel: 'Âm uốn lưỡi (zh ch sh r)',
    sampleHanzi: '知',
    samplePinyin: 'zhī',
    sampleMeaning: 'biết (uốn cong đầu lưỡi, không bật hơi)',
    isAspirated: false,
    isRetroflex: true,
    mouthDiagram: 'retroflex-plain',
    vietnameseTip:
      'Uốn cong đầu lưỡi lên chạm vòm miệng trên (gần giống đọc chữ "tr" nặng miền Bắc/Trung nhưng hơi tròn môi), KHÔNG bật hơi.',
    contrastPair: 'Uốn lưỡi zh ↔ Đầu lưỡi thẳng z',
  },
  {
    id: 'init-ch',
    symbol: 'ch',
    category: 'initial',
    groupLabel: 'Âm uốn lưỡi (zh ch sh r)',
    sampleHanzi: '吃',
    samplePinyin: 'chī',
    sampleMeaning: 'ăn (uốn lưỡi + bật hơi thật mạnh)',
    isAspirated: true,
    isRetroflex: true,
    mouthDiagram: 'retroflex-aspirated',
    vietnameseTip:
      'Uốn cong đầu lưỡi lên vòm miệng giống "zh" rồi BẬT MẠNH luồng hơi ra ngoài (như đọc "tr" kèm luồng gió mạnh làm bay tờ giấy).',
    contrastPair: 'Uốn lưỡi bật hơi ch ↔ Đầu lưỡi thẳng bật hơi c',
  },
  {
    id: 'init-sh',
    symbol: 'sh',
    category: 'initial',
    groupLabel: 'Âm uốn lưỡi (zh ch sh r)',
    sampleHanzi: '师',
    samplePinyin: 'shī',
    sampleMeaning: 'thầy giáo (uốn lưỡi đọc như "s" nặng)',
    isRetroflex: true,
    mouthDiagram: 'retroflex-plain',
    vietnameseTip:
      'Uốn cong đầu lưỡi lên gần vòm miệng trên (chừa khe hẹp) và thổi gió đều như âm "s" nặng trong tiếng Việt ("sư").',
    contrastPair: 'Uốn lưỡi sh ↔ Đầu lưỡi thẳng s',
  },
  {
    id: 'init-r',
    symbol: 'r',
    category: 'initial',
    groupLabel: 'Âm uốn lưỡi (zh ch sh r)',
    sampleHanzi: '日',
    samplePinyin: 'rì',
    sampleMeaning: 'mặt trời, ngày (uốn lưỡi rung dây thanh nhẹ)',
    isRetroflex: true,
    mouthDiagram: 'retroflex-plain',
    vietnameseTip:
      'Giữ đầu lưỡi uốn cong như "sh" nhưng rung nhẹ dây thanh ở cổ họng (nghe hơi giống âm "r/gi" nhưng đầu lưỡi KHÔNG rung phành phạch).',
  },

  // Nhóm 6: Âm đầu lưỡi thẳng (z c s)
  {
    id: 'init-z',
    symbol: 'z',
    category: 'initial',
    groupLabel: 'Âm đầu lưỡi thẳng (z c s)',
    sampleHanzi: '资',
    samplePinyin: 'zī',
    sampleMeaning: 'tư cách (đầu lưỡi thẳng chạm sau răng trên)',
    isAspirated: false,
    mouthDiagram: 'dental-plain',
    vietnameseTip:
      'Duỗi thẳng đầu lưỡi chạm mặt sau răng cửa trên, đọc nhẹ "chư/tư" KHÔNG uốn lưỡi và KHÔNG bật hơi.',
    contrastPair: 'Thẳng lưỡi z ↔ Uốn lưỡi zh',
  },
  {
    id: 'init-c',
    symbol: 'c',
    category: 'initial',
    groupLabel: 'Âm đầu lưỡi thẳng (z c s)',
    sampleHanzi: '次',
    samplePinyin: 'cì',
    sampleMeaning: 'lần (đầu lưỡi thẳng + bật hơi "txư")',
    isAspirated: true,
    mouthDiagram: 'dental-aspirated',
    vietnameseTip:
      'Đặt đầu lưỡi thẳng sau răng cửa trên giống "z", nhưng đẩy luồng hơi bật mạnh qua kẽ răng ("txư") làm tờ giấy rung.',
    contrastPair: 'Thẳng lưỡi bật hơi c ↔ Uốn lưỡi bật hơi ch',
  },
  {
    id: 'init-s',
    symbol: 's',
    category: 'initial',
    groupLabel: 'Âm đầu lưỡi thẳng (z c s)',
    sampleHanzi: '思',
    samplePinyin: 'sī',
    sampleMeaning: 'suy nghĩ (đọc thẳng lưỡi như "x" nhẹ)',
    mouthDiagram: 'dental-plain',
    vietnameseTip:
      'Đầu lưỡi duỗi thẳng gần mặt sau răng cửa dưới, xì hơi nhẹ ra ngoài gần giống "x" tiếng Việt ("xư"), tuyệt đối không uốn lưỡi.',
    contrastPair: 'Thẳng lưỡi s ↔ Uốn lưỡi sh',
  },
];

export const BEGINNER_FINALS_36: readonly PinyinSoundItem[] = [
  // 6 Nguyên âm đơn
  {
    id: 'fin-a',
    symbol: 'a',
    category: 'final',
    groupLabel: '6 Nguyên âm đơn',
    sampleHanzi: '啊',
    samplePinyin: 'ā',
    sampleMeaning: 'a (mở to miệng tự nhiên)',
    mouthDiagram: 'vowel-open',
    vietnameseTip: 'Mở rộng miệng tự nhiên, lưỡi hạ thấp đọc rõ như chữ "a" tiếng Việt.',
  },
  {
    id: 'fin-o',
    symbol: 'o',
    category: 'final',
    groupLabel: '6 Nguyên âm đơn',
    sampleHanzi: '哦',
    samplePinyin: 'ō',
    sampleMeaning: 'ồ (tròn môi đọc như "ua/ô")',
    mouthDiagram: 'vowel-rounded-u',
    vietnameseTip: 'Chu tròn môi lại, phát âm hơi lướt nhẹ giữa "u" và "ô" (bō nghe như "pua/bô").',
  },
  {
    id: 'fin-e',
    symbol: 'e',
    category: 'final',
    groupLabel: '6 Nguyên âm đơn',
    sampleHanzi: '鹅',
    samplePinyin: 'é',
    sampleMeaning: 'con ngỗng (đọc gần "ơ/ưa" tiếng Việt)',
    mouthDiagram: 'vowel-open',
    vietnameseTip: 'Kéo nhẹ khóe miệng sang hai bên, đọc gần như "ơ" hơi ngả về "ưa" (hē = hơ).',
  },
  {
    id: 'fin-i',
    symbol: 'i',
    category: 'final',
    groupLabel: '6 Nguyên âm đơn',
    sampleHanzi: '衣',
    samplePinyin: 'yī',
    sampleMeaning: 'áo (sau zh/ch/sh/r/z/c/s đọc thành "ư")',
    mouthDiagram: 'palatal-plain',
    vietnameseTip:
      'Thông thường đọc như "i" tiếng Việt. MẸO QUAN TRỌNG: Sau zh, ch, sh, r, z, c, s chữ "i" đọc là "ư" (zhī = trư, sī = xư)!',
  },
  {
    id: 'fin-u',
    symbol: 'u',
    category: 'final',
    groupLabel: '6 Nguyên âm đơn',
    sampleHanzi: '乌',
    samplePinyin: 'wū',
    sampleMeaning: 'đen/quạ (chu môi đọc như "u")',
    mouthDiagram: 'vowel-rounded-u',
    vietnameseTip: 'Chu tròn môi nhô ra trước, phát âm như chữ "u" tiếng Việt. Khi đi với j/q/x/y viết là u nhưng đọc là "ü".',
  },
  {
    id: 'fin-v',
    symbol: 'ü',
    category: 'final',
    groupLabel: '6 Nguyên âm đơn',
    sampleHanzi: '鱼',
    samplePinyin: 'yú',
    sampleMeaning: 'con cá (chu môi hình ống huýt sáo rồi đọc "i")',
    mouthDiagram: 'vowel-rounded-u',
    vietnameseTip:
      'Chu tròn miệng như huýt sáo rồi phát âm "i". Lưu ý: khi ghép với j, q, x, y phải bỏ 2 dấu chấm viết là ju, qu, xu, yu nhưng vẫn đọc là ü.',
  },
  // 1 Âm uốn lưỡi đặc biệt
  {
    id: 'fin-er',
    symbol: 'er',
    category: 'final',
    groupLabel: '1 Âm uốn lưỡi',
    sampleHanzi: '二',
    samplePinyin: 'èr',
    sampleMeaning: 'số 2 (vừa đọc "ơ" vừa uốn nhẹ đầu lưỡi lên)',
    isRetroflex: true,
    mouthDiagram: 'vowel-retroflex-er',
    vietnameseTip: 'Đọc âm "ơ" đồng thời uốn nhẹ đầu lưỡi lên phía vòm miệng trên (như ơ+r).',
  },

  // 13 Vận mẫu kép (Nguyên âm đôi & ba)
  {
    id: 'fin-ai',
    symbol: 'ai',
    category: 'final',
    groupLabel: '13 Vận mẫu kép',
    sampleHanzi: '爱',
    samplePinyin: 'ài',
    sampleMeaning: 'yêu thích (gần như "ai")',
    mouthDiagram: 'vowel-open',
    vietnameseTip: 'Lướt nhanh từ "a" sang "i" rõ âm cuối, tương tự "ai" tiếng Việt.',
  },
  {
    id: 'fin-ei',
    symbol: 'ei',
    category: 'final',
    groupLabel: '13 Vận mẫu kép',
    sampleHanzi: '杯',
    samplePinyin: 'bēi',
    sampleMeaning: 'cái cốc (gần như "ây")',
    mouthDiagram: 'vowel-open',
    vietnameseTip: 'Đọc lướt từ "ê" sang "i", nghe gần giống vần "ây" trong tiếng Việt.',
  },
  {
    id: 'fin-ao',
    symbol: 'ao',
    category: 'final',
    groupLabel: '13 Vận mẫu kép',
    sampleHanzi: '好',
    samplePinyin: 'hǎo',
    sampleMeaning: 'tốt, khỏe (gần như "ao")',
    mouthDiagram: 'vowel-open',
    vietnameseTip: 'Mở to ở âm "a" rồi khép tròn dần sang "o/u" như vần "ao".',
  },
  {
    id: 'fin-ou',
    symbol: 'ou',
    category: 'final',
    groupLabel: '13 Vận mẫu kép',
    sampleHanzi: '口',
    samplePinyin: 'kǒu',
    sampleMeaning: 'miệng (gần như "âu")',
    mouthDiagram: 'vowel-rounded-u',
    vietnameseTip: 'Đọc "ô" lướt tròn môi về "u", nghe rất giống vần "âu" (kǒu = khâu).',
  },
  {
    id: 'fin-ia',
    symbol: 'ia',
    category: 'final',
    groupLabel: '13 Vận mẫu kép',
    sampleHanzi: '家',
    samplePinyin: 'jiā',
    sampleMeaning: 'nhà (lướt nhanh i + a)',
    mouthDiagram: 'vowel-open',
    vietnameseTip: 'Chuyển nhanh từ âm "i" mở rộng xuống "a" ("i-a", không tách rời).',
  },
  {
    id: 'fin-ie',
    symbol: 'ie',
    category: 'final',
    groupLabel: '13 Vận mẫu kép',
    sampleHanzi: '谢',
    samplePinyin: 'xiè',
    sampleMeaning: 'cảm ơn (lướt nhanh i + ê)',
    mouthDiagram: 'palatal-plain',
    vietnameseTip: 'Đọc nhanh "i" rồi mở về "ê" (KHÔNG đọc là "ia", mà là "i-ê": xiè = xiê).',
  },
  {
    id: 'fin-ua',
    symbol: 'ua',
    category: 'final',
    groupLabel: '13 Vận mẫu kép',
    sampleHanzi: '花',
    samplePinyin: 'huā',
    sampleMeaning: 'bông hoa (gần như "oa")',
    mouthDiagram: 'vowel-rounded-u',
    vietnameseTip: 'Chu môi từ "u" rồi mở to xuống "a" giống vần "oa/ua" (huā = hoa).',
  },
  {
    id: 'fin-uo',
    symbol: 'uo',
    category: 'final',
    groupLabel: '13 Vận mẫu kép',
    sampleHanzi: '我',
    samplePinyin: 'wǒ',
    sampleMeaning: 'tôi (tròn môi "u-ô")',
    mouthDiagram: 'vowel-rounded-u',
    vietnameseTip: 'Tròn môi từ "u" lướt sang "ô" (guó = cuố, wǒ = uổ).',
  },
  {
    id: 'fin-ve',
    symbol: 'üe',
    category: 'final',
    groupLabel: '13 Vận mẫu kép',
    sampleHanzi: '学',
    samplePinyin: 'xué',
    sampleMeaning: 'học tập (tròn môi "uy-ê")',
    mouthDiagram: 'vowel-rounded-u',
    vietnameseTip: 'Chu môi đọc "ü" rồi mở nhanh ra âm "ê" ("uy-ê"). Đi với j/q/x/y viết bỏ dấu thành jue, que, xue, yue.',
  },
  {
    id: 'fin-iao',
    symbol: 'iao',
    category: 'final',
    groupLabel: '13 Vận mẫu kép',
    sampleHanzi: '叫',
    samplePinyin: 'jiào',
    sampleMeaning: 'tên là, gọi là ("i-ao")',
    mouthDiagram: 'vowel-open',
    vietnameseTip: 'Lướt liền mạch i → a → o trong một hơi, giống "i-eo/i-ao" (jiào = chi-ao).',
  },
  {
    id: 'fin-iu',
    symbol: 'iou (iu)',
    category: 'final',
    groupLabel: '13 Vận mẫu kép',
    sampleHanzi: '六',
    samplePinyin: 'liù',
    sampleMeaning: 'số 6 ("i-âu")',
    mouthDiagram: 'vowel-rounded-u',
    vietnameseTip: 'Khi ghép sau phụ âm viết gọn là "-iu" nhưng vẫn phát âm lướt "i-âu" (liù = li-âu, không đọc là "liu" tiếng Việt).',
  },
  {
    id: 'fin-uai',
    symbol: 'uai',
    category: 'final',
    groupLabel: '13 Vận mẫu kép',
    sampleHanzi: '快',
    samplePinyin: 'kuài',
    sampleMeaning: 'nhanh, tệ ("oai")',
    mouthDiagram: 'vowel-open',
    vietnameseTip: 'Chu môi ở "u" rồi lướt sang "ai", đọc giống vần "oai" (kuài = khoái).',
  },
  {
    id: 'fin-ui',
    symbol: 'uei (ui)',
    category: 'final',
    groupLabel: '13 Vận mẫu kép',
    sampleHanzi: '水',
    samplePinyin: 'shuǐ',
    sampleMeaning: 'nước ("u-ây")',
    mouthDiagram: 'vowel-rounded-u',
    vietnameseTip: 'Khi ghép phụ âm viết gọn là "-ui" nhưng đọc là "u-ây" (shuǐ = xuây, duì = tuây).',
  },

  // 16 Vận mẫu mũi (-n mũi trước & -ng mũi sau)
  {
    id: 'fin-an',
    symbol: 'an',
    category: 'final',
    groupLabel: '16 Vận mẫu mũi (-n & -ng)',
    sampleHanzi: '山',
    samplePinyin: 'shān',
    sampleMeaning: 'núi (-n đầu lưỡi chạm lợi trên)',
    mouthDiagram: 'vowel-nasal-front',
    vietnameseTip: 'Đọc "a" rồi khép nhẹ bằng cách đưa ĐẦU LƯỠI chạm chân răng trên (-n mũi trước).',
  },
  {
    id: 'fin-en',
    symbol: 'en',
    category: 'final',
    groupLabel: '16 Vận mẫu mũi (-n & -ng)',
    sampleHanzi: '人',
    samplePinyin: 'rén',
    sampleMeaning: 'người (gần "ân")',
    mouthDiagram: 'vowel-nasal-front',
    vietnameseTip: 'Đọc "ơ" ngắn rồi khép đầu lưỡi chạm chân răng trên (nghe giống vần "ân" tiếng Việt).',
  },
  {
    id: 'fin-in',
    symbol: 'in',
    category: 'final',
    groupLabel: '16 Vận mẫu mũi (-n & -ng)',
    sampleHanzi: '新',
    samplePinyin: 'xīn',
    sampleMeaning: 'mới (gần "in")',
    mouthDiagram: 'vowel-nasal-front',
    vietnameseTip: 'Đọc "i" rồi chạm đầu lưỡi vào lợi trên, gọn và mảnh hơn "in" tiếng Việt.',
  },
  {
    id: 'fin-un',
    symbol: 'uen (un)',
    category: 'final',
    groupLabel: '16 Vận mẫu mũi (-n & -ng)',
    sampleHanzi: '问',
    samplePinyin: 'wèn',
    sampleMeaning: 'hỏi (gần "u-ân")',
    mouthDiagram: 'vowel-nasal-front',
    vietnameseTip: 'Khi ghép phụ âm viết gọn "-un" (như lùn, chūn), đọc là "u-ân" khép đầu lưỡi.',
  },
  {
    id: 'fin-vn',
    symbol: 'ün',
    category: 'final',
    groupLabel: '16 Vận mẫu mũi (-n & -ng)',
    sampleHanzi: '云',
    samplePinyin: 'yún',
    sampleMeaning: 'mây (chu môi "uy-in")',
    mouthDiagram: 'vowel-rounded-u',
    vietnameseTip: 'Chu môi tròn như huýt sáo để đọc "ü", sau đó đưa đầu lưỡi chạm lợi trên thành "n".',
  },
  {
    id: 'fin-ang',
    symbol: 'ang',
    category: 'final',
    groupLabel: '16 Vận mẫu mũi (-n & -ng)',
    sampleHanzi: '忙',
    samplePinyin: 'máng',
    sampleMeaning: 'bận (-ng mở họng vang sâu)',
    mouthDiagram: 'vowel-nasal-back',
    vietnameseTip: 'Mở khoang miệng sâu, hạ đầu lưỡi xuống và đẩy cuống lưỡi lên để tạo âm mũi vang ở họng (không khép môi).',
  },
  {
    id: 'fin-eng',
    symbol: 'eng',
    category: 'final',
    groupLabel: '16 Vận mẫu mũi (-n & -ng)',
    sampleHanzi: '冷',
    samplePinyin: 'lěng',
    sampleMeaning: 'lạnh (gần "âng" sâu)',
    mouthDiagram: 'vowel-nasal-back',
    vietnameseTip: 'Đọc "ơ" rồi nâng cuống lưỡi lên âm mũi "-ng" ("âng" sâu trong họng, khác hẳn "en").',
  },
  {
    id: 'fin-ing',
    symbol: 'ing',
    category: 'final',
    groupLabel: '16 Vận mẫu mũi (-n & -ng)',
    sampleHanzi: '听',
    samplePinyin: 'tīng',
    sampleMeaning: 'nghe ("i-âng/inh" mở họng)',
    mouthDiagram: 'vowel-nasal-back',
    vietnameseTip: 'Không ngậm lưỡi lên lợi như "-in"; mở nhẹ cuống họng để âm "i" vang ra mũi sau ("ing").',
  },
  {
    id: 'fin-ong',
    symbol: 'ong',
    category: 'final',
    groupLabel: '16 Vận mẫu mũi (-n & -ng)',
    sampleHanzi: '红',
    samplePinyin: 'hóng',
    sampleMeaning: 'hồng/đỏ ("u-ông")',
    mouthDiagram: 'vowel-nasal-back',
    vietnameseTip: 'Chu môi tròn như âm "u/ô" rồi kết thúc bằng âm mũi sau "-ng" ("u-ông" vang họng).',
  },
  {
    id: 'fin-ian',
    symbol: 'ian',
    category: 'final',
    groupLabel: '16 Vận mẫu mũi (-n & -ng)',
    sampleHanzi: '天',
    samplePinyin: 'tiān',
    sampleMeaning: 'ngày, trời (MẸO: đọc thành "i-en", không phải "i-an"!)',
    mouthDiagram: 'vowel-nasal-front',
    vietnameseTip:
      'BẪY HAY SAI NHẤT: "ian" KHÔNG đọc là "i-an", mà đọc gần như "i-en" (tiān = thi-en, miàn = mi-en, jiàn = chi-en)!',
  },
  {
    id: 'fin-uan',
    symbol: 'uan',
    category: 'final',
    groupLabel: '16 Vận mẫu mũi (-n & -ng)',
    sampleHanzi: '弯',
    samplePinyin: 'wān',
    sampleMeaning: 'cong ("oan")',
    mouthDiagram: 'vowel-nasal-front',
    vietnameseTip: 'Chu môi ở "u" rồi mở sang "an" giống vần "oan" (tiếng Việt), trừ sau j/q/x/y đọc là "üan".',
  },
  {
    id: 'fin-van',
    symbol: 'üan',
    category: 'final',
    groupLabel: '16 Vận mẫu mũi (-n & -ng)',
    sampleHanzi: '元',
    samplePinyin: 'yuán',
    sampleMeaning: 'đồng tệ ("uy-en")',
    mouthDiagram: 'vowel-rounded-u',
    vietnameseTip: 'Chu môi "ü" rồi lướt sang "en" mũi trước ("uy-en": yuán, xuǎn, quán).',
  },
  {
    id: 'fin-iang',
    symbol: 'iang',
    category: 'final',
    groupLabel: '16 Vận mẫu mũi (-n & -ng)',
    sampleHanzi: '想',
    samplePinyin: 'xiǎng',
    sampleMeaning: 'muốn, nhớ ("i-ang" vang họng)',
    mouthDiagram: 'vowel-nasal-back',
    vietnameseTip: 'Khác "ian": "iang" giữ nguyên âm "a" mở to rồi vang mũi sau "-ng" (xiǎng = xi-ang).',
  },
  {
    id: 'fin-uang',
    symbol: 'uang',
    category: 'final',
    groupLabel: '16 Vận mẫu mũi (-n & -ng)',
    sampleHanzi: '黄',
    samplePinyin: 'huáng',
    sampleMeaning: 'màu vàng ("oang" vang họng)',
    mouthDiagram: 'vowel-nasal-back',
    vietnameseTip: 'Chu môi "u" rồi mở rộng sang "ang" vang họng, giống vần "oang" (huáng = hoang).',
  },
  {
    id: 'fin-ueng',
    symbol: 'ueng',
    category: 'final',
    groupLabel: '16 Vận mẫu mũi (-n & -ng)',
    sampleHanzi: '翁',
    samplePinyin: 'wēng',
    sampleMeaning: 'ông lão ("u-âng")',
    mouthDiagram: 'vowel-nasal-back',
    vietnameseTip: 'Chỉ đứng độc lập dưới dạng "weng", đọc chu môi "u" rồi chuyển sang "âng" vang họng.',
  },
  {
    id: 'fin-iong',
    symbol: 'iong',
    category: 'final',
    groupLabel: '16 Vận mẫu mũi (-n & -ng)',
    sampleHanzi: '用',
    samplePinyin: 'yòng',
    sampleMeaning: 'dùng ("uy-ông")',
    mouthDiagram: 'vowel-nasal-back',
    vietnameseTip: 'Lướt nhanh từ "i/ü" sang âm tròn môi "ông" vang mũi sau (qióng, yòng).',
  },
];

export const BEGINNER_TONES_5: readonly PinyinSoundItem[] = [
  {
    id: 'tone-1',
    symbol: 'Thanh 1 ( — )',
    category: 'tone',
    groupLabel: '4 Thanh điệu + Thanh nhẹ',
    sampleHanzi: '妈',
    samplePinyin: 'mā',
    sampleMeaning: 'mẹ · Cao và ngang đều (55)',
    mouthDiagram: 'vowel-open',
    vietnameseTip: 'Giữ giọng ở tông cao, kéo thẳng ngang đều từ đầu đến cuối như tiếng đàn kéo dài.',
  },
  {
    id: 'tone-2',
    symbol: 'Thanh 2 ( / )',
    category: 'tone',
    groupLabel: '4 Thanh điệu + Thanh nhẹ',
    sampleHanzi: '麻',
    samplePinyin: 'má',
    sampleMeaning: 'tê/vừng · Đi lên như dấu sắc (35)',
    mouthDiagram: 'vowel-open',
    vietnameseTip: 'Bắt đầu từ cao độ trung bình rồi vút thẳng lên cao giống câu hỏi "Hả?" hay dấu sắc tiếng Việt.',
  },
  {
    id: 'tone-3',
    symbol: 'Thanh 3 ( v )',
    category: 'tone',
    groupLabel: '4 Thanh điệu + Thanh nhẹ',
    sampleHanzi: '马',
    samplePinyin: 'mǎ',
    sampleMeaning: 'con ngựa · Trầm xuống rồi đi lên (214)',
    mouthDiagram: 'vowel-open',
    vietnameseTip: 'Hạ giọng trầm xuống đáy cổ họng rồi nhấc nhẹ lên cuối âm; khi đi kèm chữ khác thường chỉ đọc nửa trầm xuống.',
  },
  {
    id: 'tone-4',
    symbol: 'Thanh 4 ( \\ )',
    category: 'tone',
    groupLabel: '4 Thanh điệu + Thanh nhẹ',
    sampleHanzi: '骂',
    samplePinyin: 'mà',
    sampleMeaning: 'mắng · Dứt khoát từ trên xuống (51)',
    mouthDiagram: 'vowel-open',
    vietnameseTip: 'Rơi mạnh, nhanh và dứt khoát từ đỉnh cao xuống thấp nhất như khi ra lệnh "Không!" hoặc dậm chân.',
  },
  {
    id: 'tone-5',
    symbol: 'Thanh nhẹ ( · )',
    category: 'tone',
    groupLabel: '4 Thanh điệu + Thanh nhẹ',
    sampleHanzi: '吗',
    samplePinyin: 'ma',
    sampleMeaning: 'trợ từ nghi vấn · Ngắn và nhẹ bẫng',
    mouthDiagram: 'vowel-open',
    vietnameseTip: 'Không mang dấu thanh, đọc thật ngắn, nhẹ và buông lơi ngay sau âm tiết chính (như 妈妈 māma, 谢谢 xièxie).',
  },
];

export const TONE_GAME_OPTIONS: readonly ToneContourOption[] = [
  {
    toneNumber: 1,
    label: 'Thanh 1',
    mark: '—',
    contourDesc: 'Cao và ngang đều',
    mnemonic: 'Nghe cao vút và giữ phẳng băng, không lên xuống.',
  },
  {
    toneNumber: 2,
    label: 'Thanh 2',
    mark: '/',
    contourDesc: 'Đi lên như dấu sắc',
    mnemonic: 'Giọng đi lên từ giữa lên cao giống câu hỏi "Hả?".',
  },
  {
    toneNumber: 3,
    label: 'Thanh 3',
    mark: 'v',
    contourDesc: 'Trầm xuống rồi đi lên',
    mnemonic: 'Nghe trầm xuống đáy cổ họng rồi hơi vổng lên nhẹ.',
  },
  {
    toneNumber: 4,
    label: 'Thanh 4',
    mark: '\\',
    contourDesc: 'Dứt khoát từ trên xuống',
    mnemonic: 'Rơi dứt khoát từ trên cao xuống thật nhanh và mạnh.',
  },
];

export const TONE_GAME_ITEMS: readonly ToneGamePrompt[] = [
  { id: 'tg-ma1', syllableBase: 'ma', toneNumber: 1, hanzi: '妈', pinyin: 'mā', meaning: 'mẹ', hintTip: 'Âm "mā" giữ cao và ngang đều suốt cả âm tiết.' },
  { id: 'tg-ma2', syllableBase: 'ma', toneNumber: 2, hanzi: '麻', pinyin: 'má', meaning: 'tê/vừng', hintTip: 'Âm "má" đi từ giữa lên cao như dấu sắc.' },
  { id: 'tg-ma3', syllableBase: 'ma', toneNumber: 3, hanzi: '马', pinyin: 'mǎ', meaning: 'con ngựa', hintTip: 'Âm "mǎ" trầm hẳn xuống đáy rồi mới nhấc nhẹ lên.' },
  { id: 'tg-ma4', syllableBase: 'ma', toneNumber: 4, hanzi: '骂', pinyin: 'mà', meaning: 'mắng', hintTip: 'Âm "mà" rơi dứt khoát mạnh từ trên xuống.' },
  { id: 'tg-ba1', syllableBase: 'ba', toneNumber: 1, hanzi: '八', pinyin: 'bā', meaning: 'số 8', hintTip: 'Âm "bā" cao đều thẳng tắp (Thanh 1).' },
  { id: 'tg-ba2', syllableBase: 'ba', toneNumber: 2, hanzi: '拔', pinyin: 'bá', meaning: 'nhổ lên', hintTip: 'Âm "bá" vút lên cao như đang hỏi (Thanh 2).' },
  { id: 'tg-ba3', syllableBase: 'ba', toneNumber: 3, hanzi: '把', pinyin: 'bǎ', meaning: 'cầm/nắm', hintTip: 'Âm "bǎ" đi trũng xuống rồi vổng nhẹ lên (Thanh 3).' },
  { id: 'tg-ba4', syllableBase: 'ba', toneNumber: 4, hanzi: '爸', pinyin: 'bà', meaning: 'bố', hintTip: 'Âm "bà" ngắn gọn, dứt khoát đi xuống (Thanh 4).' },
  { id: 'tg-da1', syllableBase: 'da', toneNumber: 1, hanzi: '搭', pinyin: 'dā', meaning: 'bắt/đi xe', hintTip: 'Âm "dā" kéo ngang ở quãng cao.' },
  { id: 'tg-da2', syllableBase: 'da', toneNumber: 2, hanzi: '达', pinyin: 'dá', meaning: 'đạt tới', hintTip: 'Âm "dá" đi lên như dấu sắc.' },
  { id: 'tg-da3', syllableBase: 'da', toneNumber: 3, hanzi: '打', pinyin: 'dǎ', meaning: 'đánh/gọi', hintTip: 'Âm "dǎ" xuống trầm sâu ở cổ họng rồi nhấc nhẹ.' },
  { id: 'tg-da4', syllableBase: 'da', toneNumber: 4, hanzi: '大', pinyin: 'dà', meaning: 'to lớn', hintTip: 'Âm "dà" rơi nhanh và mạnh từ cao xuống thấp.' },
  { id: 'tg-yi1', syllableBase: 'yi', toneNumber: 1, hanzi: '衣', pinyin: 'yī', meaning: 'quần áo', hintTip: 'Âm "yī" giữ phẳng cao đều.' },
  { id: 'tg-yi2', syllableBase: 'yi', toneNumber: 2, hanzi: '姨', pinyin: 'yí', meaning: 'dì/cô', hintTip: 'Âm "yí" đi lên rõ rệt như dấu sắc.' },
  { id: 'tg-yi3', syllableBase: 'yi', toneNumber: 3, hanzi: '椅', pinyin: 'yǐ', meaning: 'cái ghế', hintTip: 'Âm "yǐ" trầm thấp ở giữa rồi nhấc lên.' },
  { id: 'tg-yi4', syllableBase: 'yi', toneNumber: 4, hanzi: '意', pinyin: 'yì', meaning: 'ý nghĩa', hintTip: 'Âm "yì" chốt mạnh từ trên xuống.' },
];

export const BEGINNER_7_DAYS: readonly BeginnerDayPlan[] = [
  {
    day: 1,
    title: '4 Thanh điệu & Câu chào sinh tồn',
    subtitle: 'Chạm âm Bắc Kinh chuẩn và nói ngay 4 câu chào hỏi lịch sự đầu tiên.',
    estimatedMinutes: 6,
    isFreePublic: true,
    vocabSteps: [
      { hanzi: '你好', pinyin: 'nǐ hǎo (ní hǎo)', meaning: 'Xin chào', audioText: '你好' },
      { hanzi: '谢谢', pinyin: 'xièxie', meaning: 'Cảm ơn', audioText: '谢谢' },
      { hanzi: '不客气', pinyin: 'bú kèqi', meaning: 'Đừng khách sáo', audioText: '不客气' },
      { hanzi: '再见', pinyin: 'zàijiàn', meaning: 'Tạm biệt', audioText: '再见' },
    ],
    traceItems: [
      {
        char: '好',
        pinyin: 'hǎo',
        meaning: 'tốt, khỏe (gồm bộ Nữ 女 + Tử 子)',
        strokeCount: 6,
        strokeOrderRule: 'Trái trước Phải sau (viết bộ 女 bên trái trước, rồi viết 子 bên phải)',
        strokeSteps: ['Nét 1–3: Viết bộ 女 (Nữ)', 'Nét 4–6: Viết bộ 子 (Tử)'],
      },
    ],
    assembleQuestions: [
      {
        id: 'd1-a1',
        promptVi: 'Ghép thành câu chào thân thiện: “Xin chào bạn!”',
        tiles: [
          { hanzi: '好', pinyin: 'hǎo' },
          { hanzi: '你', pinyin: 'nǐ' },
        ],
        correctHanzi: '你好',
        correctPinyin: 'nǐ hǎo (đọc ní hǎo)',
        explanation: '你 (bạn) + 好 (tốt/khỏe) ghép lại thành lời chào phổ biến nhất: 你好!',
      },
      {
        id: 'd1-a2',
        promptVi: 'Ghép lời đáp lại khi người khác nói cảm ơn: “Đừng khách sáo!”',
        tiles: [
          { hanzi: '客气', pinyin: 'kèqi' },
          { hanzi: '不', pinyin: 'bú' },
        ],
        correctHanzi: '不客气',
        correctPinyin: 'bú kèqi',
        explanation: '不 đứng trước 客 (Thanh 4) biến điệu đọc thành bú: 不客气 (Đừng khách sáo).',
      },
    ],
    speakChallenge: {
      hanzi: '你好，谢谢！',
      pinyin: 'Ní hǎo, xièxie!',
      meaning: 'Xin chào, cảm ơn bạn!',
    },
    badgeTitle: 'Huy hiệu Ngày 1 · Chào Hỏi Sinh Tồn',
  },
  {
    day: 2,
    title: 'Giới thiệu tên & Quốc tịch',
    subtitle: 'Tự tin giới thiệu mình tên là gì và đến từ Việt Nam.',
    estimatedMinutes: 7,
    isFreePublic: true,
    vocabSteps: [
      { hanzi: '我', pinyin: 'wǒ', meaning: 'Tôi, mình', audioText: '我' },
      { hanzi: '叫', pinyin: 'jiào', meaning: 'Tên là, gọi là', audioText: '叫' },
      { hanzi: '是', pinyin: 'shì', meaning: 'Là', audioText: '是' },
      { hanzi: '越南人', pinyin: 'Yuènán rén', meaning: 'Người Việt Nam', audioText: '越南人' },
    ],
    traceItems: [
      {
        char: '人',
        pinyin: 'rén',
        meaning: 'người (2 nét đứng vững chãi)',
        strokeCount: 2,
        strokeOrderRule: 'Phẩy trước Mác sau (Nét Phẩy 丿 xuống trái trước, nét Mác ㇏ tựa vào bên phải)',
        strokeSteps: ['Nét 1: Phẩy (丿) từ đỉnh nghiêng xuống trái', 'Nét 2: Mác (㇏) từ thân nét 1 kéo xuống phải'],
      },
    ],
    assembleQuestions: [
      {
        id: 'd2-a1',
        promptVi: 'Ghép câu giới thiệu tên: “Tôi tên là Minh.”',
        tiles: [
          { hanzi: '明', pinyin: 'Míng' },
          { hanzi: '叫', pinyin: 'jiào' },
          { hanzi: '我', pinyin: 'Wǒ' },
        ],
        correctHanzi: '我叫明',
        correctPinyin: 'Wǒ jiào Míng',
        explanation: 'Công thức giới thiệu tên: Chủ ngữ (我) + 叫 + Tên của bạn.',
      },
      {
        id: 'd2-a2',
        promptVi: 'Ghép câu giới thiệu quốc tịch: “Tôi là người Việt Nam.”',
        tiles: [
          { hanzi: '越南人', pinyin: 'Yuènán rén' },
          { hanzi: '是', pinyin: 'shì' },
          { hanzi: '我', pinyin: 'Wǒ' },
        ],
        correctHanzi: '我是越南人',
        correctPinyin: 'Wǒ shì Yuènán rén',
        explanation: 'Công thức câu chữ 是: Chủ ngữ (我) + 是 + Quốc tịch (越南人).',
      },
    ],
    speakChallenge: {
      hanzi: '你好，我是越南人。',
      pinyin: 'Ní hǎo, wǒ shì Yuènán rén.',
      meaning: 'Xin chào, tôi là người Việt Nam.',
    },
    badgeTitle: 'Huy hiệu Ngày 2 · Giới Thiệu Bản Thân',
  },
  {
    day: 3,
    title: 'Làm chủ số đếm 1–10 & Hỏi giá tiền',
    subtitle: 'Đọc chuẩn 1–10 và hỏi giá khi đi chợ, mua sắm.',
    estimatedMinutes: 8,
    isFreePublic: false,
    vocabSteps: [
      { hanzi: '一 二 三 四 五', pinyin: 'yī èr sān sì wǔ', meaning: 'Số 1, 2, 3, 4, 5', audioText: '一二三四五' },
      { hanzi: '六 七 八 九 十', pinyin: 'liù qī bā jiǔ shí', meaning: 'Số 6, 7, 8, 9, 10', audioText: '六七八九十' },
      { hanzi: '多少钱？', pinyin: 'duōshao qián?', meaning: 'Bao nhiêu tiền?', audioText: '多少钱？' },
      { hanzi: '太贵了', pinyin: 'tài guì le', meaning: 'Đắt quá rồi!', audioText: '太贵了' },
    ],
    traceItems: [
      {
        char: '十',
        pinyin: 'shí',
        meaning: 'số 10 (Ngang trước Sổ sau)',
        strokeCount: 2,
        strokeOrderRule: 'Ngang trước Sổ sau (Nét Ngang 一 từ trái sang phải, sau đó nét Sổ 丨 cắt dọc ở giữa)',
        strokeSteps: ['Nét 1: Ngang (一) thẳng đều từ trái sang phải', 'Nét 2: Sổ (丨) từ trên đi thẳng xuống cắt đôi nét Ngang'],
      },
    ],
    assembleQuestions: [
      {
        id: 'd3-a1',
        promptVi: 'Ghép câu hỏi giá mua đồ: “Cái này bao nhiêu tiền?”',
        tiles: [
          { hanzi: '多少钱？', pinyin: 'duōshao qián?' },
          { hanzi: '这个', pinyin: 'Zhège' },
        ],
        correctHanzi: '这个多少钱？',
        correctPinyin: 'Zhège duōshao qián?',
        explanation: 'Chỉ vào món đồ nói 这个 (cái này) + 多少钱？ (bao nhiêu tiền?).',
      },
      {
        id: 'd3-a2',
        promptVi: 'Ghép câu trả giá nhẹ nhàng: “Rẻ hơn một chút được không?”',
        tiles: [
          { hanzi: '吗？', pinyin: 'ma?' },
          { hanzi: '便宜一点儿', pinyin: 'piányi yìdiǎnr' },
          { hanzi: '可以', pinyin: 'Kěyǐ' },
        ],
        correctHanzi: '可以便宜一点儿吗？',
        correctPinyin: 'Kěyǐ piányi yìdiǎnr ma?',
        explanation: '可以 + 便宜一点儿 + 吗？ (Có thể rẻ hơn một chút không?).',
      },
    ],
    speakChallenge: {
      hanzi: '请问，这个多少钱？',
      pinyin: 'Qǐngwèn, zhège duōshao qián?',
      meaning: 'Xin hỏi, cái này bao nhiêu tiền?',
    },
    badgeTitle: 'Huy hiệu Ngày 3 · Số Đếm & Mua Sắm',
  },
  {
    day: 4,
    title: '8 Nét chữ Hán cơ bản & Quy tắc viết',
    subtitle: 'Nắm vững quy tắc Ngang trước Sổ sau, Trên trước Dưới sau với 5 chữ nền tảng.',
    estimatedMinutes: 8,
    isFreePublic: false,
    vocabSteps: [
      { hanzi: '一', pinyin: 'yī', meaning: 'Số 1 · Nét Ngang (一)', audioText: '一' },
      { hanzi: '十', pinyin: 'shí', meaning: 'Số 10 · Ngang trước Sổ sau', audioText: '十' },
      { hanzi: '大', pinyin: 'dà', meaning: 'To lớn · Người dang hai tay', audioText: '大' },
      { hanzi: '木', pinyin: 'mù', meaning: 'Cây gỗ · Bộ Mộc', audioText: '木' },
    ],
    traceItems: [
      {
        char: '大',
        pinyin: 'dà',
        meaning: 'to lớn (3 nét: Ngang → Phẩy → Mác)',
        strokeCount: 3,
        strokeOrderRule: 'Ngang trước, sau đó viết nét Phẩy 丿 từ trên xuống rồi kết bằng nét Mác ㇏',
        strokeSteps: ['Nét 1: Ngang (一)', 'Nét 2: Phẩy (丿) từ đỉnh xuyên qua nét Ngang xuống trái', 'Nét 3: Mác (㇏) kéo xuống phải'],
      },
      {
        char: '木',
        pinyin: 'mù',
        meaning: 'cây cối (4 nét: Ngang → Sổ → Phẩy → Mác)',
        strokeCount: 4,
        strokeOrderRule: 'Ngang trước Sổ sau, rồi Phẩy bên trái trước Mác bên phải sau',
        strokeSteps: ['Nét 1: Ngang (一)', 'Nét 2: Sổ (丨)', 'Nét 3: Phẩy (丿)', 'Nét 4: Mác (㇏)'],
      },
    ],
    assembleQuestions: [
      {
        id: 'd4-a1',
        promptVi: 'Ghép thành từ “Đại học” (chữ 大 + 学):',
        tiles: [
          { hanzi: '学', pinyin: 'xué' },
          { hanzi: '大', pinyin: 'dà' },
        ],
        correctHanzi: '大学',
        correctPinyin: 'dàxué',
        explanation: '大 (lớn) + 学 (học) = 大学 (trường đại học).',
      },
      {
        id: 'd4-a2',
        promptVi: 'Ghép câu đơn giản: “Tôi học chữ Hán.”',
        tiles: [
          { hanzi: '汉字', pinyin: 'Hànzì' },
          { hanzi: '学习', pinyin: 'xuéxí' },
          { hanzi: '我', pinyin: 'Wǒ' },
        ],
        correctHanzi: '我学习汉字',
        correctPinyin: 'Wǒ xuéxí Hànzì',
        explanation: 'Chủ ngữ (我) + Động từ (学习) + Tân ngữ (汉字 — chữ Hán).',
      },
    ],
    speakChallenge: {
      hanzi: '我学习写汉字。',
      pinyin: 'Wǒ xuéxí xiě Hànzì.',
      meaning: 'Tôi học viết chữ Hán.',
    },
    badgeTitle: 'Huy hiệu Ngày 4 · Bút Pháp Nhập Môn',
  },
  {
    day: 5,
    title: 'Nói về Gia đình & Người thân',
    subtitle: 'Gọi tên bố mẹ, bạn bè và giới thiệu gia đình nhỏ của bạn.',
    estimatedMinutes: 7,
    isFreePublic: false,
    vocabSteps: [
      { hanzi: '爸爸', pinyin: 'bàba', meaning: 'Bố, ba (âm 2 đọc thanh nhẹ)', audioText: '爸爸' },
      { hanzi: '妈妈', pinyin: 'māma', meaning: 'Mẹ, má (âm 2 đọc thanh nhẹ)', audioText: '妈妈' },
      { hanzi: '朋友', pinyin: 'péngyou', meaning: 'Bạn bè', audioText: '朋友' },
      { hanzi: '爱', pinyin: 'ài', meaning: 'Yêu thương', audioText: '爱' },
    ],
    traceItems: [
      {
        char: '女',
        pinyin: 'nǚ',
        meaning: 'phụ nữ, nữ giới (3 nét)',
        strokeCount: 3,
        strokeOrderRule: 'Viết nét Phẩy Gập 𡿨 trước, rồi nét Phẩy 丿, sau cùng là nét Ngang 一 khóa lại',
        strokeSteps: ['Nét 1: Phẩy Chấm gập (𡿨)', 'Nét 2: Phẩy cong (丿)', 'Nét 3: Ngang dài (一)'],
      },
    ],
    assembleQuestions: [
      {
        id: 'd5-a1',
        promptVi: 'Ghép câu tình cảm: “Tôi yêu bố mẹ tôi.”',
        tiles: [
          { hanzi: '爸爸妈妈', pinyin: 'bàba māma' },
          { hanzi: '爱', pinyin: 'ài' },
          { hanzi: '我', pinyin: 'Wǒ' },
        ],
        correctHanzi: '我爱爸爸妈妈',
        correctPinyin: 'Wǒ ài bàba māma',
        explanation: 'Chủ ngữ (我) + Động từ (爱) + Người thân (爸爸妈妈).',
      },
      {
        id: 'd5-a2',
        promptVi: 'Ghép câu giới thiệu bạn thân: “Anh ấy là bạn của tôi.”',
        tiles: [
          { hanzi: '朋友', pinyin: 'péngyou' },
          { hanzi: '我的', pinyin: 'wǒ de' },
          { hanzi: '是', pinyin: 'shì' },
          { hanzi: '他', pinyin: 'Tā' },
        ],
        correctHanzi: '他是我的朋友',
        correctPinyin: 'Tā shì wǒ de péngyou',
        explanation: 'Sở hữu dùng chữ 的: 我的朋友 (bạn của tôi).',
      },
    ],
    speakChallenge: {
      hanzi: '我爱我的爸爸妈妈。',
      pinyin: 'Wǒ ài wǒ de bàba māma.',
      meaning: 'Tôi yêu bố mẹ của tôi.',
    },
    badgeTitle: 'Huy hiệu Ngày 5 · Gia Đình & Bạn Bè',
  },
  {
    day: 6,
    title: 'Ăn uống & Gọi món cơ bản',
    subtitle: 'Tự tin gọi nước lọc, trà nóng và nói về món ăn ngon.',
    estimatedMinutes: 8,
    isFreePublic: false,
    vocabSteps: [
      { hanzi: '喝水', pinyin: 'hē shuǐ', meaning: 'Uống nước', audioText: '喝水' },
      { hanzi: '吃饭', pinyin: 'chī fàn', meaning: 'Ăn cơm', audioText: '吃饭' },
      { hanzi: '热茶', pinyin: 'rè chá', meaning: 'Trà nóng', audioText: '热茶' },
      { hanzi: '好吃', pinyin: 'hǎochī', meaning: 'Ngon miệng', audioText: '好吃' },
    ],
    traceItems: [
      {
        char: '水',
        pinyin: 'shuǐ',
        meaning: 'nước (4 nét: Giữa trước hai bên sau)',
        strokeCount: 4,
        strokeOrderRule: 'Giữa trước Hai bên sau (Nét Sổ Móc 亅 ở giữa trước, rồi cánh trái ㇇, sau cùng 2 nét bên phải)',
        strokeSteps: ['Nét 1: Sổ Móc (亅) ở trục giữa', 'Nét 2: Ngang Phẩy (㇇) bên trái', 'Nét 3: Phẩy ngắn (丿) trên phải', 'Nét 4: Mác (㇏) kéo xuống phải'],
      },
    ],
    assembleQuestions: [
      {
        id: 'd6-a1',
        promptVi: 'Ghép câu gọi đồ uống: “Tôi muốn uống nước.”',
        tiles: [
          { hanzi: '水', pinyin: 'shuǐ' },
          { hanzi: '喝', pinyin: 'hē' },
          { hanzi: '要', pinyin: 'yào' },
          { hanzi: '我', pinyin: 'Wǒ' },
        ],
        correctHanzi: '我要喝水',
        correctPinyin: 'Wǒ yào hē shuǐ',
        explanation: 'Chủ ngữ (我) + Động từ mong muốn (要) + 喝水 (uống nước).',
      },
      {
        id: 'd6-a2',
        promptVi: 'Ghép lời khen món ăn: “Món ăn Trung Quốc rất ngon!”',
        tiles: [
          { hanzi: '好吃', pinyin: 'hǎochī' },
          { hanzi: '很', pinyin: 'hěn' },
          { hanzi: '中国菜', pinyin: 'Zhōngguó cài' },
        ],
        correctHanzi: '中国菜很好吃',
        correctPinyin: 'Zhōngguó cài hěn hǎochī',
        explanation: 'Trước tính từ 好吃 luôn đặt phó từ 很 (không dùng 是).',
      },
    ],
    speakChallenge: {
      hanzi: '你好，我要喝一杯热茶。',
      pinyin: 'Ní hǎo, wǒ yào hē yì bēi rèchá.',
      meaning: 'Xin chào, tôi muốn uống một ly trà nóng.',
    },
    badgeTitle: 'Huy hiệu Ngày 6 · Ẩm Thực & Gọi Món',
  },
  {
    day: 7,
    title: 'Ghép câu giao tiếp 4 từ & Tốt nghiệp Nhập Môn',
    subtitle: 'Tổng hợp toàn bộ phản xạ phát âm, từ vựng và trật tự câu để sẵn sàng vào HSK 1.',
    estimatedMinutes: 9,
    isFreePublic: false,
    vocabSteps: [
      { hanzi: '请问', pinyin: 'qǐngwèn', meaning: 'Xin hỏi (lịch sự)', audioText: '请问' },
      { hanzi: '很高兴认识你', pinyin: 'hěn gāoxìng rènshi nǐ', meaning: 'Rất vui được làm quen với bạn', audioText: '很高兴认识你' },
      { hanzi: '去图书馆', pinyin: 'qù túshūguǎn', meaning: 'Đi thư viện', audioText: '去图书馆' },
      { hanzi: '没关系', pinyin: 'méi guānxi', meaning: 'Không sao đâu', audioText: '没关系' },
    ],
    traceItems: [
      {
        char: '中',
        pinyin: 'zhōng',
        meaning: 'ở giữa, Trung Hoa (4 nét)',
        strokeCount: 4,
        strokeOrderRule: 'Viết khung 口 (trái → ngang gập → đóng đáy) trước, rồi nét Sổ 丨 xuyên chính giữa sau',
        strokeSteps: ['Nét 1: Sổ (丨) cạnh trái', 'Nét 2: Ngang Gập (𠃍)', 'Nét 3: Ngang (一) đóng đáy', 'Nét 4: Sổ dài (丨) đâm xuyên giữa'],
      },
    ],
    assembleQuestions: [
      {
        id: 'd7-a1',
        promptVi: 'Ghép câu 4 cụm chuẩn trật tự: “Sáng mai tôi đi thư viện học tiếng Hán.”',
        tiles: [
          { hanzi: '学汉语', pinyin: 'xué Hànyǔ' },
          { hanzi: '去图书馆', pinyin: 'qù túshūguǎn' },
          { hanzi: '明天上午', pinyin: 'míngtiān shàngwǔ' },
          { hanzi: '我', pinyin: 'Wǒ' },
        ],
        correctHanzi: '我明天上午去图书馆学汉语',
        correctPinyin: 'Wǒ míngtiān shàngwǔ qù túshūguǎn xué Hànyǔ',
        explanation: 'Chủ ngữ (我) + Thời gian (明天上午) + Đi đâu (去图书馆) + Làm gì (学汉语).',
      },
      {
        id: 'd7-a2',
        promptVi: 'Ghép câu tốt nghiệp lịch sự: “Xin hỏi, tôi có thể ngồi đây không?”',
        tiles: [
          { hanzi: '吗？', pinyin: 'ma?' },
          { hanzi: '坐这儿', pinyin: 'zuò zhèr' },
          { hanzi: '可以', pinyin: 'kěyǐ' },
          { hanzi: '请问，我', pinyin: 'Qǐngwèn, wǒ' },
        ],
        correctHanzi: '请问，我可以坐这儿吗？',
        correctPinyin: 'Qǐngwèn, wǒ kěyǐ zuò zhèr ma?',
        explanation: 'Mở đầu lịch sự 请问， + 我可以 + Hành động (坐这儿) + 吗？',
      },
    ],
    speakChallenge: {
      hanzi: '你好，我是越南人，很高兴认识你！',
      pinyin: 'Ní hǎo, wǒ shì Yuènán rén, hěn gāoxìng rènshi nǐ!',
      meaning: 'Xin chào, tôi là người Việt Nam, rất vui được làm quen với bạn!',
    },
    badgeTitle: 'Chứng Nhận Tốt Nghiệp Nhập Môn 7 Ngày',
  },
];

/* ========================================================================== */
/* BÁN NGUYÊN ÂM DẪN ĐẦU (y, w) + BẢNG CAO ĐỘ 4 THANH & 3 BIẾN ĐIỆU CỐT LÕI */
/* ========================================================================== */

export const BEGINNER_SEMI_VOWELS_2: readonly PinyinSoundItem[] = [
  {
    id: 'semi-y',
    symbol: 'y',
    category: 'initial',
    groupLabel: 'Âm dẫn đầu (y, w)',
    sampleHanzi: '衣',
    samplePinyin: 'yī',
    sampleMeaning: 'quần áo (đọc gần như i/d)',
    mouthDiagram: 'palatal-plain',
    vietnameseTip: 'Âm dẫn đứng đầu thay cho i/ü khi không có phụ âm đầu, đọc gần như "i" hoặc "d" nhẹ (yī, yú, yào).',
  },
  {
    id: 'semi-w',
    symbol: 'w',
    category: 'initial',
    groupLabel: 'Âm dẫn đầu (y, w)',
    sampleHanzi: '乌',
    samplePinyin: 'wū',
    sampleMeaning: 'màu đen/quạ (đọc gần như u/qu)',
    mouthDiagram: 'vowel-rounded-u',
    vietnameseTip: 'Âm dẫn tròn môi đứng đầu thay cho u khi đứng một mình, đọc gần như "u" hoặc "qu" tròn môi (wǒ, wèn).',
  },
];

export interface ToneChartEntry {
  id: string;
  toneNumber: 1 | 2 | 3 | 4 | 5;
  label: string;
  mark: string;
  pitchCode: string;
  summary: string;
  halfThirdTip?: string;
  exampleHanzi: string;
  examplePinyin: string;
  exampleMeaning: string;
}

export const BEGINNER_TONE_CHART_5: readonly ToneChartEntry[] = [
  {
    id: 'tc-1',
    toneNumber: 1,
    label: 'Thanh 1',
    mark: '—',
    pitchCode: '55',
    summary: 'Cao, ngang và ngân đều từ đầu đến cuối.',
    exampleHanzi: '妈',
    examplePinyin: 'mā',
    exampleMeaning: 'mẹ',
  },
  {
    id: 'tc-2',
    toneNumber: 2,
    label: 'Thanh 2',
    mark: '/',
    pitchCode: '35',
    summary: 'Kéo từ giữa đi lên như dấu sắc hỏi lại "hả?".',
    exampleHanzi: '麻',
    examplePinyin: 'má',
    exampleMeaning: 'cây gai / tê',
  },
  {
    id: 'tc-3',
    toneNumber: 3,
    label: 'Thanh 3',
    mark: 'v',
    pitchCode: '214',
    summary: 'Xuống thấp trầm rồi hơi nhích lên.',
    halfThirdTip: 'Mẹo thực tế: khi đứng trước thanh 1/2/4 chỉ đọc "nửa thanh 3" (chìm xuống thấp là xong).',
    exampleHanzi: '马',
    examplePinyin: 'mǎ',
    exampleMeaning: 'con ngựa',
  },
  {
    id: 'tc-4',
    toneNumber: 4,
    label: 'Thanh 4',
    mark: '\\',
    pitchCode: '51',
    summary: 'Rơi mạnh, dứt khoát từ trên cao xuống thấp.',
    exampleHanzi: '骂',
    examplePinyin: 'mà',
    exampleMeaning: 'mắng',
  },
  {
    id: 'tc-5',
    toneNumber: 5,
    label: 'Thanh nhẹ',
    mark: '·',
    pitchCode: 'Nhẹ',
    summary: 'Đọc ngắn, nhẹ và lướt theo âm tiết phía trước.',
    exampleHanzi: '好吗',
    examplePinyin: 'hǎo ma',
    exampleMeaning: 'tốt không? (ma hỏi "không?")',
  },
];

export interface CoreSandhiCard {
  id: string;
  title: string;
  ruleSummary: string;
  hanzi: string;
  writtenPinyin: string;
  spokenPinyin: string;
  writtenAudioText: string;
  meaning: string;
}

export const BEGINNER_SANDHI_CORE_3: readonly CoreSandhiCard[] = [
  {
    id: 'sandhi-t3',
    title: 'Hai thanh 3 đi liền',
    ruleSummary: 'Chữ đầu đọc thành thanh 2, chữ sau giữ thanh 3 (hoặc nửa thanh 3).',
    hanzi: '你好',
    writtenPinyin: 'nǐ hǎo',
    spokenPinyin: 'ní hǎo',
    writtenAudioText: '你。好',
    meaning: 'Xin chào',
  },
  {
    id: 'sandhi-yi',
    title: 'Biến điệu chữ 一 (yī)',
    ruleSummary: 'Đứng trước thanh 4 đọc yí (一+个 → yí gè); đứng trước thanh 1/2/3 đọc yì (一天 yì tiān).',
    hanzi: '一个',
    writtenPinyin: 'yī gè',
    spokenPinyin: 'yí gè',
    writtenAudioText: '一。个',
    meaning: 'một cái',
  },
  {
    id: 'sandhi-bu',
    title: 'Biến điệu chữ 不 (bù)',
    ruleSummary: 'Đứng trước thanh 4 đổi thành thanh 2 bú (不+是 → bú shì); trước thanh 1/2/3 vẫn giữ bù.',
    hanzi: '不是',
    writtenPinyin: 'bù shì',
    spokenPinyin: 'bú shì',
    writtenAudioText: '不。是',
    meaning: 'không phải',
  },
];

/* ========================================================================== */
/* BÀI TẬP ÁP DỤNG & SỬA LIỀN NGAY (29 BÀI TẬP · 4 DẠNG A / B / C / D)       */
/* ========================================================================== */

export type ExerciseCategoryType = 'A' | 'B' | 'C' | 'D';

export interface BeginnerInstantExercise {
  id: string;
  type: ExerciseCategoryType;
  mode: 'choice' | 'assemble';
  promptVi: string;
  /** Văn bản phát giọng Bắc Kinh (đặc biệt cho Dạng A & B) */
  audioText?: string;
  /** Dành cho Dạng A/B/C/D trắc nghiệm */
  options?: readonly { id: string; label: string; subLabel?: string }[];
  correctOptionId?: string;
  /** Dành cho Dạng D ghép thẻ từ thành câu */
  tiles?: readonly { hanzi: string; pinyin: string }[];
  correctHanzi?: string;
  correctPinyin?: string;
  correctDisplay: string;
  fixExplanation: string;
}

export const BEGINNER_EXERCISES_29: readonly BeginnerInstantExercise[] = [
  // DẠNG A — Nghe phân biệt 4 thanh điệu (8 câu)
  {
    id: 'ex-a1',
    type: 'A',
    mode: 'choice',
    promptVi: 'Nghe âm đọc và chọn đúng thanh điệu của tiếng “ma” (mẹ):',
    audioText: '妈',
    options: [
      { id: '1', label: 'mā (Thanh 1 —)', subLabel: '妈 · mẹ' },
      { id: '2', label: 'má (Thanh 2 /)', subLabel: '麻 · tê' },
      { id: '3', label: 'mǎ (Thanh 3 v)', subLabel: '马 · ngựa' },
      { id: '4', label: 'mà (Thanh 4 \\)', subLabel: '骂 · mắng' },
    ],
    correctOptionId: '1',
    correctDisplay: 'mā (Thanh 1 —)',
    fixExplanation: 'Âm mā giữ cao và ngân ngang đều (cao độ 55), không lên hay xuống giọng.',
  },
  {
    id: 'ex-a2',
    type: 'A',
    mode: 'choice',
    promptVi: 'Nghe âm đọc và chọn đúng thanh điệu của “ba” (bố):',
    audioText: '爸',
    options: [
      { id: '1', label: 'bā (Thanh 1 —)', subLabel: '八 · số 8' },
      { id: '2', label: 'bá (Thanh 2 /)', subLabel: '拔 · nhổ' },
      { id: '3', label: 'bǎ (Thanh 3 v)', subLabel: '把 · cầm' },
      { id: '4', label: 'bà (Thanh 4 \\)', subLabel: '爸 · bố' },
    ],
    correctOptionId: '4',
    correctDisplay: 'bà (Thanh 4 \\)',
    fixExplanation: 'Âm bà rơi nhanh và dứt khoát từ trên cao xuống thấp (51).',
  },
  {
    id: 'ex-a3',
    type: 'A',
    mode: 'choice',
    promptVi: 'Nghe âm đọc và chọn đúng thanh điệu của “shi” (là / phải):',
    audioText: '是',
    options: [
      { id: '1', label: 'shī (Thanh 1 —)', subLabel: '师 · thầy' },
      { id: '2', label: 'shí (Thanh 2 /)', subLabel: '十 · mười' },
      { id: '3', label: 'shǐ (Thanh 3 v)', subLabel: '使 · khiến' },
      { id: '4', label: 'shì (Thanh 4 \\)', subLabel: '是 · là' },
    ],
    correctOptionId: '4',
    correctDisplay: 'shì (Thanh 4 \\)',
    fixExplanation: '是 (shì) là Thanh 4 đi xuống dứt khoát, ngắn hơn Thanh 2 shí (十).',
  },
  {
    id: 'ex-a4',
    type: 'A',
    mode: 'choice',
    promptVi: 'Nghe âm đọc và chọn đúng thanh điệu của “wo” (tôi):',
    audioText: '我',
    options: [
      { id: '1', label: 'wō (Thanh 1 —)', subLabel: '窝 · tổ' },
      { id: '2', label: 'wó (Thanh 2 /)', subLabel: 'Thanh 2' },
      { id: '3', label: 'wǒ (Thanh 3 v)', subLabel: '我 · tôi' },
      { id: '4', label: 'wò (Thanh 4 \\)', subLabel: '握 · nắm' },
    ],
    correctOptionId: '3',
    correctDisplay: 'wǒ (Thanh 3 v)',
    fixExplanation: '我 (wǒ) hạ giọng trầm xuống đáy cổ họng rồi mới nhấc nhẹ lên (Thanh 3).',
  },
  {
    id: 'ex-a5',
    type: 'A',
    mode: 'choice',
    promptVi: 'Nghe âm đọc và chọn đúng thanh điệu của “tang” (đường / kẹo):',
    audioText: '糖',
    options: [
      { id: '1', label: 'tāng (Thanh 1 —)', subLabel: '汤 · canh' },
      { id: '2', label: 'táng (Thanh 2 /)', subLabel: '糖 · đường' },
      { id: '3', label: 'tǎng (Thanh 3 v)', subLabel: '躺 · nằm' },
      { id: '4', label: 'tàng (Thanh 4 \\)', subLabel: '烫 · nóng' },
    ],
    correctOptionId: '2',
    correctDisplay: 'táng (Thanh 2 /)',
    fixExplanation: '糖 (táng) là Thanh 2, kéo từ quãng giữa vút thẳng lên cao như dấu sắc.',
  },
  {
    id: 'ex-a6',
    type: 'A',
    mode: 'choice',
    promptVi: 'Nghe âm đọc và chọn đúng thanh điệu của “qi” (số 7):',
    audioText: '七',
    options: [
      { id: '1', label: 'qī (Thanh 1 —)', subLabel: '七 · số 7' },
      { id: '2', label: 'qí (Thanh 2 /)', subLabel: '骑 · cưỡi' },
      { id: '3', label: 'qǐ (Thanh 3 v)', subLabel: '起 · dậy' },
      { id: '4', label: 'qì (Thanh 4 \\)', subLabel: '气 · khí' },
    ],
    correctOptionId: '1',
    correctDisplay: 'qī (Thanh 1 —)',
    fixExplanation: '七 (qī) vừa bật hơi mạnh chữ q vừa giữ thanh 1 cao ngang đều.',
  },
  {
    id: 'ex-a7',
    type: 'A',
    mode: 'choice',
    promptVi: 'Nghe âm đọc và chọn đúng thanh điệu của “zhu” (chúc mừng):',
    audioText: '祝',
    options: [
      { id: '1', label: 'zhū (Thanh 1 —)', subLabel: '猪 · lợn' },
      { id: '2', label: 'zhú (Thanh 2 /)', subLabel: '竹 · tre' },
      { id: '3', label: 'zhǔ (Thanh 3 v)', subLabel: '主 · chính' },
      { id: '4', label: 'zhù (Thanh 4 \\)', subLabel: '祝 · chúc' },
    ],
    correctOptionId: '4',
    correctDisplay: 'zhù (Thanh 4 \\)',
    fixExplanation: '祝 (zhù) uốn đầu lưỡi ở âm zh và nhấn rơi mạnh xuống Thanh 4.',
  },
  {
    id: 'ex-a8',
    type: 'A',
    mode: 'choice',
    promptVi: 'Nghe âm đọc và chọn đúng thanh điệu của “ni” (bạn):',
    audioText: '你',
    options: [
      { id: '1', label: 'nī (Thanh 1 —)', subLabel: 'Thanh 1' },
      { id: '2', label: 'ní (Thanh 2 /)', subLabel: '尼 · ni' },
      { id: '3', label: 'nǐ (Thanh 3 v)', subLabel: '你 · bạn' },
      { id: '4', label: 'nì (Thanh 4 \\)', subLabel: '腻 · ngấy' },
    ],
    correctOptionId: '3',
    correctDisplay: 'nǐ (Thanh 3 v)',
    fixExplanation: 'Khi đứng một mình, 你 (nǐ) đọc trầm sâu xuống cổ họng ở Thanh 3.',
  },

  // DẠNG B — Nghe phân biệt cặp âm dễ nhầm (8 câu)
  {
    id: 'ex-b1',
    type: 'B',
    mode: 'choice',
    promptVi: 'Phân biệt cặp bật hơi / không bật hơi: bạn vừa nghe bā hay pā?',
    audioText: '怕',
    options: [
      { id: 'ba', label: 'b / ba (không bật hơi)', subLabel: 'ngậm môi đọc "p" nhẹ' },
      { id: 'pa', label: 'p / pà (bật hơi mạnh)', subLabel: 'đẩy hơi mạnh làm rung tờ giấy' },
    ],
    correctOptionId: 'pa',
    correctDisplay: 'p / pà (bật hơi mạnh)',
    fixExplanation: 'Âm "p" bật luồng hơi mạnh thoát ra từ hai môi; đặt tờ giấy trước miệng sẽ thấy giấy bay lên.',
  },
  {
    id: 'ex-b2',
    type: 'B',
    mode: 'choice',
    promptVi: 'Phân biệt cặp dà / tà: âm vừa phát có bật hơi mạnh không?',
    audioText: '大',
    options: [
      { id: 'da', label: 'dà (大 · không bật hơi)', subLabel: 'đọc gần như "t" nhẹ' },
      { id: 'ta', label: 'tà (踏 · bật hơi mạnh "th")', subLabel: 'đầu lưỡi chạm lợi bật gió mạnh' },
    ],
    correctOptionId: 'da',
    correctDisplay: 'dà (大 · không bật hơi)',
    fixExplanation: 'Chữ "d" tiếng Trung đọc giống "t" nhẹ không bật hơi (không đọc là "đờ" như tiếng Việt).',
  },
  {
    id: 'ex-b3',
    type: 'B',
    mode: 'choice',
    promptVi: 'Phân biệt cặp gē / kē: bạn vừa nghe âm cuống lưỡi nào?',
    audioText: '科',
    options: [
      { id: 'ge', label: 'gē (哥 · không bật hơi)', subLabel: 'đọc gần như "c/k" nhẹ' },
      { id: 'ke', label: 'kē (科 · bật hơi mạnh "kh")', subLabel: 'đẩy hơi mạnh từ cuống họng' },
    ],
    correctOptionId: 'ke',
    correctDisplay: 'kē (科 · bật hơi mạnh)',
    fixExplanation: 'Âm "k" bật hơi sắc và mạnh từ cuống họng, khác với "g" (giữ hơi, đọc như "c" nhẹ).',
  },
  {
    id: 'ex-b4',
    type: 'B',
    mode: 'choice',
    promptVi: 'Phân biệt cặp jī / qī (cùng kéo khóe miệng dẹt): bạn vừa nghe âm nào?',
    audioText: '鸡',
    options: [
      { id: 'ji', label: 'jī (鸡 · không bật hơi)', subLabel: 'mặt lưỡi chạm ngạc, êm gọn' },
      { id: 'qi', label: 'qī (七 · bật hơi mạnh)', subLabel: 'xì hơi sắc qua kẽ răng' },
    ],
    correctOptionId: 'ji',
    correctDisplay: 'jī (鸡 · không bật hơi)',
    fixExplanation: 'Cả j và q đều kéo khóe miệng hơi cười; nhưng j giữ hơi êm gọn, còn q phải bật luồng hơi mạnh.',
  },
  {
    id: 'ex-b5',
    type: 'B',
    mode: 'choice',
    promptVi: 'Phân biệt uốn lưỡi zhī vs thẳng lưỡi zī: bạn vừa nghe âm nào?',
    audioText: '知',
    options: [
      { id: 'zhi', label: 'zhī (知 · uốn đầu lưỡi)', subLabel: 'cuốn cong đầu lưỡi lên vòm trên' },
      { id: 'zi', label: 'zī (资 · đầu lưỡi thẳng)', subLabel: 'duỗi thẳng đầu lưỡi sau răng trên' },
    ],
    correctOptionId: 'zhi',
    correctDisplay: 'zhī (知 · uốn đầu lưỡi)',
    fixExplanation: 'Âm "zh" uốn cong đầu lưỡi lên vòm miệng (như "tr" nặng), trong khi "z" duỗi thẳng lưỡi chạm răng.',
  },
  {
    id: 'ex-b6',
    type: 'B',
    mode: 'choice',
    promptVi: 'Phân biệt uốn lưỡi bật hơi chī vs thẳng lưỡi bật hơi cī:',
    audioText: '次',
    options: [
      { id: 'chi', label: 'chī (吃 · uốn lưỡi + bật hơi)', subLabel: 'cong lưỡi lên vòm rồi bật hơi' },
      { id: 'ci', label: 'cì (次 · thẳng lưỡi + bật hơi)', subLabel: 'lưỡi thẳng sau răng + bật gió "tx"' },
    ],
    correctOptionId: 'ci',
    correctDisplay: 'cì (次 · thẳng lưỡi + bật hơi)',
    fixExplanation: 'Âm "c" giữ đầu lưỡi thẳng chạm sau răng trên rồi bật hơi ("txư"), sắc và mảnh hơn "ch" uốn lưỡi.',
  },
  {
    id: 'ex-b7',
    type: 'B',
    mode: 'choice',
    promptVi: 'Phân biệt uốn lưỡi shī vs thẳng lưỡi sī:',
    audioText: '师',
    options: [
      { id: 'shi', label: 'shī (师 · s nặng uốn lưỡi)', subLabel: 'cong đầu lưỡi thổi hơi dày' },
      { id: 'si', label: 'sī (思 · x thẳng lưỡi)', subLabel: 'duỗi lưỡi xì hơi nhẹ' },
    ],
    correctOptionId: 'shi',
    correctDisplay: 'shī (师 · s nặng uốn lưỡi)',
    fixExplanation: 'Âm "sh" có tiếng gió trầm dày do đầu lưỡi uốn cong lên, giống "s" nặng, không mảnh như "s".',
  },
  {
    id: 'ex-b8',
    type: 'B',
    mode: 'choice',
    promptVi: 'Phân biệt âm mũi nán (n) vs âm biên lán (l):',
    audioText: '蓝',
    options: [
      { id: 'nan', label: 'nán (男/难 · chữ n)', subLabel: 'luồng hơi đi lên mũi' },
      { id: 'lan', label: 'lán (蓝 · chữ l)', subLabel: 'hơi thoát qua hai bên rìa lưỡi' },
    ],
    correctOptionId: 'lan',
    correctDisplay: 'lán (蓝 · chữ l)',
    fixExplanation: 'Chữ "l" (lán) đầu lưỡi chạm lợi trên và cho hơi lướt hai bên lưỡi, không bị nghẹt mũi như "n".',
  },

  // DẠNG C — Kiểm tra quy tắc viết & biến điệu (5 câu)
  {
    id: 'ex-c1',
    type: 'C',
    mode: 'choice',
    promptVi: 'Khi ghép phụ âm “j” với nguyên âm tròn môi “ü”, cách viết Pinyin đúng là gì?',
    audioText: '居',
    options: [
      { id: 'ju', label: 'ju (bỏ 2 chấm trên đầu ü)' },
      { id: 'jv', label: 'jü (giữ nguyên 2 chấm trên đầu)' },
      { id: 'jiu', label: 'jiu' },
    ],
    correctOptionId: 'ju',
    correctDisplay: 'ju (bỏ 2 chấm trên đầu ü)',
    fixExplanation: 'Quy tắc vàng: ü khi đi sau j, q, x, y BẮT BUỘC bỏ 2 dấu chấm trên đầu (ju, qu, xu, yu) nhưng vẫn đọc là ü.',
  },
  {
    id: 'ex-c2',
    type: 'C',
    mode: 'choice',
    promptVi: 'Cụm “一 (yī) + 个 (gè)” khi đọc tự nhiên theo biến điệu chuẩn Bắc Kinh sẽ là:',
    audioText: '一个',
    options: [
      { id: 'yige1', label: 'yī gè (Thanh 1)' },
      { id: 'yige2', label: 'yí gè (Thanh 2)' },
      { id: 'yige4', label: 'yì gè (Thanh 4)' },
    ],
    correctOptionId: 'yige2',
    correctDisplay: 'yí gè (Thanh 2)',
    fixExplanation: 'Chữ 一 đứng trước Thanh 4 (gè) đổi thành Thanh 2 (yí gè). Trước Thanh 1/2/3 mới đọc thành yì.',
  },
  {
    id: 'ex-c3',
    type: 'C',
    mode: 'choice',
    promptVi: 'Cụm “不 (bù) + 是 (shì)” trong câu “không phải” đọc chuẩn thành:',
    audioText: '不是',
    options: [
      { id: 'bushi4', label: 'bù shì (giữ Thanh 4)' },
      { id: 'bushi2', label: 'bú shì (đổi thành Thanh 2)' },
      { id: 'bushi1', label: 'bū shì (đổi thành Thanh 1)' },
    ],
    correctOptionId: 'bushi2',
    correctDisplay: 'bú shì (Thanh 2)',
    fixExplanation: 'Chữ 不 đứng trước Thanh 4 (như 是 shì, 对 duì, 去 qù) phải biến điệu lên Thanh 2 đọc là bú.',
  },
  {
    id: 'ex-c4',
    type: 'C',
    mode: 'choice',
    promptVi: 'Khi 2 thanh 3 đứng liền nhau trong “你好 (nǐ + hǎo)”, cách đọc đúng là:',
    audioText: '你好',
    options: [
      { id: 'nihao33', label: 'nǐ hǎo (giữ cả hai thanh 3)' },
      { id: 'nihao23', label: 'ní hǎo (âm đầu đổi lên thanh 2)' },
      { id: 'nihao43', label: 'nì hǎo (âm đầu đọc thanh 4)' },
    ],
    correctOptionId: 'nihao23',
    correctDisplay: 'ní hǎo (âm đầu lên Thanh 2)',
    fixExplanation: 'Hai thanh 3 đi liền nhau thì chữ đầu tự động chuyển thành thanh 2 (nǐ hǎo → ní hǎo).',
  },
  {
    id: 'ex-c5',
    type: 'C',
    mode: 'choice',
    promptVi: 'Khi ghép phụ âm “d” với vận mẫu “uei”, dạng viết gọn đúng của Pinyin là:',
    audioText: '对',
    options: [
      { id: 'dui', label: 'duì (viết gọn bỏ chữ e ở giữa)' },
      { id: 'duei', label: 'duèi (giữ nguyên uei)' },
      { id: 'dei', label: 'dèi' },
    ],
    correctOptionId: 'dui',
    correctDisplay: 'duì (viết gọn thành -ui)',
    fixExplanation: 'Ba vần iou, uei, uen khi đứng sau phụ âm viết gọn thành -iu, -ui, -un (nhưng vẫn đọc đủ u-ây → duì).',
  },

  // DẠNG D — Ghép từ thành câu ngắn & Sửa câu sai (8 câu)
  {
    id: 'ex-d1',
    type: 'D',
    mode: 'assemble',
    promptVi: 'Chạm xếp thẻ thành câu chào cơ bản: “Xin chào!”',
    audioText: '你好',
    tiles: [
      { hanzi: '好', pinyin: 'hǎo' },
      { hanzi: '你', pinyin: 'nǐ' },
    ],
    correctHanzi: '你好',
    correctPinyin: 'Nǐ hǎo',
    correctDisplay: '你好 (Nǐ hǎo)',
    fixExplanation: '“你 (bạn) + 好 (tốt/khỏe)” tạo thành lời chào chuẩn xác nhất: 你好 (đọc là ní hǎo).',
  },
  {
    id: 'ex-d2',
    type: 'D',
    mode: 'assemble',
    promptVi: 'Ghép thành câu tự giới thiệu: “Tôi tên là An.”',
    audioText: '我叫安',
    tiles: [
      { hanzi: '安', pinyin: 'Ān' },
      { hanzi: '我', pinyin: 'Wǒ' },
      { hanzi: '叫', pinyin: 'jiào' },
    ],
    correctHanzi: '我叫安',
    correctPinyin: 'Wǒ jiào Ān',
    correctDisplay: '我叫安 (Wǒ jiào Ān)',
    fixExplanation: 'Cấu trúc giới thiệu tên: Chủ ngữ (我) + 叫 (tên là/gọi là) + Tên.',
  },
  {
    id: 'ex-d3',
    type: 'D',
    mode: 'assemble',
    promptVi: 'Ghép câu hỏi giá tiền nhanh khi mua sắm: “Bao nhiêu tiền?”',
    audioText: '多少钱',
    tiles: [
      { hanzi: '钱', pinyin: 'qián' },
      { hanzi: '多少', pinyin: 'duōshao' },
    ],
    correctHanzi: '多少钱',
    correctPinyin: 'Duōshao qián',
    correctDisplay: '多少钱 (Duōshao qián)',
    fixExplanation: 'Từ để hỏi số lượng/giá cả 多少 (bao nhiêu) đứng trước danh từ 钱 (tiền).',
  },
  {
    id: 'ex-d4',
    type: 'D',
    mode: 'assemble',
    promptVi: 'Ghép câu gọi đồ uống: “Tôi muốn uống nước.”',
    audioText: '我要喝水',
    tiles: [
      { hanzi: '水', pinyin: 'shuǐ' },
      { hanzi: '喝', pinyin: 'hē' },
      { hanzi: '要', pinyin: 'yào' },
      { hanzi: '我', pinyin: 'Wǒ' },
    ],
    correctHanzi: '我要喝水',
    correctPinyin: 'Wǒ yào hē shuǐ',
    correctDisplay: '我要喝水 (Wǒ yào hē shuǐ)',
    fixExplanation: 'Trật tự câu động từ tiếng Trung: Chủ ngữ (我) + 要 (muốn) + Động từ (喝) + Tân ngữ (水).',
  },
  {
    id: 'ex-d5',
    type: 'D',
    mode: 'assemble',
    promptVi: 'Ghép câu chuẩn trật tự địa điểm: “Tôi ăn cơm ở nhà.”',
    audioText: '我在家吃饭',
    tiles: [
      { hanzi: '吃饭', pinyin: 'chīfàn' },
      { hanzi: '在家', pinyin: 'zài jiā' },
      { hanzi: '我', pinyin: 'Wǒ' },
    ],
    correctHanzi: '我在家吃饭',
    correctPinyin: 'Wǒ zài jiā chīfàn',
    correctDisplay: '我在家吃饭 (Wǒ zài jiā chīfàn)',
    fixExplanation: 'BẪY NGƯỜI VIỆT: Địa điểm (在家) luôn đặt TRƯỚC hành động (吃饭), không nói 我吃饭在家.',
  },
  {
    id: 'ex-d6',
    type: 'D',
    mode: 'assemble',
    promptVi: 'Ghép câu cảm ơn lịch sự: “Cảm ơn bạn!”',
    audioText: '谢谢你',
    tiles: [
      { hanzi: '你', pinyin: 'nǐ' },
      { hanzi: '谢谢', pinyin: 'Xièxie' },
    ],
    correctHanzi: '谢谢你',
    correctPinyin: 'Xièxie nǐ',
    correctDisplay: '谢谢你 (Xièxie nǐ)',
    fixExplanation: 'Chữ 谢 thứ 2 đọc thanh nhẹ (xièxie), đi kèm đối tượng được cảm ơn ở sau (你).',
  },
  {
    id: 'ex-d7',
    type: 'D',
    mode: 'choice',
    promptVi: 'Sửa câu sai theo kiểu dịch từng chữ Việt: “我是很好” (Tôi thì rất khỏe) sửa thành câu chuẩn nào?',
    audioText: '我很好',
    options: [
      { id: 'ok', label: '我很好 (Wǒ hěn hǎo)', subLabel: 'Bỏ chữ 是 trước tính từ' },
      { id: 'bad1', label: '我是好 (Wǒ shì hǎo)', subLabel: 'Giữ chữ 是' },
      { id: 'bad2', label: '很好我 (Hěn hǎo wǒ)', subLabel: 'Đảo tính từ lên đầu' },
    ],
    correctOptionId: 'ok',
    correctDisplay: '我很好 (Wǒ hěn hǎo)',
    fixExplanation: 'Trong tiếng Trung, câu dùng tính từ làm vị ngữ KHÔNG dùng động từ 是 (là), mà dùng phó từ mức độ 很.',
  },
  {
    id: 'ex-d8',
    type: 'D',
    mode: 'choice',
    promptVi: 'Sửa câu sai: “你叫什么名字吗？” (Bạn tên là gì không?) sửa thành câu chuẩn nào?',
    audioText: '你叫什么名字？',
    options: [
      { id: 'ok', label: '你叫什么名字？ (Nǐ jiào shénme míngzi?)', subLabel: 'Đã có từ để hỏi 什么 nên bỏ 吗' },
      { id: 'bad1', label: '你什么名字吗？', subLabel: 'Giữ 吗 ở cuối câu' },
      { id: 'bad2', label: '你叫吗什么名字？', subLabel: 'Đặt 吗 ở giữa câu' },
    ],
    correctOptionId: 'ok',
    correctDisplay: '你叫什么名字？',
    fixExplanation: 'Câu đã có đại từ nghi vấn (什么, 谁, 哪儿, 多少...) thì TUYỆT ĐỐI không thêm trợ từ 吗 ở cuối câu.',
  },
];

/* ========================================================================== */
/* KHO 40 CÂU GIAO TIẾP THỰC TẾ LUYỆN ĐỌC & NGHE (5 NHÓM × 8 CÂU)            */
/* ========================================================================== */

export type DailySentenceGroupId =
  | 'chao-hoi'
  | 'sinh-ton'
  | 'so-mua-sam'
  | 'an-uong-di-lai'
  | 'cong-viec-xuong';

export interface DailySentenceGroupMeta {
  id: DailySentenceGroupId;
  title: string;
  subtitle: string;
}

export interface DailySentenceItem {
  id: string;
  groupId: DailySentenceGroupId;
  hanzi: string;
  pinyin: string;
  hanViet: string;
  meaning: string;
}

export const DAILY_40_SENTENCE_GROUPS: readonly DailySentenceGroupMeta[] = [
  { id: 'chao-hoi', title: '1. Chào hỏi & Lịch sự', subtitle: '8 câu mở đầu tự nhiên hằng ngày' },
  { id: 'sinh-ton', title: '2. Giao tiếp sinh tồn', subtitle: '8 câu dùng ngay khi chưa biết nhiều' },
  { id: 'so-mua-sam', title: '3. Số đếm, Giờ & Mua sắm', subtitle: '8 câu hỏi giá, giờ giấc & thanh toán' },
  { id: 'an-uong-di-lai', title: '4. Ăn uống & Đi lại', subtitle: '8 câu gọi món & hỏi đường' },
  { id: 'cong-viec-xuong', title: '5. Công việc, Xưởng & Văn phòng', subtitle: '8 câu phối hợp công việc cơ bản' },
];

export const DAILY_40_SENTENCES: readonly DailySentenceItem[] = [
  // Nhóm 1 — Chào hỏi & Lịch sự (8 câu)
  { id: 'ds-01', groupId: 'chao-hoi', hanzi: '你好！', pinyin: 'Nǐ hǎo!', hanViet: 'Nhĩ hảo!', meaning: 'Xin chào!' },
  { id: 'ds-02', groupId: 'chao-hoi', hanzi: '早上好！', pinyin: 'Zǎoshang hǎo!', hanViet: 'Tảo thượng hảo!', meaning: 'Chào buổi sáng!' },
  { id: 'ds-03', groupId: 'chao-hoi', hanzi: '你叫什么名字？', pinyin: 'Nǐ jiào shénme míngzi?', hanViet: 'Nhĩ khiếu thập ma danh tự?', meaning: 'Bạn tên là gì?' },
  { id: 'ds-04', groupId: 'chao-hoi', hanzi: '我叫安，很高兴认识你！', pinyin: 'Wǒ jiào Ān, hěn gāoxìng rènshi nǐ!', hanViet: 'Ngã khiếu An, ngận cao hứng nhận thức nhĩ!', meaning: 'Tôi tên là An, rất vui được làm quen với bạn!' },
  { id: 'ds-05', groupId: 'chao-hoi', hanzi: '谢谢你！', pinyin: 'Xièxie nǐ!', hanViet: 'Tạ tạ nhĩ!', meaning: 'Cảm ơn bạn!' },
  { id: 'ds-06', groupId: 'chao-hoi', hanzi: '不客气！', pinyin: 'Bú kèqi!', hanViet: 'Bất khách khí!', meaning: 'Đừng khách sáo / Không có chi!' },
  { id: 'ds-07', groupId: 'chao-hoi', hanzi: '对不起，没关系。', pinyin: 'Duìbuqǐ, méi guānxi.', hanViet: 'Đối bất khởi, một quan hệ.', meaning: 'Xin lỗi, không sao đâu.' },
  { id: 'ds-08', groupId: 'chao-hoi', hanzi: '再见！明天见！', pinyin: 'Zàijiàn! Míngtiān jiàn!', hanViet: 'Tái kiến! Minh thiên kiến!', meaning: 'Tạm biệt! Hẹn gặp lại ngày mai!' },

  // Nhóm 2 — Giao tiếp sinh tồn khi chưa biết nhiều (8 câu)
  { id: 'ds-09', groupId: 'sinh-ton', hanzi: '请说慢一点儿。', pinyin: 'Qǐng shuō màn yìdiǎnr.', hanViet: 'Thỉnh thuyết mạn nhất điểm nhi.', meaning: 'Xin hãy nói chậm một chút.' },
  { id: 'ds-10', groupId: 'sinh-ton', hanzi: '我听不懂。', pinyin: 'Wǒ tīng bù dǒng.', hanViet: 'Ngã thính bất đổng.', meaning: 'Tôi nghe không hiểu.' },
  { id: 'ds-11', groupId: 'sinh-ton', hanzi: '这个用汉语怎么说？', pinyin: 'Zhège yòng Hànyǔ zěnme shuō?', hanViet: 'Giá cá dụng Hán ngữ chẩm ma thuyết?', meaning: 'Cái này bằng tiếng Trung nói thế nào?' },
  { id: 'ds-12', groupId: 'sinh-ton', hanzi: '请再说一遍。', pinyin: 'Qǐng zài shuō yí biàn.', hanViet: 'Thỉnh tái thuyết nhất biến.', meaning: 'Xin vui lòng nói lại một lần nữa.' },
  { id: 'ds-13', groupId: 'sinh-ton', hanzi: '没问题！', pinyin: 'Méi wèntí!', hanViet: 'Một vấn đề!', meaning: 'Không thành vấn đề!' },
  { id: 'ds-14', groupId: 'sinh-ton', hanzi: '好的，我知道了。', pinyin: 'Hǎo de, wǒ zhīdào le.', hanViet: 'Hảo đích, ngã tri đạo liễu.', meaning: 'Được rồi, tôi hiểu/biết rồi.' },
  { id: 'ds-15', groupId: 'sinh-ton', hanzi: '我是越南人。', pinyin: 'Wǒ shì Yuènán rén.', hanViet: 'Ngã thị Việt Nam nhân.', meaning: 'Tôi là người Việt Nam.' },
  { id: 'ds-16', groupId: 'sinh-ton', hanzi: '我在学汉语。', pinyin: 'Wǒ zài xué Hànyǔ.', hanViet: 'Ngã tại học Hán ngữ.', meaning: 'Tôi đang học tiếng Trung.' },

  // Nhóm 3 — Số đếm, Giờ giấc & Mua sắm (8 câu)
  { id: 'ds-17', groupId: 'so-mua-sam', hanzi: '现在几点？', pinyin: 'Xiànzài jǐ diǎn?', hanViet: 'Hiện tại kỷ điểm?', meaning: 'Bây giờ là mấy giờ?' },
  { id: 'ds-18', groupId: 'so-mua-sam', hanzi: '现在早上八点半。', pinyin: 'Xiànzài zǎoshang bā diǎn bàn.', hanViet: 'Hiện tại tảo thượng bát điểm bán.', meaning: 'Bây giờ là 8 giờ rưỡi sáng.' },
  { id: 'ds-19', groupId: 'so-mua-sam', hanzi: '这个多少钱？', pinyin: 'Zhège duōshao qián?', hanViet: 'Giá cá đa thiểu tiền?', meaning: 'Cái này bao nhiêu tiền?' },
  { id: 'ds-20', groupId: 'so-mua-sam', hanzi: '太贵了，能便宜一点儿吗？', pinyin: 'Tài guì le, néng piányi yìdiǎnr ma?', hanViet: 'Thái quý liễu, năng tiện nghi nhất điểm nhi ma?', meaning: 'Đắt quá rồi, có thể bớt chút được không?' },
  { id: 'ds-21', groupId: 'so-mua-sam', hanzi: '我要这个。', pinyin: 'Wǒ yào zhège.', hanViet: 'Ngã yếu giá cá.', meaning: 'Tôi lấy cái này.' },
  { id: 'ds-22', groupId: 'so-mua-sam', hanzi: '一共五十块。', pinyin: 'Yígòng wǔshí kuài.', hanViet: 'Nhất cộng ngũ thập khối.', meaning: 'Tổng cộng 50 tệ.' },
  { id: 'ds-23', groupId: 'so-mua-sam', hanzi: '可以用手机付款吗？', pinyin: 'Kěyǐ yòng shǒujī fùkuǎn ma?', hanViet: 'Khả dĩ dụng thủ cơ phó khoản ma?', meaning: 'Có thể thanh toán bằng điện thoại không?' },
  { id: 'ds-24', groupId: 'so-mua-sam', hanzi: '找你十块，谢谢！', pinyin: 'Zhǎo nǐ shí kuài, xièxie!', hanViet: 'Trảo nhĩ thập khối, tạ tạ!', meaning: 'Thối lại bạn 10 tệ, cảm ơn!' },

  // Nhóm 4 — Ăn uống & Đi lại (8 câu)
  { id: 'ds-25', groupId: 'an-uong-di-lai', hanzi: '我饿了，我们去吃饭吧。', pinyin: 'Wǒ è le, wǒmen qù chīfàn ba.', hanViet: 'Ngã ngạ liễu, ngã môn khứ ngật phạn ba.', meaning: 'Tôi đói rồi, chúng ta đi ăn cơm thôi.' },
  { id: 'ds-26', groupId: 'an-uong-di-lai', hanzi: '请问，洗手间在哪儿？', pinyin: 'Qǐngwèn, xǐshǒujiān zài nǎr?', hanViet: 'Thỉnh vấn, tẩy thủ gian tại ná nhi?', meaning: 'Xin hỏi, nhà vệ sinh ở đâu ạ?' },
  { id: 'ds-27', groupId: 'an-uong-di-lai', hanzi: '服务员，请给我菜单。', pinyin: 'Fúwùyuán, qǐng gěi wǒ càidān.', hanViet: 'Phục vụ viên, thỉnh cấp ngã thái đơn.', meaning: 'Phục vụ ơi, vui lòng cho tôi xem thực đơn.' },
  { id: 'ds-28', groupId: 'an-uong-di-lai', hanzi: '我不吃辣。', pinyin: 'Wǒ bù chī là.', hanViet: 'Ngã bất ngật lạt.', meaning: 'Tôi không ăn cay.' },
  { id: 'ds-29', groupId: 'an-uong-di-lai', hanzi: '我想喝一杯水 / 咖啡。', pinyin: 'Wǒ xiǎng hē yì bēi shuǐ / kāfēi.', hanViet: 'Ngã tưởng hát nhất bôi thủy / ca phê.', meaning: 'Tôi muốn uống một ly nước / cà phê.' },
  { id: 'ds-30', groupId: 'an-uong-di-lai', hanzi: '很好吃！', pinyin: 'Hěn hǎochī!', hanViet: 'Ngận hảo ngật!', meaning: 'Rất ngon!' },
  { id: 'ds-31', groupId: 'an-uong-di-lai', hanzi: '去机场怎么走？', pinyin: 'Qù jīchǎng zěnme zǒu?', hanViet: 'Khứ cơ trường chẩm ma tẩu?', meaning: 'Đi sân bay đi đường nào ạ?' },
  { id: 'ds-32', groupId: 'an-uong-di-lai', hanzi: '离这里远不远？', pinyin: 'Lí zhèlǐ yuǎn bù yuǎn?', hanViet: 'Ly giá lý viễn bất viễn?', meaning: 'Cách đây có xa không?' },

  // Nhóm 5 — Công việc, Xưởng & Văn phòng cơ bản (8 câu)
  { id: 'ds-33', groupId: 'cong-viec-xuong', hanzi: '你辛苦了！', pinyin: 'Nǐ xīnkǔ le!', hanViet: 'Nhĩ tân khổ liễu!', meaning: 'Bạn vất vả rồi!' },
  { id: 'ds-34', groupId: 'cong-viec-xuong', hanzi: '今天我有点儿忙。', pinyin: 'Jīntiān wǒ yǒudiǎnr máng.', hanViet: 'Kim thiên ngã hữu điểm nhi mang.', meaning: 'Hôm nay tôi hơi bận một chút.' },
  { id: 'ds-35', groupId: 'cong-viec-xuong', hanzi: '这个怎么做？', pinyin: 'Zhège zěnme zuò?', hanViet: 'Giá cá chẩm ma tố?', meaning: 'Cái này làm thế nào?' },
  { id: 'ds-36', groupId: 'cong-viec-xuong', hanzi: '我马上去做。', pinyin: 'Wǒ mǎshàng qù zuò.', hanViet: 'Ngã mã thượng khứ tố.', meaning: 'Tôi đi làm ngay đây.' },
  { id: 'ds-37', groupId: 'cong-viec-xuong', hanzi: '请帮我一下。', pinyin: 'Qǐng bāng wǒ yíxià.', hanViet: 'Thỉnh bang ngã nhất hạ.', meaning: 'Vui lòng giúp tôi một tay.' },
  { id: 'ds-38', groupId: 'cong-viec-xuong', hanzi: '什么时候下班？', pinyin: 'Shénme shíhou xiàbān?', hanViet: 'Thập ma thời hậu hạ ban?', meaning: 'Khi nào thì tan làm?' },
  { id: 'ds-39', groupId: 'cong-viec-xuong', hanzi: '明天见经理。', pinyin: 'Míngtiān jiàn jīnglǐ.', hanViet: 'Minh thiên kiến kinh lý.', meaning: 'Ngày mai gặp giám đốc / quản lý.' },
  { id: 'ds-40', groupId: 'cong-viec-xuong', hanzi: '已经准备好了。', pinyin: 'Yǐjīng zhǔnbèi hǎo le.', hanViet: 'Dĩ kinh chuẩn bị hảo liễu.', meaning: 'Đã chuẩn bị xong rồi.' },
];

