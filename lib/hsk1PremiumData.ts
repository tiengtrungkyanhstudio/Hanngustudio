import { HSK1_VOCAB_300_ITEMS } from '@/lib/hsk1Vocab300Data';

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
    title: 'Nhóm Từ vựng Thực chiến Mới trong Đề thi HSK 1 (3.0)',
    intro:
      'Dưới đây là 8 từ vựng tiêu biểu xuất hiện xuyên suốt trong phần Nghe hiểu và Đọc hiểu HSK 1 (3.0). Bấm vào nút loa ở mỗi dòng để nghe giọng Bắc Kinh đối chiếu.',
    vocabRows: [
      {
        hanzi: '刚才',
        pinyin: 'gāng cái',
        hanViet: 'Cương tài',
        meaning: 'Vừa nãy, lúc nãy',
        example: '刚才谁给你打电话了？',
        exampleMeaning: 'Lúc nãy ai gọi điện cho bạn thế?',
      },
      {
        hanzi: '觉得',
        pinyin: 'jué de',
        hanViet: 'Giác đắc',
        meaning: 'Cảm thấy, cho rằng',
        example: '我觉得汉语很有意思。',
        exampleMeaning: 'Tôi cảm thấy tiếng Trung rất thú vị.',
      },
      {
        hanzi: '准备',
        pinyin: 'zhǔn bèi',
        hanViet: 'Chuẩn bị',
        meaning: 'Chuẩn bị, dự định',
        example: '我已经准备好行李了。',
        exampleMeaning: 'Tôi đã chuẩn bị xong hành lý rồi.',
      },
      {
        hanzi: '帮助',
        pinyin: 'bāng zhù',
        hanViet: 'Bang trợ',
        meaning: 'Giúp đỡ',
        example: '谢谢你经常帮助我学习。',
        exampleMeaning: 'Cảm ơn bạn thường xuyên giúp tôi học tập.',
      },
      {
        hanzi: '手机',
        pinyin: 'shǒu jī',
        hanViet: 'Thủ cơ',
        meaning: 'Điện thoại di động',
        example: '我的手机放在桌子上。',
        exampleMeaning: 'Điện thoại của tôi đặt ở trên bàn.',
      },
      {
        hanzi: '已经',
        pinyin: 'yǐ jīng',
        hanViet: 'Dĩ kinh',
        meaning: 'Đã, rồi',
        example: '现在已经晚上十点了。',
        exampleMeaning: 'Bây giờ đã là 10 giờ tối rồi.',
      },
      {
        hanzi: '明白',
        pinyin: 'míng bai',
        hanViet: 'Minh bạch',
        meaning: 'Hiểu rõ, biết rõ',
        example: '老师说的话我都明白了。',
        exampleMeaning: 'Những lời thầy giáo nói tôi đều hiểu cả rồi.',
      },
      {
        hanzi: '休息',
        pinyin: 'xiū xi',
        hanViet: 'Hưu tức',
        meaning: 'Nghỉ ngơi',
        example: '你工作太累了，早点休息吧。',
        exampleMeaning: 'Bạn làm việc mệt quá rồi, nghỉ ngơi sớm đi nhé.',
      },
    ],
  },
  {
    pageNumber: 3,
    chapterLabel: 'Trang 3 / 3 · Ngữ pháp Vàng & Công thức Ghép câu HSK 1 (3.0)',
    title: 'Trật tự Câu Chuẩn & 3 Cấu trúc Hay Thi Nhất',
    intro:
      'Người Việt hay đặt trạng ngữ chỉ thời gian hoặc nơi chốn ra cuối câu giống tiếng Việt. Trong tiếng Trung chuẩn Bắc Kinh, Thời gian và Địa điểm luôn đứng TRƯỚC Động từ.',
    grammarBlocks: [
      {
        grammarKey: 'g-01',
        pattern: 'Chủ ngữ + Thời gian + Địa điểm + Động từ + Tân ngữ',
        title: '1. Công thức Trật tự câu Vàng (STPVO)',
        rule: 'Tuyệt đối không nói "我去医院明天" hay "我吃饭在食堂". Hãy đưa Thời gian (明天) và Địa điểm (在食堂) lên trước Động từ.',
        exampleHanzi: '我明天早上在公司开会。',
        examplePinyin: 'Wǒ míngtiān zǎoshang zài gōngsī kāihuì.',
        exampleMeaning: 'Sáng mai tôi họp ở công ty.',
      },
      {
        grammarKey: 'g-21',
        pattern: 'A + 比 + B + 很(X) → A + 比 + B + Tính từ + 一点儿 / 得多',
        title: '2. Câu so sánh hơn với 比 (Không dùng 很)',
        rule: 'Trong câu so sánh có 比, không đặt phó từ 很 trước tính từ. Muốn nhấn mạnh mức độ, đặt 一点儿 (một chút) hoặc 得多 (nhiều) ra SAU tính từ.',
        exampleHanzi: '今天的天气比昨天暖和一点儿。',
        examplePinyin: 'Jīntiān de tiānqì bǐ zuótiān nuǎnhuo yìdiǎnr.',
        exampleMeaning: 'Thời tiết hôm nay ấm hơn hôm qua một chút.',
      },
      {
        grammarKey: 'g-24',
        pattern: '因为……，所以…… / 虽然……，但是……',
        title: '3. Cặp liên từ Nguyên nhân – Kết quả & Nhượng bộ',
        rule: 'HSK 1 (3.0) bắt đầu kiểm tra câu ghép cơ bản. Có thể lược bỏ 因为 hoặc 虽然, nhưng vế sau vẫn giữ 所以 / 但是 để câu mạch lạc.',
        exampleHanzi: '因为下雨，所以我们坐出租车去。',
        examplePinyin: 'Yīnwèi xiàyǔ, suǒyǐ wǒmen zuò chūzūchē qù.',
        exampleMeaning: 'Vì trời mưa nên chúng tôi bắt taxi đi.',
      },
    ],
  },
];

export const HSK1_PREVIEW_QUESTIONS: readonly Hsk1DrillQuestion[] = [
  {
    id: 'prev-q1-listening',
    kind: 'listening',
    sectionTag: 'Nghe hiểu · HSK 1 (3.0)',
    prompt: 'Nghe đoạn thoại ngắn và chọn đáp án đúng với nội dung vừa nghe:',
    audioText: '请问，这件衣服多少钱？我觉得有点儿贵，可以便宜一点儿吗？',
    audioPinyin: 'Qǐngwèn, zhè jiàn yīfu duōshao qián? Wǒ juéde yǒudiǎnr guì, kěyǐ piányi yìdiǎnr ma?',
    options: [
      'Người nói muốn hỏi giá và mặc cả chiếc áo rẻ hơn một chút',
      'Người nói muốn đổi sang chiếc áo màu đen cỡ lớn hơn',
      'Người nói khen chiếc áo rất rẻ và mua ngay hai chiếc',
      'Người nói đang hỏi đường đến cửa hàng quần áo gần nhất',
    ],
    correctAnswer: 'Người nói muốn hỏi giá và mặc cả chiếc áo rẻ hơn một chút',
    correctPinyin: '衣服 (yīfu): quần áo · 有点儿贵: hơi đắt · 便宜一点儿: rẻ hơn chút',
    explanation:
      'Câu nghe được là: "请问，这件衣服多少钱？我觉得有点儿贵，可以便宜一点儿吗？" (Xin hỏi bộ đồ này bao nhiêu tiền? Tôi thấy hơi đắt, có thể giảm giá một chút không?).',
  },
  {
    id: 'prev-q2-vocab',
    kind: 'choice',
    sectionTag: 'Từ vựng · Chuẩn HSK 3.0',
    prompt: 'Chọn từ thích hợp nhất điền vào chỗ trống: “我（　　）做好明天的学习计划了。”',
    hanziHint: 'Wǒ ( ___ ) zuòhǎo míngtiān de xuéxí jìhuà le.',
    options: ['已经 (yǐjīng)', '刚才 (gāngcái)', '非常 (fēicháng)', '多少 (duōshao)'],
    correctAnswer: '已经 (yǐjīng)',
    correctPinyin: '我已经做好明天的学习计划了。',
    explanation:
      '"已经……了" (đã... rồi) dùng để biểu thị hành động "làm xong kế hoạch học tập ngày mai" đã hoàn thành tính đến hiện tại.',
  },
  {
    id: 'prev-q3-grammar',
    kind: 'choice',
    sectionTag: 'Ngữ pháp · Trật tự câu',
    prompt: 'Chọn câu có trật tự ngữ pháp tiếng Trung CHUẨN xác nhất:',
    options: [
      '明天上午我在图书馆看书。',
      '我在图书馆看书明天上午。',
      '明天上午我看书在图书馆。',
      '在图书馆明天上午我看书。',
    ],
    correctAnswer: '明天上午我在图书馆看书。',
    correctPinyin: 'Míngtiān shàngwǔ wǒ zài túshūguǎn kànshū.',
    explanation:
      'Theo công thức vàng tiếng Trung: Thời gian (明天上午) + Chủ ngữ (我) + Địa điểm (在图书馆) + Động từ (看书). Thời gian và địa điểm không đặt ở cuối câu.',
  },
  {
    id: 'prev-q4-compare',
    kind: 'choice',
    sectionTag: 'So sánh · Công thức với 比',
    prompt: 'Chọn câu diễn đạt đúng chuẩn HSK 1 (3.0): “Thời tiết hôm nay ấm hơn hôm qua một chút.”',
    options: [
      '今天的天气比昨天暖和一点儿。',
      '今天的天气比昨天很暖和。',
      '今天的天气很比昨天暖和。',
      '今天的天气昨天比暖和一点儿。',
    ],
    correctAnswer: '今天的天气比昨天暖和一点儿。',
    correctPinyin: 'Jīntiān de tiānqì bǐ zuótiān nuǎnhuo yìdiǎnr.',
    explanation:
      'Trong câu so sánh hơn với 比, không dùng phó từ 很 trước tính từ; muốn chỉ mức độ ít đặt 一点儿 (một chút) ra sau tính từ.',
  },
  {
    id: 'prev-q5-audio-reply',
    kind: 'listening',
    sectionTag: 'Phản xạ giao tiếp · HSK 1 (3.0)',
    prompt: 'Nghe câu hỏi và chọn lời đáp lại tự nhiên, đúng ngữ cảnh nhất:',
    audioText: '刚才谁给你打电话了？',
    audioPinyin: 'Gāngcái shéi gěi nǐ dǎ diànhuà le?',
    options: [
      '是我妈妈，她问我几点回家吃饭。',
      '我昨天晚上十一点半才睡觉。',
      '我的手机放在桌子上。',
      '请帮我准备一杯热茶，谢谢。',
    ],
    correctAnswer: '是我妈妈，她问我几点回家吃饭。',
    correctPinyin: '刚才 (gāngcái): vừa nãy · 打电话: gọi điện thoại',
    explanation:
      'Câu hỏi hỏi "Vừa nãy ai gọi điện thoại cho bạn thế?" (刚才谁给你打电话了？). Đáp án phù hợp nhất là "Là mẹ tôi, mẹ hỏi mấy giờ tôi về nhà ăn cơm."',
  },
];

export const HSK1_TOPICS: readonly Hsk1TopicModule[] = [
  {
    id: 'vocab-pinyin',
    shortTitle: 'Chuyên đề 1 · Từ vựng & Pinyin',
    title: 'Chuyên đề 1: Phản xạ Từ vựng & Thanh điệu Pinyin (300 từ HSK 1 3.0)',
    description:
      'Luyện nhận diện nhanh thanh điệu, phân biệt âm bật hơi / uốn lưỡi và ghi nhớ cụm từ cốt lõi trong 300 từ vựng HSK 1 (3.0).',
    sets: [
      {
        id: 'vp-set-1',
        title: 'Bài 1: Phản xạ Thanh điệu, Biến điệu & Pinyin chuẩn Bắc Kinh',
        subtitle: '6 câu thực chiến · Thanh 3 biến điệu, 不/一 biến điệu & cặp âm dễ nhầm',
        estimatedMinutes: 5,
        questions: [
          {
            id: 'vp1-1',
            kind: 'choice',
            sectionTag: 'Biến điệu Thanh điệu',
            prompt: 'Cách đọc Pinyin tự nhiên nhất của cụm từ “你好” và “可以” trong giao tiếp Bắc Kinh là gì?',
            hanziHint: '你好 / 可以',
            audioText: '你好，可以吗？',
            options: [
              'ní hǎo / ké yǐ (thanh 3 thứ nhất đổi thành thanh 2)',
              'nǐ hào / kě yì (thanh 3 thứ hai đổi thành thanh 4)',
              'nī hǎo / kē yǐ (thanh 3 thứ nhất đổi thành thanh 1)',
              'nì hǎo / kè yǐ (giữ nguyên hoặc hạ thấp thanh 4)',
            ],
            correctAnswer: 'ní hǎo / ké yǐ (thanh 3 thứ nhất đổi thành thanh 2)',
            correctPinyin: 'ní hǎo / ké yǐ',
            explanation:
              'Theo quy tắc biến điệu Thanh 3: khi hai âm tiết thanh 3 đi liền nhau, âm tiết đầu tiên đọc thành thanh 2 (ní, ké), âm tiết sau giữ nguyên thanh 3.',
          },
          {
            id: 'vp1-2',
            kind: 'choice',
            sectionTag: 'Biến điệu của 不',
            prompt: 'Chữ “不” trong cụm nào dưới đây PHẢI đọc thành thanh 2 (bú)?',
            audioText: '不是我的错，我也不去。',
            options: [
              '不是 (bú shì) và 不去 (bú qù)',
              '不好 (bù hǎo) và 不忙 (bù máng)',
              '不吃 (bù chī) và 不喝 (bù hē)',
              '不知道 (bù zhīdào) và 不明白 (bù míngbai)',
            ],
            correctAnswer: '不是 (bú shì) và 不去 (bú qù)',
            correctPinyin: 'bú shì · bú qù',
            explanation:
              'Chữ 不 (thanh 4 gốc bù) khi đứng trước một âm tiết thanh 4 khác như 是 (shì), 去 (qù), 对 (duì), 客气 (kèqi) sẽ biến điệu thành thanh 2 (bú).',
          },
          {
            id: 'vp1-3',
            kind: 'choice',
            sectionTag: 'Phân biệt âm tiết',
            prompt: 'Chọn phiên âm Pinyin ĐÚNG của chữ Hán “准备” (chuẩn bị):',
            audioText: '准备',
            options: ['zhǔn bèi', 'zǔn bèi', 'chǔn pèi', 'zhūn běi'],
            correctAnswer: 'zhǔn bèi',
            correctPinyin: 'zhǔn bèi',
            explanation:
              '准 (zhǔn) dùng âm uốn lưỡi zh thanh 3; 备 (bèi) là âm không bật hơi b thanh 4. Học viên Việt hay nhầm thành chǔn hoặc zǔn.',
          },
          {
            id: 'vp1-4',
            kind: 'choice',
            sectionTag: 'Âm mặt lưỡi j/q/x + ü',
            prompt: 'Chữ “觉得” (cảm thấy) đọc đúng Pinyin và thanh điệu là:',
            audioText: '我觉得很好。',
            options: ['jué de', 'jüé dé', 'jié de', 'qué de'],
            correctAnswer: 'jué de',
            correctPinyin: 'jué de',
            explanation:
              'Nhóm j, q, x khi ghép với ü luôn bỏ hai dấu chấm trên đầu (viết là u nhưng phát âm tròn môi như ü). 得 là khinh thanh đọc nhẹ: de.',
          },
          {
            id: 'vp1-5',
            kind: 'choice',
            sectionTag: 'Từ vựng HSK 1 (3.0)',
            prompt: 'Nghĩa tiếng Việt chính xác của cụm “刚才” (gāng cái) là gì?',
            audioText: '他刚才出去了。',
            options: [
              'Vừa nãy, lúc nãy',
              'Ngày mai, hôm sau',
              'Thường xuyên, hay',
              'Đang bận, vội vàng',
            ],
            correctAnswer: 'Vừa nãy, lúc nãy',
            correctPinyin: 'gāng cái',
            explanation:
              '刚才 (gāng cái) là danh từ chỉ thời gian: "vừa nãy / lúc nãy", ví dụ: 他刚才出去了 (Anh ấy vừa nãy ra ngoài rồi).',
          },
          {
            id: 'vp1-6',
            kind: 'choice',
            sectionTag: 'Cặp âm dễ nhầm',
            prompt: 'Phân biệt nhanh cặp từ “问题 (wèntí)” và “休息 (xiūxi)”:',
            audioText: '有问题吗？先休息吧。',
            options: [
              '问题: câu hỏi / vấn đề · 休息: nghỉ ngơi',
              '问题: tin nhắn / thư từ · 休息: học bài',
              '问题: thời tiết / nhiệt độ · 休息: đi ngủ',
              '问题: bài tập / đề thi · 休息: tập thể dục',
            ],
            correctAnswer: '问题: câu hỏi / vấn đề · 休息: nghỉ ngơi',
            correctPinyin: 'wèntí · xiūxi',
            explanation:
              '问题 (vấn đề / câu hỏi) rất hay gặp trong câu "你有什么问题吗？" (Bạn có câu hỏi gì không?); 休息 (hưu tức) nghĩa là nghỉ ngơi.',
          },
        ],
      },
      {
        id: 'vp-set-2',
        title: 'Bài 2: Động từ, Thời gian & Lượng từ HSK 1 (3.0)',
        subtitle: '6 câu thực chiến · Lượng từ chuẩn & từ vựng công việc – đời sống',
        estimatedMinutes: 5,
        questions: [
          {
            id: 'vp2-1',
            kind: 'choice',
            sectionTag: 'Lượng từ chuẩn',
            prompt: 'Chọn lượng từ ĐÚNG cho danh từ “衣服” (quần áo) và “书” (sách):',
            options: [
              '一件衣服 · 一本书',
              '一张衣服 · 一条书',
              '一杯衣服 · 一个书',
              '一辆衣服 · 一口书',
            ],
            correctAnswer: '一件衣服 · 一本书',
            correctPinyin: 'yí jiàn yīfu · yì běn shū',
            explanation:
              '件 (jiàn) là lượng từ cho quần áo, sự việc; 本 (běn) là lượng từ cho sách vở, tạp chí. Lưu ý biến điệu của 一: yí jiàn (trước thanh 4), yì běn (trước thanh 3).',
          },
          {
            id: 'vp2-2',
            kind: 'choice',
            sectionTag: 'Từ vựng HSK 3.0',
            prompt: 'Điền từ đúng vào câu: “我每天晚上都用电脑（　　）查资料。” (tra tài liệu)',
            options: ['上网 (shàngwǎng)', '起床 (qǐchuáng)', '下雨 (xiàyǔ)', '开车 (kāichē)'],
            correctAnswer: '上网 (shàngwǎng)',
            correctPinyin: 'shàngwǎng: lên mạng, truy cập Internet',
            explanation:
              '上网 (thượng võng) nghĩa là lên mạng Internet. Câu đầy đủ: Tôi mỗi tối đều dùng máy tính lên mạng tra tài liệu.',
          },
          {
            id: 'vp2-3',
            kind: 'choice',
            sectionTag: 'Giao tiếp hằng ngày',
            prompt: 'Cụm từ “打电话” (dǎ diànhuà) kết hợp với giới từ nào để nói “gọi điện cho ai đó”?',
            options: [
              '给 + Ai đó + 打电话',
              '在 + Ai đó + 打电话',
              '比 + Ai đó + 打电话',
              '从 + Ai đó + 打电话',
            ],
            correctAnswer: '给 + Ai đó + 打电话',
            correctPinyin: 'gěi tā dǎ diànhuà (gọi điện cho anh ấy)',
            explanation:
              'Trong tiếng Trung, cấu trúc chuẩn là "给 + Người nhận + 打电话", ví dụ: 我晚上给你打电话 (Tối tôi gọi điện cho bạn).',
          },
          {
            id: 'vp2-4',
            kind: 'choice',
            sectionTag: 'Từ vựng đối nghĩa',
            prompt: 'Chọn cặp từ TRÁI NGHĨA chính xác trong bộ từ vựng HSK 1 (3.0):',
            options: [
              '以前 (trước đây) ↔ 以后 (sau này)',
              '非常 (vô cùng) ↔ 特别 (đặc biệt)',
              '明白 (hiểu) ↔ 知道 (biết)',
              '快乐 (vui vẻ) ↔ 高兴 (vui mừng)',
            ],
            correctAnswer: '以前 (trước đây) ↔ 以后 (sau này)',
            correctPinyin: 'yǐqián ↔ yǐhòu',
            explanation:
              '以前 (dĩ tiền - trước đây/trước khi) đối lập với 以后 (dĩ hậu - sau này/sau khi). Ba cặp còn lại đều là các từ gần nghĩa.',
          },
          {
            id: 'vp2-5',
            kind: 'choice',
            sectionTag: 'Từ vựng Sức khỏe & Đời sống',
            prompt: '“多做运动，身体才会健康。” Câu này khuyên bạn điều gì?',
            audioText: '多做运动，身体才会健康。',
            options: [
              'Tập thể dục nhiều thì sức khỏe mới tốt',
              'Ăn nhiều hoa quả mới học bài nhanh',
              'Ngủ sớm hơn một chút để đỡ mệt',
              'Uống nhiều nước ấm vào buổi sáng',
            ],
            correctAnswer: 'Tập thể dục nhiều thì sức khỏe mới tốt',
            correctPinyin: '运动 (yùndòng): vận động/thể dục · 身体 (shēntǐ): cơ thể/sức khỏe',
            explanation:
              '做运动 là vận động/tập thể dục; 身体 là cơ thể/sức khỏe; 健康 là khỏe mạnh.',
          },
          {
            id: 'vp2-6',
            kind: 'choice',
            sectionTag: 'Ngữ nghĩa Thực chiến',
            prompt: 'Trong câu “大家一起努力吧！”, từ “大家” và “一起” có nghĩa là gì?',
            audioText: '大家一起努力吧！',
            options: [
              'Mọi người · cùng nhau',
              'Gia đình · một mình',
              'Bạn bè · ngày mai',
              'Thầy cô · lập tức',
            ],
            correctAnswer: 'Mọi người · cùng nhau',
            correctPinyin: 'dàjiā yìqǐ nǔlì ba!',
            explanation:
              '大家 (đại gia) là mọi người; 一起 (nhất khởi) là cùng nhau. Cả câu: "Mọi người cùng nhau cố gắng nhé!".',
          },
        ],
      },
    ],
  },
  {
    id: 'listening',
    shortTitle: 'Chuyên đề 2 · Nghe hiểu Bắc Kinh',
    title: 'Chuyên đề 2: Nghe hiểu Giao tiếp Thực tế (Giọng Bắc Kinh Nam/Nữ 0.75x & 1x)',
    description:
      'Bấm nghe trực tiếp từng câu thoại với giọng đọc chuẩn Bắc Kinh Nam/Nữ ở hai tốc độ 0.75x (chậm rõ từng chữ) và 1.0x (tự nhiên), sau đó chọn đáp án chính xác.',
    sets: [
      {
        id: 'ls-set-1',
        title: 'Bài 1: Nghe hiểu Hỏi đường, Mua sắm & Gọi món',
        subtitle: '5 tình huống giao tiếp thực tế · Kèm giọng Nam/Nữ Bắc Kinh 0.75x & 1x',
        estimatedMinutes: 6,
        questions: [
          {
            id: 'ls1-1',
            kind: 'listening',
            sectionTag: 'Nghe hiểu · Mua sắm',
            prompt: 'Nghe đoạn thoại và cho biết tổng số tiền người mua phải trả là bao nhiêu?',
            audioText: '您好，苹果六块钱一斤，我买两斤，再买一瓶水，水三块钱。',
            audioPinyin: 'Nínhǎo, píngguǒ liù kuài qián yì jīn, wǒ mǎi liǎng jīn, zài mǎi yì píng shuǐ, shuǐ sān kuài qián.',
            options: ['15 tệ (15块钱)', '12 tệ (12块钱)', '9 tệ (9块钱)', '18 tệ (18块钱)'],
            correctAnswer: '15 tệ (15块钱)',
            correctPinyin: '6 × 2 + 3 = 15 块钱',
            explanation:
              'Táo 6 tệ/cân, mua 2 cân = 12 tệ; thêm 1 chai nước 3 tệ nữa. Tổng cộng 12 + 3 = 15 tệ (十五块钱).',
          },
          {
            id: 'ls1-2',
            kind: 'listening',
            sectionTag: 'Nghe hiểu · Di chuyển',
            prompt: 'Nghe và cho biết hai người sẽ đi đến ga tàu bằng phương tiện gì?',
            audioText: '外边正在下大雨，我们别骑自行车了，坐地铁去火车站吧，又快又方便。',
            audioPinyin: 'Wàibian zhèngzài xià dàyǔ, wǒmen bié qí zìxíngchē le, zuò dìtiě qù huǒchēzhàn ba, yòu kuài yòu fāngbiàn.',
            options: ['Đi tàu điện ngầm (坐地铁)', 'Đạp xe đạp (骑自行车)', 'Đi taxi (坐出租车)', 'Đi bộ (走路)'],
            correctAnswer: 'Đi tàu điện ngầm (坐地铁)',
            correctPinyin: '地铁 (dìtiě): tàu điện ngầm · 火车站 (huǒchēzhàn): ga tàu',
            explanation:
              'Người nói đề nghị: "别骑自行车了，坐地铁去火车站吧" (Đừng đi xe đạp nữa, đi tàu điện ngầm tới ga tàu đi, vừa nhanh vừa tiện).',
          },
          {
            id: 'ls1-3',
            kind: 'listening',
            sectionTag: 'Nghe hiểu · Nhà hàng',
            prompt: 'Nghe câu nói của khách hàng và chọn món mà khách KHÔNG muốn cho vào bát mì:',
            audioText: '老板，请给我来一碗牛肉面，少放点儿辣，不要放香菜，谢谢。',
            audioPinyin: 'Lǎobǎn, qǐng gěi wǒ lái yì wǎn niúròumiàn, shǎo fàng diǎnr là, búyào fàng xiāngcài, xièxie.',
            options: [
              'Rau mùi / ngò rí (不要放香菜)',
              'Thịt bò (牛肉)',
              'Mì sợi (面条)',
              'Nước dùng nóng (热汤)',
            ],
            correctAnswer: 'Rau mùi / ngò rí (不要放香菜)',
            correctPinyin: '少放点儿辣 (cho ít cay) · 不要放香菜 (không bỏ rau mùi)',
            explanation:
              'Khách gọi mì bò (牛肉面), dặn cho ít cay (少放点儿辣) và dứt khoát không cho rau mùi (不要放香菜).',
          },
          {
            id: 'ls1-4',
            kind: 'listening',
            sectionTag: 'Nghe hiểu · Thời gian',
            prompt: 'Bây giờ là mấy giờ theo đoạn hội thoại vừa nghe?',
            audioText: '快走吧，电影八点半开始，现在已经八点十五了，我们只有十五分钟了。',
            audioPinyin: 'Kuài zǒu ba, diànyǐng bā diǎn bàn kāishǐ, xiànzài yǐjīng bā diǎn shíwǔ le, wǒmen zhǐyǒu shíwǔ fēnzhōng le.',
            options: ['8 giờ 15 phút (8:15)', '8 giờ 30 phút (8:30)', '8 giờ 45 phút (8:45)', '7 giờ 45 phút (7:45)'],
            correctAnswer: '8 giờ 15 phút (8:15)',
            correctPinyin: '现在已经八点十五了 (Bây giờ đã 8:15 rồi)',
            explanation:
              'Phim bắt đầu lúc 8:30 (八点半), nhưng hiện tại đã là 8:15 (八点十五) nên chỉ còn 15 phút nữa thôi.',
          },
          {
            id: 'ls1-5',
            kind: 'listening',
            sectionTag: 'Nghe hiểu · Khách sạn',
            prompt: 'Nghe và cho biết phòng của vị khách nằm ở tầng mấy?',
            audioText: '您的房间在五楼五零八号，电梯就在左边，祝您住得愉快！',
            audioPinyin: 'Nín de fángjiān zài wǔ lóu wǔ líng bā hào, diàntī jiù zài zuǒbian, zhù nín zhù de yúkuài!',
            options: ['Tầng 5, phòng 508', 'Tầng 5, phòng 503', 'Tầng 3, phòng 308', 'Tầng 8, phòng 805'],
            correctAnswer: 'Tầng 5, phòng 508',
            correctPinyin: '五楼五零八号 (tầng 5 số 508) · 电梯在左边 (thang máy bên trái)',
            explanation:
              'Lễ tân thông báo: "您的房间在五楼五零八号" (Phòng của quý khách ở tầng 5, phòng 508), thang máy ở bên trái.',
          },
        ],
      },
      {
        id: 'ls-set-2',
        title: 'Bài 2: Nghe hiểu Công việc, Lịch hẹn & Cuộc sống hằng ngày',
        subtitle: '5 tình huống HSK 1 (3.0) nâng cao phản xạ nghe câu dài',
        estimatedMinutes: 6,
        questions: [
          {
            id: 'ls2-1',
            kind: 'listening',
            sectionTag: 'Nghe hiểu · Cuộc gọi điện thoại',
            prompt: 'Tại sao Tiểu Minh lúc nãy không nghe điện thoại?',
            audioText: '小李，真不好意思，刚才我在开会，手机静音了，没听到你的电话。',
            audioPinyin: 'Xiǎo Lǐ, zhēn bùhǎoyìsi, gāngcái wǒ zài kāihuì, shǒujī jìngyīn le, méi tīngdào nǐ de diànhuà.',
            options: [
              'Vì lúc nãy đang họp và điện thoại để chế độ im lặng',
              'Vì điện thoại bị hết pin nên đã tắt nguồn',
              'Vì đang ở trên máy bay không có tín hiệu',
              'Vì quên mang điện thoại ở nhà hàng',
            ],
            correctAnswer: 'Vì lúc nãy đang họp và điện thoại để chế độ im lặng',
            correctPinyin: '刚才我在开会，手机静音了',
            explanation:
              'Người nói giải thích: "刚才我在开会，手机静音了" (Lúc nãy tôi đang họp, điện thoại tắt chuông nên không nghe thấy cuộc gọi).',
          },
          {
            id: 'ls2-2',
            kind: 'listening',
            sectionTag: 'Nghe hiểu · Học tập',
            prompt: 'Người nói học tiếng Trung đến nay được bao lâu rồi?',
            audioText: '我从去年九月开始学汉语，到现在已经学了半年了，会说一些日常对话。',
            audioPinyin: 'Wǒ cóng qùnián jiǔ yuè kāishǐ xué Hànyǔ, dào xiànzài yǐjīng xué le bàn nián le, huì shuō yìxiē rìcháng duìhuà.',
            options: ['Nửa năm / 6 tháng (半年)', '1 năm rưỡi (一年半)', '2 năm (两年)', '1 tháng (一个月)'],
            correctAnswer: 'Nửa năm / 6 tháng (半年)',
            correctPinyin: '已经学了半年了 (đã học được nửa năm rồi)',
            explanation:
              'Nghe rõ cụm từ khóa: "到现在已经学了半年了" (Tính đến nay đã học được nửa năm rồi).',
          },
          {
            id: 'ls2-3',
            kind: 'listening',
            sectionTag: 'Nghe hiểu · Thời tiết & Dự định',
            prompt: 'Chiều nay họ dự định làm gì nếu trời không mưa?',
            audioText: '如果下午不下雨，我们就去公园跑步锻炼身体，顺便拍几张照片。',
            audioPinyin: 'Rúguǒ xiàwǔ bú xiàyǔ, wǒmen jiù qù gōngyuán pǎobù duànliàn shēntǐ, shùnbiàn pāi jǐ zhāng zhàopiàn.',
            options: [
              'Đi công viên chạy bộ rèn luyện sức khỏe và chụp ảnh',
              'Ở nhà xem phim và uống trà sữa',
              'Đi siêu thị mua hoa quả và đồ ăn tối',
              'Đến thư viện ôn tập từ vựng HSK 1',
            ],
            correctAnswer: 'Đi công viên chạy bộ rèn luyện sức khỏe và chụp ảnh',
            correctPinyin: '去公园跑步锻炼身体 (tới công viên chạy bộ tập thể dục)',
            explanation:
              'Câu điều kiện "如果……就……": Nếu chiều không mưa thì đi công viên chạy bộ (去公园跑步) và tiện thể chụp vài bức ảnh (拍几张照片).',
          },
          {
            id: 'ls2-4',
            kind: 'listening',
            sectionTag: 'Nghe hiểu · Hẹn gặp',
            prompt: 'Cuộc hẹn ngày mai được dời sang mấy giờ và ở đâu?',
            audioText: '明天上午我有点儿事，我们把见面时间改到下午两点，在学校门口见，好吗？',
            audioPinyin: 'Míngtiān shàngwǔ wǒ yǒudiǎnr shì, wǒmen bǎ jiànmiàn shíjiān gǎidào xiàwǔ liǎng diǎn, zài xuéxiào ménkǒu jiàn, hǎo ma?',
            options: [
              '2 giờ chiều mai, tại cổng trường học',
              '10 giờ sáng mai, tại quán cà phê',
              '2 giờ chiều mai, tại thư viện thành phố',
              '5 giờ chiều nay, tại cổng công ty',
            ],
            correctAnswer: '2 giờ chiều mai, tại cổng trường học',
            correctPinyin: '改到下午两点，在学校门口见',
            explanation:
              'Người nói bận buổi sáng nên đổi lịch hẹn sang 2 giờ chiều mai (下午两点), gặp nhau ở cổng trường (在学校门口见).',
          },
          {
            id: 'ls2-5',
            kind: 'listening',
            sectionTag: 'Nghe hiểu · Sức khỏe',
            prompt: 'Bác sĩ dặn người bệnh điều gì?',
            audioText: '你只是有点儿感冒，不算严重，回去多喝温水，按时吃药，休息两天就好了。',
            audioPinyin: 'Nǐ zhǐshì yǒudiǎnr gǎnmào, bú suàn yánzhòng, huíqù duō hē wēnshuǐ, ànshí chīyào, xiūxi liǎng tiān jiù hǎo le.',
            options: [
              'Bị cảm nhẹ, về uống nhiều nước ấm, uống thuốc đúng giờ và nghỉ 2 ngày',
              'Cần phải nhập viện ngay lập tức để kiểm tra thêm',
              'Không cần uống thuốc, chỉ cần chạy bộ ngoài trời',
              'Bị đau dạ dày, kiêng ăn đồ ngọt trong một tháng',
            ],
            correctAnswer: 'Bị cảm nhẹ, về uống nhiều nước ấm, uống thuốc đúng giờ và nghỉ 2 ngày',
            correctPinyin: '多喝温水 (uống nhiều nước ấm) · 按时吃药 (uống thuốc đúng giờ) · 休息两天 (nghỉ 2 ngày)',
            explanation:
              'Thông tin nghe được: bị cảm nhẹ không nghiêm trọng (不算严重), uống nhiều nước ấm, uống thuốc đúng giờ và nghỉ ngơi 2 ngày sẽ khỏi.',
          },
        ],
      },
    ],
  },
  {
    id: 'grammar-builder',
    shortTitle: 'Chuyên đề 3 · Ghép câu & Ngữ pháp',
    title: 'Chuyên đề 3: Ghép từ thành câu & Trật tự Ngữ pháp cốt lõi',
    description:
      'Chạm vào các thẻ chữ Hán để tự tay ghép thành câu chuẩn trật tự tiếng Trung Bắc Kinh và luyện các cấu trúc ngữ pháp hay sai nhất của người Việt.',
    sets: [
      {
        id: 'gb-set-1',
        title: 'Bài 1: Xưởng Ghép Từ Thành Câu Chuẩn Trật Tự (STPVO)',
        subtitle: '6 bài ghép câu tương tác · Chạm từng mảnh từ vựng để sắp xếp hoàn chỉnh',
        estimatedMinutes: 7,
        questions: [
          {
            id: 'gb1-1',
            kind: 'sentence_order',
            sectionTag: 'Ghép từ thành câu',
            prompt: 'Ghép các từ sau thành câu đúng nghĩa: “Sáng mai tôi đi bệnh viện khám bệnh.”',
            options: [],
            wordTiles: ['去医院', '明天上午', '我', '看病'],
            correctAnswer: '明天上午我去医院看病',
            correctPinyin: 'Míngtiān shàngwǔ wǒ qù yīyuàn kànbìng.',
            explanation:
              'Trạng ngữ thời gian 明天上午 đứng đầu câu (hoặc ngay sau 主语 我), tiếp theo là động từ chỉ hướng 去医院 và mục đích 看病.',
          },
          {
            id: 'gb1-2',
            kind: 'sentence_order',
            sectionTag: 'Ghép từ thành câu',
            prompt: 'Ghép các từ sau thành câu đúng nghĩa: “Hiện tại cô ấy đang học tiếng Trung ở Bắc Kinh.”',
            options: [],
            wordTiles: ['在北京', '学习汉语', '现在', '她'],
            correctAnswer: '她现在在北京学习汉语',
            correctPinyin: 'Tā xiànzài zài Běijīng xuéxí Hànyǔ.',
            explanation:
              'Trật tự chuẩn tiếng Trung: Chủ ngữ (她) + Thời gian (现在) + Địa điểm (在北京) + Động từ & Tân ngữ (学习汉语).',
          },
          {
            id: 'gb1-3',
            kind: 'sentence_order',
            sectionTag: 'Ghép từ thành câu',
            prompt: 'Ghép các từ sau thành câu đúng nghĩa: “Cuốn sách tiếng Trung kia rất thú vị.”',
            options: [],
            wordTiles: ['很有意思', '那本', '汉语书'],
            correctAnswer: '那本汉语书很有意思',
            correctPinyin: 'Nà běn Hànyǔ shū hěn yǒuyìsi.',
            explanation:
              'Cụm danh từ chỉ định gồm: Đại từ chỉ định (那) + Lượng từ (本) + Danh từ (汉语书), sau đó đến vị ngữ tính từ (很有意思).',
          },
          {
            id: 'gb1-4',
            kind: 'sentence_order',
            sectionTag: 'Ghép từ thành câu',
            prompt: 'Ghép các từ sau thành câu đúng nghĩa: “Tôi thường cùng bạn bè đi uống cà phê.”',
            options: [],
            wordTiles: ['喝咖啡', '经常', '我', '跟朋友一起'],
            correctAnswer: '我经常跟朋友一起喝咖啡',
            correctPinyin: 'Wǒ jīngcháng gēn péngyou yìqǐ hē kāfēi.',
            explanation:
              'Phó từ tần suất 经常 (thường xuyên) đặt trước cụm giới từ 跟朋友一起 (cùng với bạn bè), sau cùng là động từ + tân ngữ 喝咖啡.',
          },
          {
            id: 'gb1-5',
            kind: 'sentence_order',
            sectionTag: 'Ghép từ thành câu',
            prompt: 'Ghép các từ sau thành câu đúng nghĩa: “Anh ấy cao hơn tôi một chút.”',
            options: [],
            wordTiles: ['高一点儿', '比我', '他'],
            correctAnswer: '他比我高一点儿',
            correctPinyin: 'Tā bǐ wǒ gāo yìdiǎnr.',
            explanation:
              'Mẫu so sánh chuẩn: A (他) + 比 B (比我) + Tính từ (高) + Mức độ (一点儿). Không thêm chữ 很 vào trước 高.',
          },
          {
            id: 'gb1-6',
            kind: 'sentence_order',
            sectionTag: 'Ghép từ thành câu',
            prompt: 'Ghép các từ sau thành câu đúng nghĩa: “Cảm ơn bạn đã giúp đỡ tôi rất nhiều.”',
            options: [],
            wordTiles: ['帮助我', '谢谢你', '这么多'],
            correctAnswer: '谢谢你帮助我这么多',
            correctPinyin: 'Xièxie nǐ bāngzhù wǒ zhème duō.',
            explanation:
              'Cấu trúc: 谢谢 + Đối tượng (你) + Động từ (帮助我) + Bổ ngữ mức độ (这么多 - nhiều đến vậy).',
          },
        ],
      },
      {
        id: 'gb-set-2',
        title: 'Bài 2: Ngữ pháp 核心 — 是 / 在 / 有 / 了 / 的 / 很',
        subtitle: '6 câu sửa lỗi ngữ pháp người Việt hay mắc nhất trong HSK 1 (3.0)',
        estimatedMinutes: 6,
        questions: [
          {
            id: 'gb2-1',
            kind: 'choice',
            sectionTag: 'Lỗi chữ 是 trước tính từ',
            prompt: 'Vì sao câu “今天的天气是很好” bị coi là SAI ngữ pháp, và sửa thế nào cho đúng?',
            options: [
              'Bỏ chữ 是, sửa thành: 今天的天气很好。',
              'Đổi 很好 thành 很多, sửa thành: 今天的天气是很多。',
              'Thêm chữ 的 ở cuối: 今天的天气是很好的了。',
              'Đưa 是 lên đầu câu: 是今天的天气很好。',
            ],
            correctAnswer: 'Bỏ chữ 是, sửa thành: 今天的天气很好。',
            correctPinyin: 'Jīntiān de tiānqì hěn hǎo.',
            explanation:
              'Trong tiếng Trung, câu có vị ngữ là tính từ (好, 忙, 热, 贵...) KHÔNG dùng động từ 是 làm từ nối như tiếng Việt ("thì/là"). Chỉ cần dùng phó từ mức độ 很.',
          },
          {
            id: 'gb2-2',
            kind: 'choice',
            sectionTag: 'Vị trí của 在 + Địa điểm',
            prompt: 'Chọn câu diễn đạt ĐÚNG nghĩa “Bố tôi làm việc ở Thượng Hải”:',
            options: [
              '我爸爸在上海工作。',
              '我爸爸工作在上海。',
              '在上海我爸爸工作。',
              '我爸爸工作有上海。',
            ],
            correctAnswer: '我爸爸在上海工作。',
            correctPinyin: 'Wǒ bàba zài Shànghǎi gōngzuò.',
            explanation:
              'Với động từ hành động (工作, 学习, 吃饭, 住...), cụm giới từ chỉ nơi chốn 在 + Địa điểm luôn đứng TRƯỚC động từ.',
          },
          {
            id: 'gb2-3',
            kind: 'choice',
            sectionTag: 'Phân biệt 在 và 有',
            prompt: 'Điền đúng từ vào hai câu: (1) 猫＿＿＿椅子下面。 (2) 椅子下面＿＿＿一只猫。',
            options: ['(1) 在 · (2) 有', '(1) 有 · (2) 在', '(1) 是 · (2) 在', '(1) 在 · (2) 是'],
            correctAnswer: '(1) 在 · (2) 有',
            correctPinyin: '猫在椅子下面 (Con mèo ở dưới ghế) · 椅子下面有一只猫 (Dưới ghế có một con mèo)',
            explanation:
              'Chủ ngữ là vật/người đứng trước → dùng 在 (ở đâu). Chủ ngữ là địa điểm đứng trước → dùng 有 (có cái gì).',
          },
          {
            id: 'gb2-4',
            kind: 'choice',
            sectionTag: 'Trợ từ kết cấu 的',
            prompt: 'Trường hợp nào sau đây có thể LƯỢC BỎ chữ 的 để câu nghe tự nhiên như người bản xứ?',
            options: [
              'Quan hệ thân thiết / gia đình: 我妈妈 (mẹ tôi), 我朋友 (bạn tôi)',
              'Sở hữu đồ vật cụ thể: 我的手机 (điện thoại của tôi)',
              'Định ngữ tính từ dài: 非常漂亮的衣服',
              'Cụm chủ vị làm định ngữ: 我昨天买的书',
            ],
            correctAnswer: 'Quan hệ thân thiết / gia đình: 我妈妈 (mẹ tôi), 我朋友 (bạn tôi)',
            correctPinyin: '我妈妈 · 我朋友 · 我们学校',
            explanation:
              'Khi đại từ nhân xưng kết hợp với người thân trong gia đình hoặc tập thể gắn bó (我爸爸, 我老师, 我们班), người Trung Quốc thường lược chữ 的.',
          },
          {
            id: 'gb2-5',
            kind: 'choice',
            sectionTag: 'Trợ từ ngữ khí 吗 / 呢 / 吧',
            prompt: 'Chọn trợ từ ngữ khí phù hợp điền vào cuối câu: “外面有点儿冷，你多穿点儿衣服（　　）。”',
            options: ['吧 (ba - khuyên nhủ / đề nghị nhẹ nhàng)', '吗 (ma - câu hỏi có/không)', '呢 (ne - hỏi ngược lại)', '谁 (shéi - ai)'],
            correctAnswer: '吧 (ba - khuyên nhủ / đề nghị nhẹ nhàng)',
            correctPinyin: '外面有点儿冷，你多穿点儿衣服吧。',
            explanation:
              'Trợ từ 吧 đặt cuối câu cầu khiến hoặc khuyên nhủ để làm giọng điệu mềm mại, thân thiện hơn ("...bạn mặc thêm chút áo nhé").',
          },
          {
            id: 'gb2-6',
            kind: 'choice',
            sectionTag: 'Phó từ 也 và 都',
            prompt: 'Khi CẢ HAI phó từ 也 (cũng) và 都 (đều) xuất hiện trong cùng một câu, thứ tự đúng là:',
            options: [
              '也 đứng trước 都 (Ví dụ: 我们也都想去。)',
              '都 đứng trước 也 (Ví dụ: 我们都也想去。)',
              '都 đứng ở cuối câu (Ví dụ: 我们也想去都。)',
              '也 đứng sau động từ (Ví dụ: 我们都去也想。)',
            ],
            correctAnswer: '也 đứng trước 都 (Ví dụ: 我们也都想去。)',
            correctPinyin: 'Wǒmen yě dōu xiǎng qù.',
            explanation:
              'Quy tắc bất di bất dịch trong tiếng Trung: 也 luôn đứng trước 都 ("cũng đều"). Ví dụ: 他们也都是大学生 (Họ cũng đều là sinh viên đại học).',
          },
        ],
      },
    ],
  },
  {
    id: 'mock-exams',
    shortTitle: 'Chuyên đề 4 · Đề Thi Thử Tính Giờ',
    title: 'Chuyên đề 4: Bộ Đề Thi Thử Tổng Hợp HSK 1 (Chuẩn HSK 3.0)',
    description:
      'Mô phỏng áp lực phòng thi thật có đồng hồ đếm ngược, kết hợp đầy đủ 3 phần: Nghe hiểu Bắc Kinh, Từ vựng 3.0 và Ngữ pháp / Ghép câu.',
    sets: [
      {
        id: 'mock-1',
        title: 'Đề Thi Thử Số 01 · Tổng Hợp Chuẩn HSK 1 (3.0)',
        subtitle: '10 câu tổng hợp (Nghe hiểu + Từ vựng + Ngữ pháp + Ghép câu) · 12 phút',
        estimatedMinutes: 12,
        timeLimitSeconds: 12 * 60,
        questions: [
          {
            id: 'm1-1',
            kind: 'listening',
            sectionTag: 'Phần I · Nghe hiểu (Câu 1/10)',
            prompt: 'Nghe đoạn thoại và cho biết người nói dự định làm gì vào cuối tuần này?',
            audioText: '这个周末天气不错，我想去朋友家玩儿，顺便一起做中国菜。',
            audioPinyin: 'Zhège zhōumò tiānqì búcuò, wǒ xiǎng qù péngyou jiā wánr, shùnbiàn yìqǐ zuò Zhōngguócài.',
            options: [
              'Đến nhà bạn chơi và cùng nhau nấu món Trung Quốc',
              'Đi nhà hàng Trung Hoa ăn tối một mình',
              'Ở nhà dọn dẹp phòng và ngủ cả ngày',
              'Đi sân bay đón người bạn từ Bắc Kinh sang',
            ],
            correctAnswer: 'Đến nhà bạn chơi và cùng nhau nấu món Trung Quốc',
            correctPinyin: '去朋友家玩儿，一起做中国菜',
            explanation:
              'Người nói chia sẻ cuối tuần thời tiết đẹp (天气不错), muốn tới nhà bạn chơi và cùng nấu món Trung (做中国菜).',
          },
          {
            id: 'm1-2',
            kind: 'listening',
            sectionTag: 'Phần I · Nghe hiểu (Câu 2/10)',
            prompt: 'Nghe và cho biết cửa hàng mở cửa đến mấy giờ tối?',
            audioText: '请问，你们超市晚上几点关门？——我们每天晚上十点关门。',
            audioPinyin: 'Qǐngwèn, nǐmen chāoshì wǎnshang jǐ diǎn guānmén? — Wǒmen měitiān wǎnshang shí diǎn guānmén.',
            options: ['10 giờ tối (晚上十点)', '9 giờ tối (晚上九点)', '8 giờ tối (晚上八点)', '11 giờ tối (晚上十一点)'],
            correctAnswer: '10 giờ tối (晚上十点)',
            correctPinyin: '关门 (guānmén): đóng cửa · 晚上十点: 10 giờ tối',
            explanation:
              'Nhân viên trả lời rõ ràng: "我们每天晚上十点关门" (Chúng tôi đóng cửa lúc 10 giờ tối mỗi ngày).',
          },
          {
            id: 'm1-3',
            kind: 'listening',
            sectionTag: 'Phần I · Nghe hiểu (Câu 3/10)',
            prompt: 'Nghe và cho biết hai người quen nhau bao lâu rồi?',
            audioText: '我和王老师认识三年了，他教了我很多学习汉语的好方法。',
            audioPinyin: 'Wǒ hé Wáng lǎoshī rènshi sān nián le, tā jiāo le wǒ hěn duō xuéxí Hànyǔ de hǎo fāngfǎ.',
            options: ['3 năm (三年)', '2 năm (两年)', '5 năm (五年)', '1 năm (一年)'],
            correctAnswer: '3 năm (三年)',
            correctPinyin: '认识三年了 (quen biết 3 năm rồi)',
            explanation:
              'Câu nghe được: "我和王老师认识三年了" (Tôi và thầy Vương quen biết nhau 3 năm rồi).',
          },
          {
            id: 'm1-4',
            kind: 'choice',
            sectionTag: 'Phần II · Từ vựng HSK 1 (3.0) (Câu 4/10)',
            prompt: 'Chọn từ thích hợp nhất: “老师已经把这个问题讲得很清楚了，你（　　）了吗？”',
            options: ['明白 (míngbai)', '漂亮 (piàoliang)', '高兴 (gāoxìng)', '客气 (kèqi)'],
            correctAnswer: '明白 (míngbai)',
            correctPinyin: '你明白了吗？(Bạn đã hiểu rõ chưa?)',
            explanation:
              'Giáo viên đã giảng rất rõ ràng (讲得很清楚了), nên hỏi lại học sinh xem đã hiểu rõ chưa dùng động từ 明白 (hiểu rõ).',
          },
          {
            id: 'm1-5',
            kind: 'choice',
            sectionTag: 'Phần II · Từ vựng HSK 1 (3.0) (Câu 5/10)',
            prompt: 'Điền lượng từ đúng: “桌子上放着两（　　）热茶和三（　　）苹果。”',
            options: ['杯 · 个', '本 · 张', '件 · 条', '岁 · 点'],
            correctAnswer: '杯 · 个',
            correctPinyin: '两杯热茶 (hai cốc trà nóng) · 三个苹果 (ba quả táo)',
            explanation:
              'Đồ uống trong cốc/chén dùng 杯 (bēi); hoa quả tròn nhỏ như táo dùng 个 (gè).',
          },
          {
            id: 'm1-6',
            kind: 'choice',
            sectionTag: 'Phần II · Từ vựng HSK 1 (3.0) (Câu 6/10)',
            prompt: 'Trong các từ sau, từ nào chỉ ĐỒ VẬT dùng để liên lạc hằng ngày?',
            options: ['手机 (shǒujī)', '飞机 (fēijī)', '司机 (sījī)', '学校 (xuéxiào)'],
            correctAnswer: '手机 (shǒujī)',
            correctPinyin: '手机: điện thoại di động (khác với 飞机 máy bay, 司机 tài xế)',
            explanation:
              '手机 (thủ cơ) là điện thoại di động; 飞机 là máy bay; 司机 là tài xế; 学校 là trường học.',
          },
          {
            id: 'm1-7',
            kind: 'choice',
            sectionTag: 'Phần III · Ngữ pháp (Câu 7/10)',
            prompt: 'Chọn câu ĐÚNG ngữ pháp diễn tả “Tôi đã từng đi Thượng Hải một lần rồi”:',
            options: [
              '我去过一次上海。',
              '我去了上海一次过。',
              '我过一次去上海。',
              '我是去上海过一次。',
            ],
            correctAnswer: '我去过一次上海。',
            correctPinyin: 'Wǒ qù guo yí cì Shànghǎi.',
            explanation:
              'Trợ từ động thái 过 (từng trải nghiệm) gắn ngay sau động từ 去, trước bổ ngữ số lần 一次 và tân ngữ địa điểm 上海.',
          },
          {
            id: 'm1-8',
            kind: 'choice',
            sectionTag: 'Phần III · Ngữ pháp (Câu 8/10)',
            prompt: 'Hoàn thành câu: “（　　）今天有点儿冷，（　　）我们还是出去跑步了。”',
            options: [
              '虽然……，但是…… (Tuy... nhưng...)',
              '因为……，所以…… (Vì... nên...)',
              '如果……，就…… (Nếu... thì...)',
              '不但……，而且…… (Không những... mà còn...)',
            ],
            correctAnswer: '虽然……，但是…… (Tuy... nhưng...)',
            correctPinyin: '虽然今天有点儿冷，但是我们还是出去跑步了。',
            explanation:
              'Hai vế có quan hệ tương phản ("hơi lạnh" ↔ "vẫn ra ngoài chạy bộ" có phó từ 还是), nên dùng cặp 虽然……，但是…….',
          },
          {
            id: 'm1-9',
            kind: 'sentence_order',
            sectionTag: 'Phần IV · Ghép câu (Câu 9/10)',
            prompt: 'Ghép thành câu đúng: “Tôi cảm thấy chữ Hán càng ngày càng thú vị.”',
            options: [],
            wordTiles: ['很有意思', '汉字', '我觉得'],
            correctAnswer: '我觉得汉字很有意思',
            correctPinyin: 'Wǒ juéde Hànzì hěn yǒuyìsi.',
            explanation:
              'Cấu trúc biểu đạt quan điểm: Chủ ngữ (我) + 觉得 (cảm thấy) + Mệnh đề đánh giá (汉字很有意思).',
          },
          {
            id: 'm1-10',
            kind: 'sentence_order',
            sectionTag: 'Phần IV · Ghép câu (Câu 10/10)',
            prompt: 'Ghép thành câu đúng: “Bây giờ đã 9 giờ tối rồi, bạn nghỉ ngơi sớm đi.”',
            options: [],
            wordTiles: ['早点休息吧', '已经晚上九点了', '现在'],
            correctAnswer: '现在已经晚上九点了早点休息吧',
            correctPinyin: 'Xiànzài yǐjīng wǎnshang jiǔ diǎn le, zǎodiǎn xiūxi ba.',
            explanation:
              'Vế đầu nêu thời điểm hiện tại (现在已经晚上九点了), vế sau đưa lời khuyên nhẹ nhàng với 吧 (早点休息吧).',
          },
        ],
      },
      {
        id: 'mock-2',
        title: 'Đề Thi Thử Số 02 · Nâng Cao Phản Xạ HSK 1 (3.0)',
        subtitle: '8 câu thực chiến · Tập trung bẫy nghe & câu phức HSK 3.0 · 10 phút',
        estimatedMinutes: 10,
        timeLimitSeconds: 10 * 60,
        questions: [
          {
            id: 'm2-1',
            kind: 'listening',
            sectionTag: 'Phần I · Nghe hiểu (Câu 1/8)',
            prompt: 'Nghe và cho biết hôm qua người nói đi ngủ lúc mấy giờ?',
            audioText: '昨晚我准备明天的汉语课，一直忙到晚上十一点半才睡觉。',
            audioPinyin: 'Zuówǎn wǒ zhǔnbèi míngtiān de Hànyǔkè, yìzhí máng dào wǎnshang shíyī diǎn bàn cái shuìjiào.',
            options: ['11 giờ 30 tối (11:30)', '10 giờ 30 tối (10:30)', '11 giờ đúng (11:00)', '12 giờ đêm (12:00)'],
            correctAnswer: '11 giờ 30 tối (11:30)',
            correctPinyin: '十一点半才睡觉 (11 rưỡi mới đi ngủ)',
            explanation:
              'Từ khóa: "一直忙到晚上十一点半才睡觉" (bận chuẩn bị bài đến tận 11 giờ rưỡi tối mới đi ngủ).',
          },
          {
            id: 'm2-2',
            kind: 'listening',
            sectionTag: 'Phần I · Nghe hiểu (Câu 2/8)',
            prompt: 'Nghe và cho biết công ty mới của chị gái nằm ở đâu?',
            audioText: '我姐姐的新公司就在地铁站旁边，每天坐地铁十分钟就到了。',
            audioPinyin: 'Wǒ jiějie de xīn gōngsī jiù zài dìtiězhàn pángbiān, měitiān zuò dìtiě shí fēnzhōng jiù dào le.',
            options: [
              'Ngay bên cạnh ga tàu điện ngầm (地铁站旁边)',
              'Phía sau trường đại học Bắc Kinh (学校后边)',
              'Đối diện bệnh viện trung tâm (医院对面)',
              'Bên trong trung tâm thương mại lớn (商店里边)',
            ],
            correctAnswer: 'Ngay bên cạnh ga tàu điện ngầm (地铁站旁边)',
            correctPinyin: '就在地铁站旁边 (ngay bên cạnh ga tàu điện ngầm)',
            explanation:
              'Câu nghe: "就在地铁站旁边" (ngay bên cạnh ga tàu điện ngầm), mỗi ngày đi tàu 10 phút là tới.',
          },
          {
            id: 'm2-3',
            kind: 'choice',
            sectionTag: 'Phần II · Từ vựng 3.0 (Câu 3/8)',
            prompt: 'Chọn từ đúng hoàn thành câu: “请问，附近有（　　）吗？我想取一点儿钱。”',
            options: ['银行 (yínháng)', '厨房 (chúfáng)', '教室 (jiàoshì)', '水果 (shuǐguǒ)'],
            correctAnswer: '银行 (yínháng)',
            correctPinyin: '银行 (ngân hàng) · 取钱 (rút tiền)',
            explanation:
              '取钱 (rút tiền) phải đến ngân hàng 银行 (yínháng). Ba đáp án còn lại là nhà bếp, phòng học, hoa quả.',
          },
          {
            id: 'm2-4',
            kind: 'choice',
            sectionTag: 'Phần II · Từ vựng 3.0 (Câu 4/8)',
            prompt: 'Từ “特别” (tèbié) trong câu “这里的牛肉面特别好吃。” có nghĩa là gì?',
            options: [
              'Đặc biệt, vô cùng, rất',
              'Không ngon lắm',
              'Bình thường, tạm được',
              'Chút ít, hơi hơi',
            ],
            correctAnswer: 'Đặc biệt, vô cùng, rất',
            correctPinyin: 'tèbié hǎochī (ngon đặc biệt / cực kỳ ngon)',
            explanation:
              '特别 vừa là tính từ (đặc biệt), vừa là phó từ chỉ mức độ rất cao đặt trước tính từ ("cực kỳ / vô cùng").',
          },
          {
            id: 'm2-5',
            kind: 'choice',
            sectionTag: 'Phần III · Ngữ pháp (Câu 5/8)',
            prompt: 'Phân biệt nhanh hai cấu trúc thời điểm: câu nào nói “Tôi có thể nói một chút tiếng Trung”?',
            options: [
              '我会说一点儿汉语。',
              '我有一点儿会说汉语。',
              '我说汉语有一点儿会。',
              '汉语我会说有点儿。',
            ],
            correctAnswer: '我会说一点儿汉语。',
            correctPinyin: '一点儿 + Danh từ (một chút) ≠ 有点儿 + Tính từ (hơi...)',
            explanation:
              '一点儿 đặt trước danh từ (一点儿汉语: một chút tiếng Trung); còn 有点儿 đặt trước tính từ mang sắc thái không hài lòng nhẹ (有点儿贵: hơi đắt).',
          },
          {
            id: 'm2-6',
            kind: 'choice',
            sectionTag: 'Phần III · Ngữ pháp (Câu 6/8)',
            prompt: 'Chọn đáp án đúng hoàn thành câu: “外面快下雨了，你出去的时候（　　）带一把雨伞。”',
            options: ['应该 (yīnggāi - nên)', '刚才 (gāngcái - vừa nãy)', '已经 (yǐjīng - đã)', '多少 (duōshao - bao nhiêu)'],
            correctAnswer: '应该 (yīnggāi - nên)',
            correctPinyin: '应该带一把雨伞 (nên mang theo một chiếc ô)',
            explanation:
              'Trời sắp mưa nên dùng động từ năng nguyện 应该 (nên) + động từ 带 (mang theo) để khuyên nhủ hợp lý.',
          },
          {
            id: 'm2-7',
            kind: 'sentence_order',
            sectionTag: 'Phần IV · Ghép câu (Câu 7/8)',
            prompt: 'Ghép thành câu đúng: “Chiều nay tôi phải chuẩn bị bài kiểm tra tiếng Trung.”',
            options: [],
            wordTiles: ['准备汉语考试', '今天下午', '必须', '我'],
            correctAnswer: '今天下午我必须准备汉语考试',
            correctPinyin: 'Jīntiān xiàwǔ wǒ bìxū zhǔnbèi Hànyǔ kǎoshì.',
            explanation:
              'Thời gian (今天下午) + Chủ ngữ (我) + Động từ năng nguyện (必须 - phải) + Cụm động từ (准备汉语考试).',
          },
          {
            id: 'm2-8',
            kind: 'sentence_order',
            sectionTag: 'Phần IV · Ghép câu (Câu 8/8)',
            prompt: 'Ghép thành câu đúng: “Cảm ơn bạn lúc nãy đã giúp tôi mua nước.”',
            options: [],
            wordTiles: ['帮我买水', '刚才', '谢谢你'],
            correctAnswer: '谢谢你刚才帮我买水',
            correctPinyin: 'Xièxie nǐ gāngcái bāng wǒ mǎi shuǐ.',
            explanation:
              'Cụm cảm ơn 谢谢你 đứng trước, tiếp theo là trạng ngữ thời gian 刚才 (lúc nãy) và hành động 帮我买水.',
          },
        ],
      },
    ],
  },
];
