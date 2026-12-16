import { HSK1_VOCAB_300_ITEMS } from '@/lib/hsk1Vocab300Data';
import {
  HSK1_GRAMMAR_4_LAYERS_BY_ID,
  HSK1_GRAMMAR_25_RULES,
} from '@/lib/hsk1Grammar25Data';

import {
  HSK1_LISTENING_15_QUESTIONS,
  HSK1_VOCAB_15_QUESTIONS,
} from '@/lib/hsk1Practice75Part1';
import {
  HSK1_GRAMMAR_15_QUESTIONS,
  HSK1_MOCK_1_15_QUESTIONS,
  HSK1_MOCK_2_15_QUESTIONS,
} from '@/lib/hsk1Practice75Part2';

export type Hsk1DrillQuestionKind = 'choice' | 'listening' | 'sentence_order';

export interface Hsk1DrillQuestion {
  id: string;
  kind: Hsk1DrillQuestionKind;
  sectionTag: string;
  prompt: string;
  hanziHint?: string;
  audioText?: string;
  audioPinyin?: string;
  options: string[];
  /** Cho dạng ghép từ thành câu: mảng các mảnh từ vựng đã trộn hoặc sẽ trộn */
  wordTiles?: string[];
  correctAnswer: string;
  /** Câu chữ Hán hoàn chỉnh cho các câu sắp xếp thứ tự ① ② ③ ④ ⑤ để hỗ trợ luyện đọc AI */
  correctSentenceHanzi?: string;
  correctPinyin?: string;
  explanation: string;
}

export interface Hsk1PracticeSet {
  id: string;
  title: string;
  subtitle: string;
  estimatedMinutes: number;
  timeLimitSeconds?: number;
  questions: Hsk1DrillQuestion[];
}

export type Hsk1TopicId = 'vocab-pinyin' | 'listening' | 'grammar-builder' | 'mock-exams';

export interface Hsk1TopicModule {
  id: Hsk1TopicId;
  shortTitle: string;
  title: string;
  description: string;
  sets: Hsk1PracticeSet[];
}

export interface Hsk1PreviewPage {
  pageNumber: number;
  chapterLabel: string;
  title: string;
  intro: string;
  vocabRows?: ReadonlyArray<{
    order?: number;
    hanzi: string;
    pinyin: string;
    hanViet: string;
    meaning: string;
    example: string;
    examplePinyin?: string;
    exampleMeaning: string;
  }>;
  grammarBlocks?: ReadonlyArray<{
    grammarKey?: string;
    pattern: string;
    title: string;
    rule: string;
    exampleHanzi: string;
    examplePinyin: string;
    exampleMeaning: string;
  }>;
  checklist?: readonly string[];
}

export const HSK1_PREVIEW_PAGES: readonly Hsk1PreviewPage[] = [
  {
    pageNumber: 1,
    chapterLabel: 'Trang 1 / 3 · Tổng quan & Quy tắc Phát âm HSK 1 (3.0)',
    title: 'Lộ trình 300 Từ vựng HSK 1 (Chuẩn HSK 3.0) & Biến điệu Cốt lõi',
    intro:
      'Khác với khung HSK 2.0 cũ (chỉ 150 từ), HSK 1 chuẩn 3.0 mở rộng lên 500 từ/âm tiết nền tảng với 300 từ giao tiếp thực chiến hằng ngày như 刚才 (vừa nãy), 觉得 (cảm thấy), 准备 (chuẩn bị), 上网 (lên mạng), 帮助 (giúp đỡ).',
    grammarBlocks: [
      {
        grammarKey: 'sandhi-t3',
        pattern: 'Thanh 3 + Thanh 3 → Thanh 2 + Thanh 3',
        title: 'Quy tắc biến điệu Thanh 3 bắt buộc',
        rule: 'Hai thanh 3 đứng cạnh nhau thì âm tiết đầu đọc thành thanh 2 (dấu sắc nhẹ đi lên), âm tiết sau giữ nguyên thanh 3.',
        exampleHanzi: '你好 · 很好 · 可以',
        examplePinyin: 'nǐ hǎo → ní hǎo · hěn hǎo → hén hǎo · kěyǐ → kéyǐ',
        exampleMeaning: 'Xin chào · Rất khỏe · Có thể',
      },
      {
        grammarKey: 'sandhi-yi',
        pattern: 'Đứng riêng yī · Trước Thanh 4 → yí · Trước T1,2,3 → yì',
        title: 'Quy tắc biến điệu của chữ 一 (yī)',
        rule: 'Đứng một mình hoặc số đếm đọc thanh 1 (第一 dì-yī); đứng trước thanh 4 đọc thanh 2 (yí); đứng trước thanh 1, 2, 3 đọc thanh 4 (yì).',
        exampleHanzi: '第一 · 一个 · 一天',
        examplePinyin: 'dì-yī · yí gè · yì tiān',
        exampleMeaning: 'Thứ nhất · Một cái · Một ngày',
      },
      {
        grammarKey: 'sandhi-bu',
        pattern: 'Trước Thanh 1,2,3 → bù · Trước Thanh 4 → bú',
        title: 'Quy tắc biến điệu của chữ 不 (bù)',
        rule: 'Chữ 不 đứng một mình hoặc trước thanh 1, 2, 3 giữ nguyên thanh 4 (bù); đứng trước thanh 4 đọc thành thanh 2 (bú).',
        exampleHanzi: '不喝 · 不是 · 不客气',
        examplePinyin: 'bù hē · bú shì · bú kèqi',
        exampleMeaning: 'Không uống · Không phải · Đừng khách sáo',
      },
    ],
    checklist: [
      'Phân biệt cặp âm bật hơi / không bật hơi: p – b, t – d, k – g, q – j, c – z, ch – zh.',
      'Chú ý nhóm âm uốn lưỡi zh, ch, sh, r và âm mặt lưỡi j, q, x khi đi với ü (viết là u nhưng đọc tròn môi).',
      'Nắm vững khinh thanh (thanh nhẹ) ở các trợ từ 吗, 呢, 吧, 的, 了 và từ láy 爸爸, 妈妈, 谢谢.',
    ],
  },
  {
    pageNumber: 2,
    chapterLabel: 'Trang 2 / 3 · Trích đoạn 300 Từ vựng HSK 1 (Chuẩn 3.0)',
    title: '10 Từ Vựng Đầu Tiên (#001–#010) — Chào hỏi, Đại từ & Giao tiếp',
    intro:
      'Dưới đây là 10 từ vựng mở đầu trích từ bộ 300 từ HSK 1 (3.0) theo định dạng Chữ Hán | Pinyin | Hán-Việt | Nghĩa tiếng Việt kèm câu ví dụ thực tế. Bấm nút 1x hoặc 0.75x để nghe giọng Bắc Kinh.',
    vocabRows: HSK1_VOCAB_300_ITEMS.slice(0, 10).map((item) => ({
      order: item.order,
      hanzi: item.hanzi,
      pinyin: item.pinyin,
      hanViet: item.hanViet,
      meaning: item.meaning,
      example: item.exampleHanzi,
      examplePinyin: item.examplePinyin,
      exampleMeaning: item.exampleMeaning,
    })),
  },
  {
    pageNumber: 3,
    chapterLabel: 'Trang 3 / 3 · Phân Tích Ngữ Pháp 4 Lớp (3 / 25 Cấu trúc)',
    title: '3 Cấu Trúc Ngữ Pháp Cốt Lõi Đầu Tiên (g01–g03)',
    intro:
      'Mỗi cấu trúc trong Chương 3 Cẩm Nang E-book đều được trình bày theo 4 lớp: (1) Sơ đồ công thức khối màu, (2) Giải mã tư duy Việt–Trung, (3) Cảnh báo bẫy dịch từng chữ và (4) Ví dụ thực tế bóc tách từng cụm từ với giọng đọc 1.0x & 0.75x.',
    grammarBlocks: HSK1_GRAMMAR_25_RULES.slice(0, 3).map((rule) => {
      const layer = HSK1_GRAMMAR_4_LAYERS_BY_ID[rule.id];
      const firstEx = rule.examples[0];
      return {
        grammarKey: rule.id,
        pattern: rule.formula,
        title: `${String(rule.index).padStart(2, '0')}. ${rule.title}`,
        rule: layer
          ? `${layer.mindsetNote} • Cảnh báo bẫy dịch: Cần tránh "${layer.trapComparison.wrongHanzi}" (${layer.trapComparison.wrongLiteral}) → Chuẩn xác: "${layer.trapComparison.correctHanzi}" (${layer.trapComparison.correctMeaning}).`
          : `${rule.explanation} ${rule.vietnameseMistake}`,
        exampleHanzi: firstEx.hanzi,
        examplePinyin: firstEx.pinyin,
        exampleMeaning: firstEx.meaning,
      };
    }),
  },
];

export const HSK1_PREVIEW_QUESTIONS: readonly Hsk1DrillQuestion[] =
  HSK1_VOCAB_15_QUESTIONS.slice(0, 5);

export const HSK1_TOPICS: readonly Hsk1TopicModule[] = [
  {
    id: 'vocab-pinyin',
    shortTitle: 'Chuyên đề 1 · Từ vựng & Pinyin (15 câu)',
    title: 'Chuyên đề 1: Từ vựng HSK 3.0, Bộ thủ & Quy tắc Biến điệu (15 câu)',
    description:
      '15 câu hỏi cốt lõi (q_v01–q_v15) kiểm tra biến điệu Thanh 3, biến điệu 一/不, nhận diện bộ thủ minh họa, từ vựng mới HSK 1 (3.0), lượng từ và phân biệt 二/两.',
    sets: [
      {
        id: 'vp-set-1',
        title: 'Bài 1: Biến điệu Thanh điệu, Bộ thủ & Từ vựng mới HSK 3.0',
        subtitle: '7 câu thực chiến (q_v01–q_v07) · Thanh 3, 一/不, bộ 亻/讠 & 刚才/准备/觉得',
        estimatedMinutes: 6,
        questions: [...HSK1_VOCAB_15_QUESTIONS.slice(0, 7)],
      },
      {
        id: 'vp-set-2',
        title: 'Bài 2: Lượng từ chuẩn, Phân biệt 二/两 & Ngữ cảnh đời sống',
        subtitle: '8 câu thực chiến (q_v08–q_v15) · Lượng từ 本/件/杯, từ trái nghĩa & giao tiếp',
        estimatedMinutes: 7,
        questions: [...HSK1_VOCAB_15_QUESTIONS.slice(7, 15)],
      },
    ],
  },
  {
    id: 'listening',
    shortTitle: 'Chuyên đề 2 · Nghe hiểu Bắc Kinh (15 câu)',
    title: 'Chuyên đề 2: Phản xạ Nghe hiểu Giọng Bắc Kinh 0.75x & 1.0x (15 câu)',
    description:
      '15 câu nghe hiểu (q_l01–q_l15) phát âm trực tiếp bởi giọng Nam/Nữ Bắc Kinh chuẩn tốc độ 1.0x và 0.75x, rèn phản xạ giờ giấc, mua sắm, giao thông và bẫy phủ định.',
    sets: [
      {
        id: 'ls-set-1',
        title: 'Bài 1: Nghe hiểu Giao tiếp, Giờ giấc, Giá cả & Đi lại',
        subtitle: '8 câu nghe hiểu (q_l01–q_l08) · Giọng Nam/Nữ Bắc Kinh tốc độ 1.0x & 0.75x',
        estimatedMinutes: 8,
        questions: [...HSK1_LISTENING_15_QUESTIONS.slice(0, 8)],
      },
      {
        id: 'ls-set-2',
        title: 'Bài 2: Nghe hiểu Tình huống, Bẫy phủ định & Hành động nối tiếp',
        subtitle: '7 câu nghe hiểu (q_l09–q_l15) · Phân biệt 刚才, 正在……呢 & câu nhờ vả',
        estimatedMinutes: 8,
        questions: [...HSK1_LISTENING_15_QUESTIONS.slice(8, 15)],
      },
    ],
  },
  {
    id: 'grammar-builder',
    shortTitle: 'Chuyên đề 3 · Ngữ pháp & Trật tự câu (15 câu)',
    title: 'Chuyên đề 3: Sắp xếp Trật tự câu & Phá bẫy Ngữ pháp HSK 1 (15 câu)',
    description:
      '15 câu hỏi (q_g01–q_g15) luyện ghép trật tự câu chuẩn (Thời gian → Địa điểm → Hành động, 把, 得, 正在……呢) và tránh lỗi dịch từng chữ từ tiếng Việt.',
    sets: [
      {
        id: 'gr-set-1',
        title: 'Bài 1: Sắp xếp Trật tự câu chuẩn HSK 1 (3.0)',
        subtitle: '8 câu ghép trật tự (q_g01–q_g08) · Câu liên động, 把, 得 & động từ ly hợp',
        estimatedMinutes: 8,
        questions: [...HSK1_GRAMMAR_15_QUESTIONS.slice(0, 8)],
      },
      {
        id: 'gr-set-2',
        title: 'Bài 2: Phá bẫy dịch Việt–Trung & Ngữ pháp cốt lõi',
        subtitle: '7 câu sửa lỗi ngữ pháp (q_g09–q_g15) · Câu chữ 是, 有点儿/一点儿, V 不 V',
        estimatedMinutes: 7,
        questions: [...HSK1_GRAMMAR_15_QUESTIONS.slice(8, 15)],
      },
    ],
  },
  {
    id: 'mock-exams',
    shortTitle: 'Chuyên đề 4 · 2 Đề Thi Thử Tổng Hợp (30 câu)',
    title: 'Chuyên đề 4: Bộ 2 Đề Thi Thử Tổng Hợp Chuẩn HSK 1 (3.0) — 30 Câu',
    description:
      '2 Đề thi thử bấm giờ (15 câu/đề = 30 câu: 5 Nghe hiểu + 5 Từ vựng + 2 Đọc hiểu + 3 Ngữ pháp). Sau khi nộp bài, hệ thống tự đồng bộ Sổ tay lỗi sai & kích hoạt Gia sư AI nhận xét riêng.',
    sets: [
      {
        id: 'mock-1',
        title: 'Đề Thi Thử Số 01 · Tổng hợp Chuẩn HSK 1 (3.0)',
        subtitle: '15 câu bấm giờ 20 phút (q_m1_01–q_m1_15) · Kích hoạt Gia sư AI nhận xét sau khi nộp',
        estimatedMinutes: 20,
        timeLimitSeconds: 20 * 60,
        questions: [...HSK1_MOCK_1_15_QUESTIONS],
      },
      {
        id: 'mock-2',
        title: 'Đề Thi Thử Số 02 · Tổng hợp Nâng cao HSK 1 (3.0)',
        subtitle: '15 câu bấm giờ 20 phút (q_m2_01–q_m2_15) · Kích hoạt Gia sư AI nhận xét sau khi nộp',
        estimatedMinutes: 20,
        timeLimitSeconds: 20 * 60,
        questions: [...HSK1_MOCK_2_15_QUESTIONS],
      },
    ],
  },
];
