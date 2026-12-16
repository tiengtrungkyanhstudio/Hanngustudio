export type {
  EbookVocabItem,
  EbookVocabTopic,
  EbookVocabTopicId,
} from '@/lib/hsk1VocabTypes';

export {
  HSK1_VOCAB_300_ITEMS as HSK1_VOCAB_ITEMS,
  HSK1_VOCAB_300_TOPICS as HSK1_VOCAB_TOPICS,
} from '@/lib/hsk1Vocab300Data';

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

export interface EbookGrammarRule {
  id: string;
  index: number;
  title: string;
  formula: string;
  explanation: string;
  examples: readonly [
    {
      hanzi: string;
      pinyin: string;
      meaning: string;
    },
    {
      hanzi: string;
      pinyin: string;
      meaning: string;
    },
  ];
  vietnameseMistake: string;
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

export const HSK1_GRAMMAR_25_RULES: readonly EbookGrammarRule[] = [
  {
    id: 'g-01',
    index: 1,
    title: 'Trật tự câu Vàng tiếng Trung (STPVO)',
    formula: 'Chủ ngữ (S) + Thời gian (T) + Địa điểm (P) + Động từ (V) + Tân ngữ (O)',
    explanation:
      'Trong tiếng Trung, trạng ngữ chỉ Thời gian và Địa điểm luôn đặt TRƯỚC Động từ chính, không đẩy xuống cuối câu như tiếng Việt.',
    examples: [
      {
        hanzi: '我明天上午在公司开会。',
        pinyin: 'Wǒ míngtiān shàngwǔ zài gōngsī kāihuì.',
        meaning: 'Sáng mai tôi họp ở công ty.',
      },
      {
        hanzi: '他现在在图书馆看汉语书。',
        pinyin: 'Tā xiànzài zài túshūguǎn kàn Hànyǔ shū.',
        meaning: 'Bây giờ anh ấy đang đọc sách tiếng Hán ở thư viện.',
      },
    ],
    vietnameseMistake:
      'Hay dịch ngược từ tiếng Việt thành "我开会在公司明天上午". Hãy nhớ Thời gian + Địa điểm luôn chặn trước Động từ.',
  },
  {
    id: 'g-02',
    index: 2,
    title: 'Câu chữ 是 (shì — Là)',
    formula: 'A + 是 / 不是 + B',
    explanation:
      'Dùng 是 để nối Chủ ngữ (A) với Danh từ / Cụm danh từ (B). Phủ định thêm 不 trước 是 đọc biến điệu là bú shì.',
    examples: [
      {
        hanzi: '我是越南人，他是我的汉语老师。',
        pinyin: 'Wǒ shì Yuènánrén, tā shì wǒ de Hànyǔ lǎoshī.',
        meaning: 'Tôi là người Việt Nam, thầy ấy là giáo viên tiếng Hán của tôi.',
      },
      {
        hanzi: '那不是我的手机，那是妹妹的。',
        pinyin: 'Nà bú shì wǒ de shǒujī, nà shì mèimei de.',
        meaning: 'Kia không phải điện thoại của tôi, cái đó là của em gái.',
      },
    ],
    vietnameseMistake:
      'Tuyệt đối KHÔNG dùng 是 trước tính từ (ví dụ: không nói "今天是很好", phải nói "今天很好").',
  },
  {
    id: 'g-03',
    index: 3,
    title: 'Câu vị ngữ Tính từ với 很 (hěn)',
    formula: 'Chủ ngữ + 很 / 非常 / 太 + Tính từ (không dùng 是)',
    explanation:
      'Khi vị ngữ là tính từ (好, 忙, 热, 贵...), tiếng Trung không dùng 是 mà dùng phó từ mức độ như 很 (làm từ đệm tự nhiên, không nhất thiết mang nghĩa "rất" nặng nề).',
    examples: [
      {
        hanzi: '今天的天气很暖和，非常舒服。',
        pinyin: 'Jīntiān de tiānqì hěn nuǎnhuo, fēicháng shūfu.',
        meaning: 'Thời tiết hôm nay ấm áp, vô cùng dễ chịu.',
      },
      {
        hanzi: '这件衣服太贵了，我有点儿买不起。',
        pinyin: 'Zhè jiàn yīfu tài guì le.',
        meaning: 'Chiếc áo này đắt quá rồi.',
      },
    ],
    vietnameseMistake:
      'Dùng 是 nối tính từ ("她是很漂亮") là lỗi kinh điển của người Việt. Bỏ chữ 是 ngay lập tức.',
  },
  {
    id: 'g-04',
    index: 4,
    title: 'Động từ & Giới từ 在 (zài — Ở / Đang)',
    formula: 'Người/Vật + 在 + Nơi chốn  |  Chủ ngữ + 在 + Nơi chốn + Động từ',
    explanation:
      '在 vừa là động từ ("ở tại..."), vừa làm giới từ chỉ địa điểm diễn ra hành động ("ở đâu làm gì").',
    examples: [
      {
        hanzi: '小猫在椅子下面睡觉。',
        pinyin: 'Xiǎo māo zài yǐzi xiàmian shuìjiào.',
        meaning: 'Con mèo nhỏ đang ngủ ở dưới cái ghế.',
      },
      {
        hanzi: '我爸爸在上海一家医院工作。',
        pinyin: 'Wǒ bàba zài Shànghǎi yì jiā yīyuàn gōngzuò.',
        meaning: 'Bố tôi làm việc tại một bệnh viện ở Thượng Hải.',
      },
    ],
    vietnameseMistake:
      'Không đặt 在 + Nơi chốn ra sau động từ (không nói "我工作在上海"). Phải đặt 在上海 lên trước 工作.',
  },
  {
    id: 'g-05',
    index: 5,
    title: 'Phân biệt 有 (yǒu) và 在 (zài) chỉ tồn tại',
    formula: 'Sở hữu/Tồn tại: A + 有 + B (Có)  |  Vị trí: B + 在 + A (Ở)',
    explanation:
      'Dùng 有 khi mở đầu câu bằng Địa điểm hoặc Chủ sở hữu ("Ở nơi A có vật B"). Dùng 在 khi mở đầu câu bằng Vật/Người ("Vật B ở tại nơi A"). Phủ định của 有 luôn là 没有 (méiyǒu).',
    examples: [
      {
        hanzi: '桌子上面有一杯热茶和两本书。',
        pinyin: 'Zhuōzi shàngmian yǒu yì bēi rè chá hé liǎng běn shū.',
        meaning: 'Trên mặt bàn có một tách trà nóng và hai quyển sách.',
      },
      {
        hanzi: '房间里没有人，大家都在楼下呢。',
        pinyin: 'Fángjiān lǐ méiyǒu rén, dàjiā dōu zài lóuxià ne.',
        meaning: 'Trong phòng không có ai, mọi người đều ở dưới tầng.',
      },
    ],
    vietnameseMistake:
      'Nhiều người hay nói nhầm "不有" để phủ định 有. Ghi nhớ: phủ định của 有 bắt buộc là 没有 (méiyǒu).',
  },
  {
    id: 'g-06',
    index: 6,
    title: 'Trợ từ sở hữu & định ngữ 的 (de)',
    formula: 'Chủ sở hữu / Tính từ miêu tả + 的 + Danh từ',
    explanation:
      '的 nối phần định ngữ phía trước với danh từ trung tâm phía sau (dịch ngược lại so với tiếng Việt). Có thể lược 的 với quan hệ ruột thịt hoặc tập thể gắn bó (我妈妈, 我们学校).',
    examples: [
      {
        hanzi: '这是我哥哥去年买的电脑。',
        pinyin: 'Zhè shì wǒ gēge qùnián mǎi de diànnǎo.',
        meaning: 'Đây là chiếc máy tính anh trai tôi mua năm ngoái.',
      },
      {
        hanzi: '我妈妈做的越南菜非常好吃。',
        pinyin: 'Wǒ māma zuò de Yuènán cài fēicháng hǎochī.',
        meaning: 'Món Việt Nam mẹ tôi nấu rất ngon.',
      },
    ],
    vietnameseMistake:
      'Người Việt hay đặt danh từ trước tính từ ("衣服漂亮"). Trong tiếng Trung phải đưa tính từ lên trước Danh từ: "漂亮的衣服".',
  },
  {
    id: 'g-07',
    index: 7,
    title: 'Câu hỏi Có/Không với 吗 (ma)',
    formula: 'Câu trần thuật + 吗？',
    explanation:
      'Chỉ cần giữ nguyên trật tự câu khẳng định và đặt trợ từ nghi vấn 吗 ở cuối câu để hỏi "Có... không?".',
    examples: [
      {
        hanzi: '你明天下午有空一起去喝茶吗？',
        pinyin: 'Nǐ míngtiān xiàwǔ yǒukòng yìqǐ qù hē chá ma?',
        meaning: 'Chiều mai bạn có rảnh đi uống trà cùng không?',
      },
      {
        hanzi: '老师刚才说的话你都听明白了吗？',
        pinyin: 'Lǎoshī gāngcái shuō de huà nǐ dōu tīng míngbai le ma?',
        meaning: 'Lời thầy giáo vừa nói bạn đều nghe hiểu cả chưa?',
      },
    ],
    vietnameseMistake:
      'Đã dùng từ để hỏi (什么, 谁, 哪儿, 几...) thì KHÔNG được thêm 吗 ở cuối câu nữa.',
  },
  {
    id: 'g-08',
    index: 8,
    title: 'Câu hỏi Chính phản (V 不 V / Adj 不 Adj)',
    formula: 'Chủ ngữ + Động từ + 不 + Động từ  (hoặc 有没有)',
    explanation:
      'Cách hỏi tự nhiên của người bản xứ thay cho 吗: lặp lại động từ hoặc tính từ ở giữa kẹp 不 (riêng 有 dùng 有没有). Không đi kèm 吗 ở cuối câu.',
    examples: [
      {
        hanzi: '今天晚上你去不去参加朋友的生日？',
        pinyin: 'Jīntiān wǎnshang nǐ qù bu qù cānjiā péngyou de shēngrì?',
        meaning: 'Tối nay bạn có đi dự sinh nhật bạn không?',
      },
      {
        hanzi: '你今天有没有时间复习 HSK 一级？',
        pinyin: 'Nǐ jīntiān yǒu méiyǒu shíjiān fùxí HSK yī jí?',
        meaning: 'Hôm nay bạn có thời gian ôn tập HSK 1 không?',
      },
    ],
    vietnameseMistake:
      'Không ghép cả hai dạng hỏi cùng lúc (cấm nói "你去不去吗？"). Đã dùng 正反 (V不V) thì bỏ hẳn 吗.',
  },
  {
    id: 'g-09',
    index: 9,
    title: 'Trợ từ 呢 (ne) — Hỏi ngược & Hành động đang diễn ra',
    formula: 'Danh từ + 呢？ (Còn... thì sao?)  |  在 + Động từ + 呢',
    explanation:
      'Đặt 呢 sau danh từ/đại từ để hỏi lại ("Còn bạn thì sao?", "...đâu rồi?"). Đặt cuối câu có 在/正在 để nhấn mạnh hành động đang diễn ra.',
    examples: [
      {
        hanzi: '我喜欢喝咖啡，你呢？你喜欢喝什么？',
        pinyin: 'Wǒ xǐhuan hē kāfēi, nǐ ne? Nǐ xǐhuan hē shénme?',
        meaning: 'Tôi thích uống cà phê, còn bạn thì sao? Bạn thích uống gì?',
      },
      {
        hanzi: '外边正下着大雨呢，别出门了。',
        pinyin: 'Wàibian zhèng xiàzhe dàyǔ ne, bié chūmén le.',
        meaning: 'Ngoài trời đang mưa to đấy, đừng ra ngoài nữa.',
      },
    ],
    vietnameseMistake:
      'Không nhầm 呢 với 吗. 呢 không hỏi Có/Không mà dùng hỏi nối tiếp ngữ cảnh trước đó.',
  },
  {
    id: 'g-10',
    index: 10,
    title: 'Trợ từ ngữ khí 吧 (ba) — Đề nghị, khuyên nhủ, phỏng đoán',
    formula: 'Câu đề nghị / phỏng đoán + 吧。',
    explanation:
      '吧 đặt cuối câu để biến lời đề nghị/mệnh lệnh trở nên nhẹ nhàng, thân thiện ("nhé, đi thôi, chắc là...").',
    examples: [
      {
        hanzi: '外面有点儿冷，你多穿点儿衣服吧。',
        pinyin: 'Wàimian yǒudiǎnr lěng, nǐ duō chuān diǎnr yīfu ba.',
        meaning: 'Bên ngoài hơi lạnh, bạn mặc thêm chút áo nhé.',
      },
      {
        hanzi: '都十一点了，我们回家休息吧。',
        pinyin: 'Dōu shíyī diǎn le, wǒmen huí jiā xiūxi ba.',
        meaning: 'Đã 11 giờ rồi, chúng ta về nhà nghỉ ngơi đi thôi.',
      },
    ],
    vietnameseMistake:
      'Thường bỏ quên 吧 làm câu đề nghị nghe hơi cộc lốc giống mệnh lệnh. Thêm 吧 ở cuối giúp giao tiếp lịch sự hẳn.',
  },
  {
    id: 'g-11',
    index: 11,
    title: 'Đại từ nghi vấn 什么 / 谁 / 哪 / 哪儿',
    formula: 'Thay trực tiếp từ nghi vấn vào đúng vị trí câu trả lời',
    explanation:
      'Khác tiếng Anh (đảo từ hỏi lên đầu), tiếng Trung giữ nguyên trật tự câu bình thường, chỉ cần thay chỗ thông tin cần hỏi bằng 什么 (cái gì), 谁 (ai), 哪 (nào), 哪儿 (ở đâu).',
    examples: [
      {
        hanzi: '刚才谁给你打电话？他找你有什么事？',
        pinyin: 'Gāngcái shéi gěi nǐ dǎ diànhuà? Tā zhǎo nǐ yǒu shénme shì?',
        meaning: 'Vừa nãy ai gọi điện cho bạn thế? Anh ấy tìm bạn có việc gì vậy?',
      },
      {
        hanzi: '周末你打算去哪儿旅游？',
        pinyin: 'Zhōumò nǐ dǎsuàn qù nǎr lǚyóu?',
        meaning: 'Cuối tuần bạn dự định đi du lịch ở đâu?',
      },
    ],
    vietnameseMistake:
      'Nhớ phân biệt 哪 (nǎ — nào, thanh 3) với 那 (nà — kia, thanh 4), và thêm 儿 vào 哪儿 (nǎr) để hỏi địa điểm.',
  },
  {
    id: 'g-12',
    index: 12,
    title: 'Phân biệt 几 (jǐ) và 多少 (duōshao) khi hỏi số lượng',
    formula: '几 + Lượng từ + Danh từ (dưới 10)  |  多少 + (Lượng từ) + Danh từ',
    explanation:
      '几 dùng cho số lượng ít (thường 1–9) và BẮT BUỘC có lượng từ ở giữa. 多少 dùng cho mọi số lượng lớn/nhỏ (hỏi giá tiền, sĩ số...) và có thể lược bỏ lượng từ.',
    examples: [
      {
        hanzi: '你家有几口人？你买了几个苹果？',
        pinyin: 'Nǐ jiā yǒu jǐ kǒu rén? Nǐ mǎi le jǐ gè píngguǒ?',
        meaning: 'Nhà bạn có mấy người? Bạn mua mấy quả táo?',
      },
      {
        hanzi: '你们学校一共有多少个学生？',
        pinyin: 'Nǐmen xuéxiào yígòng yǒu duōshao gè xuésheng?',
        meaning: 'Trường của các bạn tổng cộng có bao nhiêu học sinh?',
      },
    ],
    vietnameseMistake:
      'Thiếu lượng từ sau 几 ("你买几书？") là lỗi rất phổ biến. Phải nói "你买几本书？".',
  },
  {
    id: 'g-13',
    index: 13,
    title: 'Hệ thống Lượng từ cơ bản (个, 本, 件, 张, 杯, 辆)',
    formula: 'Số từ (hoặc 这/那) + Lượng từ + Danh từ',
    explanation:
      'Tiếng Trung bắt buộc có Lượng từ giữa Số từ (hoặc 这/那) và Danh từ. Số 2 đi với lượng từ đọc là 两 (liǎng), không đọc là 二.',
    examples: [
      {
        hanzi: '我买了两本书、三件衣服和一杯咖啡。',
        pinyin: 'Wǒ mǎi le liǎng běn shū, sān jiàn yīfu hé yì bēi kāfēi.',
        meaning: 'Tôi đã mua 2 quyển sách, 3 chiếc áo và 1 ly cà phê.',
      },
      {
        hanzi: '那张桌子旁边放着两把椅子。',
        pinyin: 'Nà zhāng zhuōzi pángbiān fàngzhe liǎng bǎ yǐzi.',
        meaning: 'Bên cạnh chiếc bàn kia đặt hai cái ghế.',
      },
    ],
    vietnameseMistake:
      'Hay nói nhầm "二个人", "二本书". Khi đứng trước lượng từ phải dùng 两 (liǎng): 两个人, 两本书.',
  },
  {
    id: 'g-14',
    index: 14,
    title: 'Trợ từ 了 (le) chỉ hành động đã hoàn thành / thay đổi trạng thái',
    formula: 'Động từ + 了 + Tân ngữ  |  Cuối câu + 了 (trạng thái mới)',
    explanation:
      'Đặt 了 sau động từ diễn tả hành động đã hoàn tất (phủ định dùng 没/没有 và BỎ 了). Đặt 了 cuối câu diễn tả sự thay đổi trạng thái ("...rồi").',
    examples: [
      {
        hanzi: '我昨天去商店买了一台新手机。',
        pinyin: 'Wǒ zuótiān qù shāngdiàn mǎi le yì tái xīn shǒujī.',
        meaning: 'Hôm qua tôi đến cửa hàng mua một chiếc điện thoại mới.',
      },
      {
        hanzi: '现在天气慢慢热了，我没穿外套。',
        pinyin: 'Xiànzài tiānqì mànmàn rè le, wǒ méi chuān wàitào.',
        meaning: 'Bây giờ trời dần nóng lên rồi, tôi không mặc áo khoác.',
      },
    ],
    vietnameseMistake:
      'Khi dùng phủ định quá khứ 没/没有 tuyệt đối KHÔNG giữ lại 了 ở cuối động từ (cấm nói "我没买了").',
  },
  {
    id: 'g-15',
    index: 15,
    title: 'Cấu trúc Thời gian 已经……了 (Đã... rồi)',
    formula: 'Chủ ngữ + 已经 + Động từ / Tính từ + 了',
    explanation:
      'Nhấn mạnh sự việc đã xảy ra hoặc trạng thái đã đạt được trước thời điểm nói.',
    examples: [
      {
        hanzi: '我已经学了半年汉语，会说日常对话了。',
        pinyin: 'Wǒ yǐjīng xué le bàn nián Hànyǔ, huì shuō rìcháng duìhuà le.',
        meaning: 'Tôi đã học tiếng Trung nửa năm rồi, biết nói hội thoại hằng ngày rồi.',
      },
      {
        hanzi: '现在已经九点一刻了，快出发吧！',
        pinyin: 'Xiànzài yǐjīng jiǔ diǎn yí kè le, kuài chūfā ba!',
        meaning: 'Bây giờ đã 9 giờ 15 phút rồi, mau xuất phát thôi!',
      },
    ],
    vietnameseMistake:
      'Thường quên trợ từ 了 ở cuối câu khi đã dùng 已经. Cặp 已经……了 thường đi đôi cho câu trọn vẹn.',
  },
  {
    id: 'g-16',
    index: 16,
    title: 'Phó từ 也 (yě — cũng) & 都 (dōu — đều)',
    formula: 'Chủ ngữ + 也 + 都 + Động từ / Tính từ',
    explanation:
      '也 (cũng) và 都 (đều) luôn đặt TRƯỚC động từ hoặc tính từ. Khi dùng chung cả hai trong một câu, 也 bắt buộc đứng trước 都.',
    examples: [
      {
        hanzi: '我们班的同学也都喜欢跟李老师学习。',
        pinyin: 'Wǒmen bān de tóngxué yě dōu xǐhuan gēn Lǐ lǎoshī xuéxí.',
        meaning: 'Các bạn học lớp chúng tôi cũng đều thích học với cô Lý.',
      },
      {
        hanzi: '北京和上海都是中国很有名的城市。',
        pinyin: 'Běijīng hé Shànghǎi dōu shì Zhōngguó hěn yǒumíng de chéngshì.',
        meaning: 'Bắc Kinh và Thượng Hải đều là thành phố rất nổi tiếng của Trung Quốc.',
      },
    ],
    vietnameseMistake:
      'Hay nói sai thứ tự thành "都也" hoặc đặt 都 ở cuối câu ("我们喜欢都"). Phải đặt "也都" ngay trước động từ.',
  },
  {
    id: 'g-17',
    index: 17,
    title: 'Động từ năng nguyện 会 (huì), 能 (néng), 可以 (kěyǐ)',
    formula: 'Chủ ngữ + 会 / 能 / 可以 + Động từ',
    explanation:
      '会 chỉ kỹ năng học được ("biết làm") hoặc khả năng xảy ra ("sẽ"). 能 chỉ năng lực hoặc điều kiện cho phép. 可以 mang nghĩa xin phép lịch sự ("có thể... được không").',
    examples: [
      {
        hanzi: '我会说汉语，也会用电脑写汉字。',
        pinyin: 'Wǒ huì shuō Hànyǔ, yě huì yòng diànnǎo xiě Hànzì.',
        meaning: 'Tôi biết nói tiếng Hán, cũng biết dùng máy tính gõ chữ Hán.',
      },
      {
        hanzi: '请问，这里可以拍照吗？明天能雨停吗？',
        pinyin: 'Qǐngwèn, zhèlǐ kěyǐ pāizhào ma?',
        meaning: 'Xin hỏi, ở đây có được chụp ảnh không?',
      },
    ],
    vietnameseMistake:
      'Người Việt hay nhầm 会 và 知道. Nhớ: 知道 = biết một thông tin/sự thật; 会 = biết một kỹ năng qua rèn luyện (nói ngoại ngữ, lái xe, nấu ăn).',
  },
  {
    id: 'g-18',
    index: 18,
    title: 'Câu liên động 去 / 来 + Địa điểm + Làm gì',
    formula: 'Chủ ngữ + 去 / 来 + Nơi chốn + Động từ + Tân ngữ',
    explanation:
      'Diễn đạt đi đâu hoặc đến đâu để làm việc gì. Đặt động từ di chuyển (去 đi / 来 đến) + địa điểm trước hành động mục đích, KHÔNG cần từ nối ở giữa.',
    examples: [
      {
        hanzi: '明天上午我去医院看病，下午回学校上课。',
        pinyin: 'Míngtiān shàngwǔ wǒ qù yīyuàn kànbìng, xiàwǔ huí xuéxiào shàngkè.',
        meaning: 'Sáng mai tôi đi bệnh viện khám bệnh, chiều về trường lên lớp.',
      },
      {
        hanzi: '很多外国留学生来北京学习中国文化。',
        pinyin: 'Hěn duō wàiguó liúxuéshēng lái Běijīng xuéxí Zhōngguó wénhuà.',
        meaning: 'Rất nhiều du học sinh nước ngoài đến Bắc Kinh học văn hóa Trung Quốc.',
      },
    ],
    vietnameseMistake:
      'Đừng thêm chữ " để" hoặc dùng sai thứ tự "我去买菜在超市". Phải là "我去超市买菜".',
  },
  {
    id: 'g-19',
    index: 19,
    title: 'Giới từ 给 (gěi — cho) & 跟 (gēn — cùng với)',
    formula: 'Chủ ngữ + 给 / 跟 + Đối tượng + Động từ',
    explanation:
      'Cụm giới từ "给/跟 + Người" luôn đặt TRƯỚC động từ để diễn đạt "làm gì cho ai" hoặc "làm gì cùng ai".',
    examples: [
      {
        hanzi: '下班以后，我给你打电话好吗？',
        pinyin: 'Xiàbān yǐhòu, wǒ gěi nǐ dǎ diànhuà hǎo ma?',
        meaning: 'Sau khi tan làm, tôi gọi điện thoại cho bạn nhé?',
      },
      {
        hanzi: '我经常跟中国朋友一起练习口语。',
        pinyin: 'Wǒ jīngcháng gēn Zhōngguó péngyou yìqǐ liànxí kǒuyǔ.',
        meaning: 'Tôi thường xuyên cùng bạn Trung Quốc luyện nói khẩu ngữ.',
      },
    ],
    vietnameseMistake:
      'Rất nhiều học viên dịch y hệt tiếng Việt thành "我打电话给你" hoặc "我喝茶跟朋友". Trong câu tiêu chuẩn, 给/跟 + Ai đặt trước Động từ!',
  },
  {
    id: 'g-20',
    index: 20,
    title: 'Câu nhấn mạnh 是……的 (shì... de)',
    formula: 'Chủ ngữ + 是 + [Thời gian / Địa điểm / Phương thức] + Động từ + 的',
    explanation:
      'Khi hành động đã xảy ra trong quá khứ và người nói muốn nhấn mạnh vào THỜI GIAN, ĐỊA ĐIỂM hoặc PHƯƠNG THỨC thực hiện, dùng khung 是……的.',
    examples: [
      {
        hanzi: '我是去年九月坐飞机来北京的。',
        pinyin: 'Wǒ shì qùnián jiǔ yuè zuò fēijī lái Běijīng de.',
        meaning: 'Tôi đến Bắc Kinh bằng máy bay vào tháng 9 năm ngoái (nhấn mạnh thời gian & phương tiện).',
      },
      {
        hanzi: '这本教材是在网上书店买的。',
        pinyin: 'Zhè běn jiàocái shì zài wǎngshàng shūdiàn mǎi de.',
        meaning: 'Cuốn giáo trình này được mua tại hiệu sách trực tuyến.',
      },
    ],
    vietnameseMistake:
      'Thường quên chữ 的 ở cuối câu khi đã đặt 是 phía trước. Hai chữ 是 và 的 đi thành cặp.',
  },
  {
    id: 'g-21',
    index: 21,
    title: 'Câu so sánh hơn với 比 (bǐ)',
    formula: 'A + 比 + B + Tính từ (+ 一点儿 / 得多 / 多了)',
    explanation:
      'Dùng 比 để so sánh A hơn B ở một tính chất nào đó. Muốn thêm mức độ, đặt 一点儿 (một chút) hoặc 得多/多了 (nhiều) ở SAU tính từ.',
    examples: [
      {
        hanzi: '今天的天气比昨天暖和一点儿。',
        pinyin: 'Jīntiān de tiānqì bǐ zuótiān nuǎnhuo yìdiǎnr.',
        meaning: 'Thời tiết hôm nay ấm hơn hôm qua một chút.',
      },
      {
        hanzi: '坐地铁比骑自行车快得多。',
        pinyin: 'Zuò dìtiě bǐ qí zìxíngchē kuài de duō.',
        meaning: 'Đi tàu điện ngầm nhanh hơn đi xe đạp nhiều.',
      },
    ],
    vietnameseMistake:
      'Tuyệt đối KHÔNG dùng 很 hay 非常 trước tính từ trong câu có 比 (cấm nói "他比我很高").',
  },
  {
    id: 'g-22',
    index: 22,
    title: 'Động tác đang diễn ra với 正在 / 在……呢',
    formula: 'Chủ ngữ + 正在 / 在 + Động từ + (Tân ngữ) + 呢',
    explanation:
      'Đặt 正在 hoặc 在 trước động từ (có thể thêm 呢 ở cuối câu) để diễn tả hành động đang diễn ra ngay tại thời điểm nói.',
    examples: [
      {
        hanzi: '妈妈正在厨房里做晚饭呢。',
        pinyin: 'Māma zhèngzài chúfáng lǐ zuò wǎnfàn ne.',
        meaning: 'Mẹ đang nấu bữa tối trong bếp đấy.',
      },
      {
        hanzi: '别大声说话，弟弟在复习明天考试的生词。',
        pinyin: 'Bié dàshēng shuōhuà, dìdi zài fùxí míngtiān kǎoshì de shēngcí.',
        meaning: 'Đừng nói to, em trai đang ôn từ mới cho bài thi ngày mai.',
      },
    ],
    vietnameseMistake:
      'Không dùng kết hợp đang diễn ra 正在 với trợ từ quá khứ 了 cùng một lúc.',
  },
  {
    id: 'g-23',
    index: 23,
    title: 'Bổ ngữ Trình độ với 得 (de)',
    formula: 'Chủ ngữ + Động từ + 得 + 很 / 非常 + Tính từ',
    explanation:
      'Đặt 得 ngay sau động từ để đánh giá mức độ/kết quả của hành động ("nói rất lưu loát", "viết rất đẹp"). Nếu động từ có tân ngữ, phải lặp lại động từ trước 得.',
    examples: [
      {
        hanzi: '他说汉语说得非常流利、自然。',
        pinyin: 'Tā shuō Hànyǔ shuō de fēicháng liúlì, zìrán.',
        meaning: 'Anh ấy nói tiếng Hán rất lưu loát, tự nhiên.',
      },
      {
        hanzi: '妹妹写汉字写得比我好看多了。',
        pinyin: 'Mèimei xiě Hànzì xiě de bǐ wǒ hǎokàn duō le.',
        meaning: 'Em gái viết chữ Hán đẹp hơn tôi nhiều.',
      },
    ],
    vietnameseMistake:
      'Quên lặp lại động từ khi có tân ngữ (cấm nói "他说汉语得很好", phải lặp 说 thành "他说汉语说得很好").',
  },
  {
    id: 'g-24',
    index: 24,
    title: 'Cặp liên từ Nguyên nhân – Kết quả & Nhượng bộ',
    formula: '因为……，所以…… (Vì... nên...)  |  虽然……，但是…… (Tuy... nhưng...)',
    explanation:
      'Trong tiếng Trung hiện đại, cả cặp Vì–Nên và Tuy–Nhưng thường đi đầy đủ cả 2 vế câu. Có thể lược bớt 因为 hoặc 虽然 nhưng vẫn giữ 所以 / 但是 ở vế sau.',
    examples: [
      {
        hanzi: '因为外边下大雨，所以我们坐出租车去车站。',
        pinyin: 'Yīnwèi wàibian xià dàyǔ, suǒyǐ wǒmen zuò chūzūchē qù chēzhàn.',
        meaning: 'Vì ngoài trời mưa to nên chúng tôi bắt taxi ra nhà ga.',
      },
      {
        hanzi: '汉语声调虽然有点儿难，但是学起来很有意思。',
        pinyin: 'Hànyǔ shēngdiào suīrán yǒudiǎnr nán, dànshì xué qǐlái hěn yǒuyìsi.',
        meaning: 'Thanh điệu tiếng Hán tuy hơi khó nhưng học lên rất thú vị.',
      },
    ],
    vietnameseMistake:
      'Không dịch chữ "nhưng mà" sau 虽然 thành chữ khác lạ; luôn ghép cặp chuẩn 虽然……，但是…….',
  },
  {
    id: 'g-25',
    index: 25,
    title: 'Cấu trúc Song song 又……又…… & Hành động nhanh 一下',
    formula: '又 + Adj1 + 又 + Adj2 (Vừa... vừa...)  |  Động từ + 一下 (Một chút)',
    explanation:
      '又……又…… nối hai tính từ cùng chiều tích cực hoặc tiêu cực. Động từ + 一下 (hoặc lặp động từ V+V) giúp câu yêu cầu/hành động nhẹ nhàng, lịch sự hơn.',
    examples: [
      {
        hanzi: '这家餐厅的菜又便宜又好吃，大家都很喜欢。',
        pinyin: 'Zhè jiā cāntīng de cài yòu piányi yòu hǎochī, dàjiā dōu hěn xǐhuan.',
        meaning: 'Món ăn của nhà hàng này vừa rẻ vừa ngon, mọi người đều rất thích.',
      },
      {
        hanzi: '请大家休息一下，十分钟后我们继续练习。',
        pinyin: 'Qǐng dàjiā xiūxi yíxià, shí fēnzhōng hòu wǒmen jìxù liànxí.',
        meaning: 'Mời mọi người nghỉ ngơi một lát, 10 phút sau chúng ta tiếp tục luyện tập.',
      },
    ],
    vietnameseMistake:
      'Không dùng 又……又…… cho hai tính từ đối nghĩa (như vừa đắt vừa rẻ). Các tính từ phải đồng nhất sắc thái.',
  },
];
