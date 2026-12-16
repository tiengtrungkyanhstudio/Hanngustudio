export type {
  EbookVocabItem,
  EbookVocabTopic,
  EbookVocabTopicId,
} from '@/lib/hsk1VocabTypes';

export {
  HSK1_VOCAB_300_ITEMS as HSK1_VOCAB_ITEMS,
  HSK1_VOCAB_300_TOPICS as HSK1_VOCAB_TOPICS,
} from '@/lib/hsk1Vocab300Data';

export type { EbookGrammarRule } from '@/lib/hsk1Grammar4LayerTypes';
export { HSK1_GRAMMAR_25_RULES } from '@/lib/hsk1Grammar25Data';

export interface RoadmapStepItem {
  stepNumber: string;
  title: string;
  duration: string;
  target: string;
  actions: readonly string[];
}

export interface ToneRuleItem {
  id: string;
  toneLabel: string;
  contour: string;
  pitchDescription: string;
  sampleHanzi: string;
  samplePinyin: string;
  sampleMeaning: string;
  audioText: string;
}

export interface SandhiExampleItem {
  hanzi: string;
  pinyin: string;
  writtenPinyin: string;
  spokenPinyin: string;
  writtenAudioText: string;
  ruleGroupLabel?: string;
  meaning: string;
}

export interface SandhiRuleItem {
  id: string;
  title: string;
  badge: string;
  formula: string;
  rule: string;
  examples: readonly SandhiExampleItem[];
  vietnameseTip: string;
}

export const HSK1_ROADMAP_STEPS: readonly RoadmapStepItem[] = [
  {
    stepNumber: '01',
    title: 'Bước 1 · Chuẩn hóa Thanh điệu & Biến điệu Bắc Kinh',
    duration: 'Tuần 1 (Ngày 1–7)',
    target: 'Phân biệt chính xác 4 thanh + khinh thanh, bật hơi (p/t/k/q/c/ch) và 3 quy tắc biến điệu.',
    actions: [
      'Nghe lặp lại bảng 4 thanh điệu bằng tốc độ chậm 0.75x trước khi chuyển sang 1.0x.',
      'Thu âm thử cặp âm dễ nhầm của người Việt (z/zh, c/ch, s/sh, j/q/x + ü) tại mục AI Luyện Phát Âm.',
      'Thuộc lòng phản xạ biến điệu Thanh 3 (你好 ní hǎo), 一 (yí/yì) và 不 (bú/bù).',
    ],
  },
  {
    stepNumber: '02',
    title: 'Bước 2 · Nạp 300 Từ vựng Thực chiến theo 8 Chủ đề',
    duration: 'Tuần 2–4 (Ngày 8–28)',
    target: 'Thuộc mặt chữ Hán, Pinyin, âm Hán Việt và phản xạ đặt câu ngắn trong giao tiếp.',
    actions: [
      'Mỗi ngày học 12–15 từ theo cụm chủ đề ở Chương 2, ưu tiên nhớ kèm câu ví dụ hoàn chỉnh.',
      'Bật tính năng "Ẩn Pinyin" và "Ẩn Nghĩa tiếng Việt" trên thanh công cụ để tự kiểm tra trí nhớ.',
      'Kết hợp luyện Flashcard và tập tô nét chữ Hán cơ bản để nhớ bộ thủ lâu hơn.',
    ],
  },
  {
    stepNumber: '03',
    title: 'Bước 3 · Làm chủ 25 Cấu trúc Ngữ pháp & Trật tự câu STPVO',
    duration: 'Tuần 5–6 (Ngày 29–42)',
    target: 'Ghép câu đúng trật tự tiếng Trung, không dịch ngược từng chữ từ tiếng Việt.',
    actions: [
      'Nắm chắc trật tự vàng: Chủ ngữ + Thời gian + Địa điểm + Động từ + Tân ngữ.',
      'Đọc kỹ mục "Lỗi sai người Việt hay gặp" ở 25 cấu trúc trong Chương 3 (đặc biệt 是, 在, 有, 的, 比).',
      'Thực hành Xưởng ghép từ thành câu tại Phòng Luyện Tập HSK 1 (3.0).',
    ],
  },
  {
    stepNumber: '04',
    title: 'Bước 4 · Luyện Nghe 2 Tốc độ & Giải Đề Thi Thử Tính Giờ',
    duration: 'Tuần 7–8 (Ngày 43–56)',
    target: 'Đạt trên 85% điểm Đề thi thử HSK 1 (3.0) và nghe hiểu trọn vẹn câu giao tiếp dài.',
    actions: [
      'Luyện nghe hiểu bằng giọng Nam/Nữ Bắc Kinh (nghe 1.0x trước, câu khó mới chuyển 0.75x).',
      'Làm trọn bộ Đề thi thử tính giờ trong Phòng Luyện Tập và xem lại toàn bộ giải thích chi tiết.',
      'Ôn lại các từ/câu hay sai trong bảng Lịch sử học tập cá nhân trước ngày thi thật.',
    ],
  },
];

export const HSK1_TONE_RULES: readonly ToneRuleItem[] = [
  {
    id: 'tone-1',
    toneLabel: 'Thanh 1 (Âm bình)',
    contour: '55 · Ngang cao, kéo đều',
    pitchDescription: 'Cao độ giữ thẳng ở mức cao nhất (5→5), không lên xuống hay đứt hơi.',
    sampleHanzi: '妈 · 书 · 天',
    samplePinyin: 'mā · shū · tiān',
    sampleMeaning: 'Mẹ · Sách · Trời/Ngày',
    audioText: '妈，书，天',
  },
  {
    id: 'tone-2',
    toneLabel: 'Thanh 2 (Dương bình)',
    contour: '35 · Đi lên dứt khoát',
    pitchDescription: 'Từ mức trung bình (3) vút lên mức cao (5), gần giống dấu sắc tiếng Việt nhưng đẩy cao từ đầu.',
    sampleHanzi: '茶 · 来 · 学',
    samplePinyin: 'chá · lái · xué',
    sampleMeaning: 'Trà · Đến · Học',
    audioText: '茶，来，学',
  },
  {
    id: 'tone-3',
    toneLabel: 'Thanh 3 (Thượng thanh)',
    contour: '214 · Trầm xuống rồi uốn lên',
    pitchDescription: 'Hạ xuống đáy thấp (2→1) rồi ngóc lên (4). Trong câu giao tiếp thực tế thường chỉ đọc nửa thanh xuống trầm (21).',
    sampleHanzi: '好 · 我 · 水',
    samplePinyin: 'hǎo · wǒ · shuǐ',
    sampleMeaning: 'Tốt · Tôi · Nước',
    audioText: '好，我，水',
  },
  {
    id: 'tone-4',
    toneLabel: 'Thanh 4 (Khứ thanh)',
    contour: '51 · Rơi mạnh xuống thấp',
    pitchDescription: 'Bắt đầu ở mức cao nhất (5) rồi giáng mạnh, gọn xuống đáy (1), không kéo dài như dấu huyền.',
    sampleHanzi: '去 · 看 · 大',
    samplePinyin: 'qù · kàn · dà',
    sampleMeaning: 'Đi · Xem/Đọc · To lớn',
    audioText: '去，看，大',
  },
  {
    id: 'tone-5',
    toneLabel: 'Khinh thanh (Thanh nhẹ)',
    contour: 'Nhẹ · Ngắn · Không dấu',
    pitchDescription: 'Đọc lướt thật nhẹ và ngắn (thường là trợ từ 吗, 呢, 吧, 的, 了 hoặc âm tiết sau trong từ láy).',
    sampleHanzi: '妈妈 · 谢谢 · 什么',
    samplePinyin: 'māma · xièxie · shénme',
    sampleMeaning: 'Mẹ · Cảm ơn · Cái gì',
    audioText: '妈妈，谢谢，什么',
  },
];

export const HSK1_SANDHI_RULES: readonly SandhiRuleItem[] = [
  {
    id: 'sandhi-t3',
    title: 'Quy tắc 1 — Biến điệu hai thanh 3 đi liền nhau',
    badge: 'Thanh 3 + Thanh 3 → Thanh 2 + Thanh 3',
    formula: 'T3 + T3 → T2 + T3  |  T3 + T3 + T3 → Chia theo cụm nghĩa (vd: 我 + 很好 → wǒ + hén hǎo)',
    rule: 'Hai thanh 3 đứng cạnh nhau thì âm tiết đầu đọc thành thanh 2 (kéo giọng lên nhẹ), âm tiết sau giữ nguyên thanh 3. Nếu ba thanh 3 đi liền nhau, chia theo cụm nghĩa tự nhiên (ví dụ: 我很好 chia thành 我 + 很好 nên đọc là wǒ hén hǎo).',
    examples: [
      {
        hanzi: '你好',
        pinyin: 'nǐ hǎo → ní hǎo',
        writtenPinyin: 'nǐ hǎo',
        spokenPinyin: 'ní hǎo',
        writtenAudioText: '你。好',
        ruleGroupLabel: '2 thanh 3 liền nhau',
        meaning: 'Xin chào',
      },
      {
        hanzi: '很好',
        pinyin: 'hěn hǎo → hén hǎo',
        writtenPinyin: 'hěn hǎo',
        spokenPinyin: 'hén hǎo',
        writtenAudioText: '很。好',
        ruleGroupLabel: '2 thanh 3 liền nhau',
        meaning: 'Rất tốt / Rất khỏe',
      },
      {
        hanzi: '可以',
        pinyin: 'kěyǐ → kéyǐ',
        writtenPinyin: 'kěyǐ',
        spokenPinyin: 'kéyǐ',
        writtenAudioText: '可。以',
        ruleGroupLabel: '2 thanh 3 liền nhau',
        meaning: 'Có thể',
      },
      {
        hanzi: '我很好',
        pinyin: 'wǒ hěn hǎo → wǒ hén hǎo',
        writtenPinyin: 'wǒ hěn hǎo',
        spokenPinyin: 'wǒ hén hǎo',
        writtenAudioText: '我。很。好',
        ruleGroupLabel: '3 thanh 3 · chia cụm nghĩa',
        meaning: 'Tôi rất khỏe',
      },
    ],
    vietnameseTip:
      'Người Việt hay cố uốn cả hai chữ thanh 3 khiến câu bị nặng nề. Khi nghe đối chiếu, chữ đầu vút lên thanh 2 và chữ sau hạ trầm tự nhiên.',
  },
  {
    id: 'sandhi-yi',
    title: 'Quy tắc 2 — Biến điệu của 一 (yī)',
    badge: 'Độc lập: yī · Trước T4 → yí · Trước T1/T2/T3 → yì',
    formula: 'Đứng riêng / Số đếm: yī (Thanh 1)  |  一 + Thanh 4 → yí (Thanh 2)  |  一 + Thanh 1, 2, 3 → yì (Thanh 4)',
    rule: 'Chữ 一 đứng một mình hoặc làm số đếm / số thứ tự đọc thanh 1 (yī: 第一 dì-yī). Khi đứng trước âm tiết thanh 4 đọc thành thanh 2 (yí); khi đứng trước âm tiết thanh 1, 2, 3 đọc thành thanh 4 (yì).',
    examples: [
      {
        hanzi: '第一',
        pinyin: 'dì-yī → dì-yī',
        writtenPinyin: 'dì-yī',
        spokenPinyin: 'dì-yī (giữ thanh 1)',
        writtenAudioText: '一',
        ruleGroupLabel: 'Đứng riêng / Số đếm (yī)',
        meaning: 'Thứ nhất',
      },
      {
        hanzi: '一个',
        pinyin: 'yī gè → yí gè',
        writtenPinyin: 'yī gè',
        spokenPinyin: 'yí gè',
        writtenAudioText: '一。个',
        ruleGroupLabel: 'Trước Thanh 4 → yí',
        meaning: 'Một cái',
      },
      {
        hanzi: '一样',
        pinyin: 'yīyàng → yíyàng',
        writtenPinyin: 'yīyàng',
        spokenPinyin: 'yíyàng',
        writtenAudioText: '一。样',
        ruleGroupLabel: 'Trước Thanh 4 → yí',
        meaning: 'Giống nhau',
      },
      {
        hanzi: '一定',
        pinyin: 'yīdìng → yídìng',
        writtenPinyin: 'yīdìng',
        spokenPinyin: 'yídìng',
        writtenAudioText: '一。定',
        ruleGroupLabel: 'Trước Thanh 4 → yí',
        meaning: 'Nhất định',
      },
      {
        hanzi: '一天',
        pinyin: 'yī tiān → yì tiān',
        writtenPinyin: 'yī tiān',
        spokenPinyin: 'yì tiān',
        writtenAudioText: '一。天',
        ruleGroupLabel: 'Trước Thanh 1 → yì',
        meaning: 'Một ngày',
      },
      {
        hanzi: '一年',
        pinyin: 'yī nián → yì nián',
        writtenPinyin: 'yī nián',
        spokenPinyin: 'yì nián',
        writtenAudioText: '一。年',
        ruleGroupLabel: 'Trước Thanh 2 → yì',
        meaning: 'Một năm',
      },
      {
        hanzi: '一起',
        pinyin: 'yīqǐ → yìqǐ',
        writtenPinyin: 'yīqǐ',
        spokenPinyin: 'yìqǐ',
        writtenAudioText: '一。起',
        ruleGroupLabel: 'Trước Thanh 3 → yì',
        meaning: 'Cùng nhau',
      },
    ],
    vietnameseTip:
      'Sách giáo khoa thường in nguyên âm gốc là yī, bạn phải nhìn thanh điệu của chữ đứng ngay sau để đọc thành yí (trước thanh 4) hoặc yì (trước thanh 1, 2, 3).',
  },
  {
    id: 'sandhi-bu',
    title: 'Quy tắc 3 — Biến điệu của 不 (bù)',
    badge: 'Độc lập / Trước T1,2,3: bù · Trước T4 → bú',
    formula: 'Đứng riêng / 不 + Thanh 1, 2, 3 → bù (Thanh 4)  |  不 + Thanh 4 → bú (Thanh 2)',
    rule: 'Chữ 不 đứng một mình hoặc đứng trước thanh 1, 2, 3 giữ nguyên thanh 4 (bù). Khi đứng trước một âm tiết thanh 4 khác, 不 biến điệu đọc thành thanh 2 (bú) để câu nói nhẹ và chuẩn Bắc Kinh.',
    examples: [
      {
        hanzi: '不喝',
        pinyin: 'bù hē → bù hē',
        writtenPinyin: 'bù hē',
        spokenPinyin: 'bù hē (giữ thanh 4)',
        writtenAudioText: '不。喝',
        ruleGroupLabel: 'Trước Thanh 1 → giữ bù',
        meaning: 'Không uống',
      },
      {
        hanzi: '不忙',
        pinyin: 'bù máng → bù máng',
        writtenPinyin: 'bù máng',
        spokenPinyin: 'bù máng (giữ thanh 4)',
        writtenAudioText: '不。忙',
        ruleGroupLabel: 'Trước Thanh 2 → giữ bù',
        meaning: 'Không bận',
      },
      {
        hanzi: '不好',
        pinyin: 'bù hǎo → bù hǎo',
        writtenPinyin: 'bù hǎo',
        spokenPinyin: 'bù hǎo (giữ thanh 4)',
        writtenAudioText: '不。好',
        ruleGroupLabel: 'Trước Thanh 3 → giữ bù',
        meaning: 'Không tốt',
      },
      {
        hanzi: '不是',
        pinyin: 'bù shì → bú shì',
        writtenPinyin: 'bù shì',
        spokenPinyin: 'bú shì',
        writtenAudioText: '不。是',
        ruleGroupLabel: 'Trước Thanh 4 → bú',
        meaning: 'Không phải',
      },
      {
        hanzi: '不去',
        pinyin: 'bù qù → bú qù',
        writtenPinyin: 'bù qù',
        spokenPinyin: 'bú qù',
        writtenAudioText: '不。去',
        ruleGroupLabel: 'Trước Thanh 4 → bú',
        meaning: 'Không đi',
      },
      {
        hanzi: '不客气',
        pinyin: 'bù kèqi → bú kèqi',
        writtenPinyin: 'bù kèqi',
        spokenPinyin: 'bú kèqi',
        writtenAudioText: '不。客气',
        ruleGroupLabel: 'Trước Thanh 4 → bú',
        meaning: 'Đừng khách sáo',
      },
    ],
    vietnameseTip:
      'Ba cụm xuất hiện nhiều nhất trong đề nghe HSK 1 là 不是 (bú shì), 不去 (bú qù) và 不客气 (bú kèqi) — luôn đọc là bú.',
  },
];
