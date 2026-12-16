import type {
  EbookGrammarRule,
  Grammar4LayerAnalysis,
} from '@/lib/hsk1Grammar4LayerTypes';

export interface FullGrammar25Item {
  rule: EbookGrammarRule;
  layer: Grammar4LayerAnalysis;
}

export const HSK1_GRAMMAR_25_PART1: readonly FullGrammar25Item[] = [
  // 1. g01_shi
  {
    rule: {
      id: 'g01_shi',
      index: 1,
      title: 'Câu chữ 是 (shì) — Khẳng định danh tính & nghề nghiệp',
      formula: '[Chủ ngữ] + 是 + [Danh từ / Cụm danh từ] (Phủ định: 不是)',
      explanation:
        '是 chỉ dùng để nối hai danh từ (A là B), tuyệt đối không dùng để nối chủ ngữ với tính từ.',
      examples: [
        {
          hanzi: '我是越南学生。',
          pinyin: 'Wǒ shì Yuènán xuésheng.',
          meaning: 'Tôi là sinh viên Việt Nam.',
        },
        {
          hanzi: '他不是老师，他是医生。',
          pinyin: 'Tā bú shì lǎoshī, tā shì yīshēng.',
          meaning: 'Anh ấy không phải giáo viên, anh ấy là bác sĩ.',
        },
      ],
      vietnameseMistake:
        'Cần tránh: 我是很忙。(Dịch từng chữ "Tôi là rất bận") → Chuẩn xác: 我很忙。(Tôi rất bận).',
    },
    layer: {
      ruleId: 'g01_shi',
      formulaBlocks: [
        { text: 'Chủ ngữ', tone: 'navy' },
        { text: '+', tone: 'operator' },
        { text: '是 / 不是', tone: 'gold' },
        { text: '+', tone: 'operator' },
        { text: 'Danh từ / Cụm danh từ', tone: 'emerald' },
      ],
      mindsetNote:
        '是 chỉ dùng để nối hai danh từ (A là B), tuyệt đối không dùng để nối chủ ngữ với tính từ.',
      trapComparison: {
        wrongHanzi: '我是很忙。',
        wrongPinyin: 'Wǒ shì hěn máng.',
        wrongLiteral: 'Dịch từng chữ "Tôi là rất bận" — dùng 是 trước tính từ 忙.',
        correctHanzi: '我很忙。',
        correctPinyin: 'Wǒ hěn máng.',
        correctMeaning: 'Tôi rất bận.',
        reason: '忙 (bận) là tính từ nên bỏ hẳn chữ 是, chỉ dùng phó từ 很 đứng trước.',
      },
      chunkedExamples: [
        {
          hanzi: '我是越南学生。',
          pinyin: 'Wǒ shì Yuènán xuésheng.',
          meaning: 'Tôi là sinh viên Việt Nam.',
          chunks: [
            { hanzi: '我', pinyin: 'Wǒ', meaning: 'Tôi' },
            { hanzi: '是', pinyin: 'shì', meaning: 'là' },
            { hanzi: '越南', pinyin: 'Yuènán', meaning: 'Việt Nam' },
            { hanzi: '学生。', pinyin: 'xuésheng.', meaning: 'sinh viên.' },
          ],
        },
        {
          hanzi: '他不是老师，他是医生。',
          pinyin: 'Tā bú shì lǎoshī, tā shì yīshēng.',
          meaning: 'Anh ấy không phải giáo viên, anh ấy là bác sĩ.',
          chunks: [
            { hanzi: '他', pinyin: 'Tā', meaning: 'Anh ấy' },
            { hanzi: '不是', pinyin: 'bú shì', meaning: 'không phải' },
            { hanzi: '老师，', pinyin: 'lǎoshī,', meaning: 'giáo viên,' },
            { hanzi: '他是', pinyin: 'tā shì', meaning: 'anh ấy là' },
            { hanzi: '医生。', pinyin: 'yīshēng.', meaning: 'bác sĩ.' },
          ],
        },
      ],
    },
  },

  // 2. g02_wh_words
  {
    rule: {
      id: 'g02_wh_words',
      index: 2,
      title: 'Đại từ nghi vấn 什么 / 谁 / 哪 / 哪儿 — Hỏi trực tiếp tại vị trí thông tin',
      formula: '[Chủ ngữ] + [Động từ] + [什么 / 谁 / 哪儿]?',
      explanation:
        'Trật tự câu hỏi tiếng Trung giống hệt câu trần thuật — từ để hỏi đặt ngay tại vị trí của thông tin cần biết, không đảo lên đầu câu như tiếng Anh và không thêm 吗 ở cuối.',
      examples: [
        {
          hanzi: '你想喝点儿什么饮料？',
          pinyin: 'Nǐ xiǎng hē diǎnr shénme yǐnliào?',
          meaning: 'Bạn muốn uống chút đồ uống gì?',
        },
        {
          hanzi: '请问，洗手间在哪儿？',
          pinyin: 'Qǐngwèn, xǐshǒujiān zài nǎr?',
          meaning: 'Xin hỏi, nhà vệ sinh ở đâu?',
        },
      ],
      vietnameseMistake:
        'Cần tránh: 你叫什么名字吗？(Thừa trợ từ 吗) → Chuẩn xác: 你叫什么名字？(Bạn tên là gì?).',
    },
    layer: {
      ruleId: 'g02_wh_words',
      formulaBlocks: [
        { text: 'Chủ ngữ', tone: 'navy' },
        { text: '+', tone: 'operator' },
        { text: 'Động từ', tone: 'emerald' },
        { text: '+', tone: 'operator' },
        { text: '什么 / 谁 / 哪 / 哪儿 ？', tone: 'gold' },
      ],
      mindsetNote:
        'Trật tự câu hỏi tiếng Trung giống hệt câu trần thuật — từ để hỏi đặt ngay tại vị trí của thông tin cần biết, không đảo lên đầu câu như tiếng Anh và không thêm 吗 ở cuối.',
      trapComparison: {
        wrongHanzi: '你叫什么名字吗？',
        wrongPinyin: 'Nǐ jiào shénme míngzi ma?',
        wrongLiteral: 'Thừa trợ từ nghi vấn 吗 khi đã có từ để hỏi 什么.',
        correctHanzi: '你叫什么名字？',
        correctPinyin: 'Nǐ jiào shénme míngzi?',
        correctMeaning: 'Bạn tên là gì?',
        reason: 'Trong câu có đại từ nghi vấn (什么/谁/哪/哪儿), tuyệt đối bỏ 吗 ở cuối câu.',
      },
      chunkedExamples: [
        {
          hanzi: '你想喝点儿什么饮料？',
          pinyin: 'Nǐ xiǎng hē diǎnr shénme yǐnliào?',
          meaning: 'Bạn muốn uống chút đồ uống gì?',
          chunks: [
            { hanzi: '你', pinyin: 'Nǐ', meaning: 'Bạn' },
            { hanzi: '想喝', pinyin: 'xiǎng hē', meaning: 'muốn uống' },
            { hanzi: '点儿', pinyin: 'diǎnr', meaning: 'một chút' },
            { hanzi: '什么饮料？', pinyin: 'shénme yǐnliào?', meaning: 'đồ uống gì?' },
          ],
        },
        {
          hanzi: '请问，洗手间在哪儿？',
          pinyin: 'Qǐngwèn, xǐshǒujiān zài nǎr?',
          meaning: 'Xin hỏi, nhà vệ sinh ở đâu?',
          chunks: [
            { hanzi: '请问，', pinyin: 'Qǐngwèn,', meaning: 'Xin hỏi,' },
            { hanzi: '洗手间', pinyin: 'xǐshǒujiān', meaning: 'nhà vệ sinh' },
            { hanzi: '在', pinyin: 'zài', meaning: 'ở' },
            { hanzi: '哪儿？', pinyin: 'nǎr?', meaning: 'đâu?' },
          ],
        },
      ],
    },
  },

  // 3. g03_ma
  {
    rule: {
      id: 'g03_ma',
      index: 3,
      title: 'Trợ từ nghi vấn 吗 (ma) — Câu hỏi Có / Không',
      formula: '[Câu trần thuật hoàn chỉnh] + 吗?',
      explanation:
        'Giữ nguyên toàn bộ trật tự câu kể thông thường, chỉ cần đặt 吗 ở cuối câu là biến thành câu hỏi xác nhận "có... không?".',
      examples: [
        {
          hanzi: '明天的汉语考试你准备好了吗？',
          pinyin: 'Míngtiān de Hànyǔ kǎoshì nǐ zhǔnbèi hǎo le ma?',
          meaning: 'Kỳ thi tiếng Hán ngày mai bạn chuẩn bị xong chưa?',
        },
        {
          hanzi: '这里可以用信用卡吗？',
          pinyin: 'Zhèlǐ kěyǐ yòng xìnyòngkǎ ma?',
          meaning: 'Ở đây có thể dùng thẻ tín dụng không?',
        },
      ],
      vietnameseMistake:
        'Cần tránh: 谁是你的老师吗？(Dùng chung 吗 với đại từ nghi vấn) → Chuẩn xác: 他是你的老师吗？(Thầy ấy là giáo viên của bạn phải không?).',
    },
    layer: {
      ruleId: 'g03_ma',
      formulaBlocks: [
        { text: 'Câu trần thuật hoàn chỉnh', tone: 'navy' },
        { text: '+', tone: 'operator' },
        { text: '吗 ？', tone: 'gold' },
      ],
      mindsetNote:
        'Giữ nguyên toàn bộ trật tự câu kể thông thường, chỉ cần đặt 吗 ở cuối câu là biến thành câu hỏi xác nhận "có... không?".',
      trapComparison: {
        wrongHanzi: '谁是你的老师吗？',
        wrongPinyin: 'Shéi shì nǐ de lǎoshī ma?',
        wrongLiteral: 'Dùng chung 吗 với đại từ nghi vấn 谁 trong cùng một câu.',
        correctHanzi: '他是你的老师吗？',
        correctPinyin: 'Tā shì nǐ de lǎoshī ma?',
        correctMeaning: 'Thầy ấy là giáo viên của bạn phải không?',
        reason: '吗 chỉ gắn vào cuối câu trần thuật (không có từ để hỏi 谁/什么/哪儿).',
      },
      chunkedExamples: [
        {
          hanzi: '明天的汉语考试你准备好了吗？',
          pinyin: 'Míngtiān de Hànyǔ kǎoshì nǐ zhǔnbèi hǎo le ma?',
          meaning: 'Kỳ thi tiếng Hán ngày mai bạn chuẩn bị xong chưa?',
          chunks: [
            { hanzi: '明天的汉语考试', pinyin: 'Míngtiān de Hànyǔ kǎoshì', meaning: 'Kỳ thi tiếng Hán ngày mai' },
            { hanzi: '你', pinyin: 'nǐ', meaning: 'bạn' },
            { hanzi: '准备好了', pinyin: 'zhǔnbèi hǎo le', meaning: 'đã chuẩn bị xong' },
            { hanzi: '吗？', pinyin: 'ma?', meaning: 'chưa / không?' },
          ],
        },
        {
          hanzi: '这里可以用信用卡吗？',
          pinyin: 'Zhèlǐ kěyǐ yòng xìnyòngkǎ ma?',
          meaning: 'Ở đây có thể dùng thẻ tín dụng không?',
          chunks: [
            { hanzi: '这里', pinyin: 'Zhèlǐ', meaning: 'Ở đây' },
            { hanzi: '可以', pinyin: 'kěyǐ', meaning: 'có thể' },
            { hanzi: '用信用卡', pinyin: 'yòng xìnyòngkǎ', meaning: 'dùng thẻ tín dụng' },
            { hanzi: '吗？', pinyin: 'ma?', meaning: 'không?' },
          ],
        },
      ],
    },
  },

  // 4. g04_hen_adj
  {
    rule: {
      id: 'g04_hen_adj',
      index: 4,
      title: 'Phó từ mức độ 很 (hěn) + Tính từ — Miêu tả tính chất, trạng thái',
      formula: '[Chủ ngữ] + 很 / 真 / 非常 + [Tính từ] (Phủ định: 不 + [Tính từ])',
      explanation:
        'Trong tiếng Trung, tính từ làm vị ngữ thường cần có phó từ mức độ 很 đứng trước để giữ nhịp câu tự nhiên; khi dịch sang tiếng Việt nhiều lúc 很 chỉ mang sắc thái nhẹ chứ không nhất thiết dịch là "rất".',
      examples: [
        {
          hanzi: '这件衣服颜色很好看，也很便宜。',
          pinyin: 'Zhè jiàn yīfu yánsè hěn hǎokàn, yě hěn piányi.',
          meaning: 'Bộ quần áo này màu rất đẹp, cũng rất rẻ.',
        },
        {
          hanzi: '今天天气真舒服，不冷也不热。',
          pinyin: 'Jīntiān tiānqì zhēn shūfu, bù lěng yě bú rè.',
          meaning: 'Thời tiết hôm nay thật dễ chịu, không lạnh cũng không nóng.',
        },
      ],
      vietnameseMistake:
        'Cần tránh: 今天天气是好。(Dùng 是 trước tính từ) → Chuẩn xác: 今天天气很好。(Hôm nay thời tiết rất đẹp).',
    },
    layer: {
      ruleId: 'g04_hen_adj',
      formulaBlocks: [
        { text: 'Chủ ngữ', tone: 'navy' },
        { text: '+', tone: 'operator' },
        { text: '很 / 真 / 非常 / 不', tone: 'gold' },
        { text: '+', tone: 'operator' },
        { text: 'Tính từ', tone: 'emerald' },
      ],
      mindsetNote:
        'Trong tiếng Trung, tính từ làm vị ngữ thường cần có phó từ mức độ 很 đứng trước để giữ nhịp câu tự nhiên; khi dịch sang tiếng Việt nhiều lúc 很 chỉ mang sắc thái nhẹ chứ không nhất thiết dịch là "rất".',
      trapComparison: {
        wrongHanzi: '今天天气是好。',
        wrongPinyin: 'Jīntiān tiānqì shì hǎo.',
        wrongLiteral: 'Dùng 是 trước tính từ 好 ("Thời tiết hôm nay là tốt").',
        correctHanzi: '今天天气很好。',
        correctPinyin: 'Jīntiān tiānqì hěn hǎo.',
        correctMeaning: 'Hôm nay thời tiết rất đẹp.',
        reason: 'Bỏ 是 và đặt phó từ mức độ 很 trước tính từ 好 để câu tự nhiên chuẩn bản xứ.',
      },
      chunkedExamples: [
        {
          hanzi: '这件衣服颜色很好看，也很便宜。',
          pinyin: 'Zhè jiàn yīfu yánsè hěn hǎokàn, yě hěn piányi.',
          meaning: 'Bộ quần áo này màu rất đẹp, cũng rất rẻ.',
          chunks: [
            { hanzi: '这件衣服', pinyin: 'Zhè jiàn yīfu', meaning: 'Bộ quần áo này' },
            { hanzi: '颜色', pinyin: 'yánsè', meaning: 'màu sắc' },
            { hanzi: '很好看，', pinyin: 'hěn hǎokàn,', meaning: 'rất đẹp,' },
            { hanzi: '也很便宜。', pinyin: 'yě hěn piányi.', meaning: 'cũng rất rẻ.' },
          ],
        },
        {
          hanzi: '今天天气真舒服，不冷也不热。',
          pinyin: 'Jīntiān tiānqì zhēn shūfu, bù lěng yě bú rè.',
          meaning: 'Thời tiết hôm nay thật dễ chịu, không lạnh cũng không nóng.',
          chunks: [
            { hanzi: '今天天气', pinyin: 'Jīntiān tiānqì', meaning: 'Thời tiết hôm nay' },
            { hanzi: '真舒服，', pinyin: 'zhēn shūfu,', meaning: 'thật dễ chịu,' },
            { hanzi: '不冷', pinyin: 'bù lěng', meaning: 'không lạnh' },
            { hanzi: '也不热。', pinyin: 'yě bú rè.', meaning: 'cũng không nóng.' },
          ],
        },
      ],
    },
  },

  // 5. g05_de_possessive
  {
    rule: {
      id: 'g05_de_possessive',
      index: 5,
      title: 'Trợ từ kết cấu 的 (de) — Biểu thị sở hữu & quan hệ',
      formula: '[Chủ sở hữu / Định ngữ] + 的 + [Danh từ trung tâm]',
      explanation:
        'Ngược hoàn toàn với tiếng Việt ("sách của tôi"), tiếng Trung đặt người sở hữu hoặc đặc điểm miêu tả lên trước chữ 的, danh từ chính luôn đứng cuối cùng.',
      examples: [
        {
          hanzi: '这是我爸爸的电脑。',
          pinyin: 'Zhè shì wǒ bàba de diànnǎo.',
          meaning: 'Đây là máy vi tính của bố tôi.',
        },
        {
          hanzi: '请告诉我你的电话号码。',
          pinyin: 'Qǐng gàosu wǒ nǐ de diànhuà hàomǎ.',
          meaning: 'Xin hãy cho tôi biết số điện thoại của bạn.',
        },
      ],
      vietnameseMistake:
        'Cần tránh: 手机我的在桌子上。(Đặt ngược danh từ lên trước) → Chuẩn xác: 我的手机在桌子上。(Điện thoại của tôi ở trên bàn).',
    },
    layer: {
      ruleId: 'g05_de_possessive',
      formulaBlocks: [
        { text: 'Chủ sở hữu / Định ngữ', tone: 'gold' },
        { text: '+', tone: 'operator' },
        { text: '的 (của)', tone: 'navy' },
        { text: '+', tone: 'operator' },
        { text: 'Danh từ trung tâm', tone: 'emerald' },
      ],
      mindsetNote:
        'Ngược hoàn toàn với tiếng Việt ("sách của tôi"), tiếng Trung đặt người sở hữu hoặc đặc điểm miêu tả lên trước chữ 的, danh từ chính luôn đứng cuối cùng.',
      trapComparison: {
        wrongHanzi: '手机我的在桌子上。',
        wrongPinyin: 'Shǒujī wǒ de zài zhuōzi shàng.',
        wrongLiteral: 'Đặt ngược danh từ 手机 lên trước 我的 như trật tự tiếng Việt.',
        correctHanzi: '我的手机在桌子上。',
        correctPinyin: 'Wǒ de shǒujī zài zhuōzi shàng.',
        correctMeaning: 'Điện thoại của tôi ở trên bàn.',
        reason: 'Đưa chủ sở hữu + 的 (我的) lên đứng trước danh từ chính (手机).',
      },
      chunkedExamples: [
        {
          hanzi: '这是我爸爸的电脑。',
          pinyin: 'Zhè shì wǒ bàba de diànnǎo.',
          meaning: 'Đây là máy vi tính của bố tôi.',
          chunks: [
            { hanzi: '这是', pinyin: 'Zhè shì', meaning: 'Đây là' },
            { hanzi: '我爸爸', pinyin: 'wǒ bàba', meaning: 'bố tôi' },
            { hanzi: '的', pinyin: 'de', meaning: 'của' },
            { hanzi: '电脑。', pinyin: 'diànnǎo.', meaning: 'máy vi tính.' },
          ],
        },
        {
          hanzi: '请告诉我你的电话号码。',
          pinyin: 'Qǐng gàosu wǒ nǐ de diànhuà hàomǎ.',
          meaning: 'Xin hãy cho tôi biết số điện thoại của bạn.',
          chunks: [
            { hanzi: '请', pinyin: 'Qǐng', meaning: 'Xin hãy' },
            { hanzi: '告诉我', pinyin: 'gàosu wǒ', meaning: 'nói cho tôi biết' },
            { hanzi: '你的', pinyin: 'nǐ de', meaning: 'của bạn' },
            { hanzi: '电话号码。', pinyin: 'diànhuà hàomǎ.', meaning: 'số điện thoại.' },
          ],
        },
      ],
    },
  },

  // 6. g06_you
  {
    rule: {
      id: 'g06_you',
      index: 6,
      title: 'Câu chữ 有 / 没有 (yǒu / méiyǒu) — Biểu thị sở hữu & tồn tại',
      formula: '[Chủ ngữ / Địa điểm] + 有 / 没有 + [Danh từ]',
      explanation:
        'Phủ định của 有 luôn là 没有 (không bao giờ nói 不有), và trước danh từ sau 没有 không dùng số từ 一.',
      examples: [
        {
          hanzi: '房间里有一张桌子和两把椅子。',
          pinyin: 'Fángjiān lǐ yǒu yì zhāng zhuōzi hé liǎng bǎ yǐzi.',
          meaning: 'Trong phòng có một cái bàn và hai cái ghế.',
        },
        {
          hanzi: '下个星期一我们有汉语考试。',
          pinyin: 'Xià gè xīngqīyī wǒmen yǒu Hànyǔ kǎoshì.',
          meaning: 'Thứ Hai tuần sau chúng tôi có kỳ thi tiếng Hán.',
        },
      ],
      vietnameseMistake:
        'Cần tránh: 我没有一块钱。(Thêm số từ sau 没有) → Chuẩn xác: 我今天没有带钱。(Hôm nay tôi không mang tiền).',
    },
    layer: {
      ruleId: 'g06_you',
      formulaBlocks: [
        { text: 'Chủ ngữ / Địa điểm', tone: 'navy' },
        { text: '+', tone: 'operator' },
        { text: '有 / 没有', tone: 'gold' },
        { text: '+', tone: 'operator' },
        { text: 'Danh từ', tone: 'emerald' },
      ],
      mindsetNote:
        'Phủ định của 有 luôn là 没有 (không bao giờ nói 不有), và trước danh từ sau 没有 không dùng số từ 一.',
      trapComparison: {
        wrongHanzi: '我没有一块钱。',
        wrongPinyin: 'Wǒ méiyǒu yí kuài qián.',
        wrongLiteral: 'Thêm số từ 一 trước danh từ ngay sau 没有 ("Tôi không có một đồng nào").',
        correctHanzi: '我今天没有带钱。',
        correctPinyin: 'Wǒ jīntiān méiyǒu dài qián.',
        correctMeaning: 'Hôm nay tôi không mang tiền.',
        reason: 'Sau 没有 không chèn số từ 一 khi phủ định chung (trừ cấu trúc nhấn mạnh 一……也没有).',
      },
      chunkedExamples: [
        {
          hanzi: '房间里有一张桌子和两把椅子。',
          pinyin: 'Fángjiān lǐ yǒu yì zhāng zhuōzi hé liǎng bǎ yǐzi.',
          meaning: 'Trong phòng có một cái bàn và hai cái ghế.',
          chunks: [
            { hanzi: '房间里', pinyin: 'Fángjiān lǐ', meaning: 'Trong phòng' },
            { hanzi: '有', pinyin: 'yǒu', meaning: 'có' },
            { hanzi: '一张桌子', pinyin: 'yì zhāng zhuōzi', meaning: 'một cái bàn' },
            { hanzi: '和两把椅子。', pinyin: 'hé liǎng bǎ yǐzi.', meaning: 'và hai cái ghế.' },
          ],
        },
        {
          hanzi: '下个星期一我们有汉语考试。',
          pinyin: 'Xià gè xīngqīyī wǒmen yǒu Hànyǔ kǎoshì.',
          meaning: 'Thứ Hai tuần sau chúng tôi có kỳ thi tiếng Hán.',
          chunks: [
            { hanzi: '下个星期一', pinyin: 'Xià gè xīngqīyī', meaning: 'Thứ Hai tuần sau' },
            { hanzi: '我们', pinyin: 'wǒmen', meaning: 'chúng tôi' },
            { hanzi: '有', pinyin: 'yǒu', meaning: 'có' },
            { hanzi: '汉语考试。', pinyin: 'Hànyǔ kǎoshì.', meaning: 'kỳ thi tiếng Hán.' },
          ],
        },
      ],
    },
  },

  // 7. g07_measure_words
  {
    rule: {
      id: 'g07_measure_words',
      index: 7,
      title: 'Số từ + Lượng từ + Danh từ (个 / 本 / 件 / 杯 / 块)',
      formula: '[Số từ / 这 / 那 / 几] + [Lượng từ] + [Danh từ]',
      explanation:
        'Giữa số từ (hoặc đại từ chỉ định 这/那) và danh từ bắt buộc phải có lượng từ phù hợp với hình dáng, tính chất sự vật.',
      examples: [
        {
          hanzi: '我想去图书馆借两本书。',
          pinyin: 'Wǒ xiǎng qù túshūguǎn jiè liǎng běn shū.',
          meaning: 'Tôi muốn đến thư viện mượn hai quyển sách.',
        },
        {
          hanzi: '服务员，请给我一杯热茶。',
          pinyin: 'Fúwùyuán, qǐng gěi wǒ yì bēi rè chá.',
          meaning: 'Phục vụ ơi, làm ơn cho tôi một cốc trà nóng.',
        },
      ],
      vietnameseMistake:
        'Cần tránh: 我想买两衣服。(Thiếu lượng từ giữa số từ và danh từ) → Chuẩn xác: 我想买两件衣服。(Tôi muốn mua hai bộ quần áo).',
    },
    layer: {
      ruleId: 'g07_measure_words',
      formulaBlocks: [
        { text: 'Số từ / 这 / 那 / 几', tone: 'navy' },
        { text: '+', tone: 'operator' },
        { text: 'Lượng từ (个/本/件/杯/块)', tone: 'gold' },
        { text: '+', tone: 'operator' },
        { text: 'Danh từ', tone: 'emerald' },
      ],
      mindsetNote:
        'Giữa số từ (hoặc đại từ chỉ định 这/那) và danh từ bắt buộc phải có lượng từ phù hợp với hình dáng, tính chất sự vật.',
      trapComparison: {
        wrongHanzi: '我想买两衣服。',
        wrongPinyin: 'Wǒ xiǎng mǎi liǎng yīfu.',
        wrongLiteral: 'Thiếu lượng từ giữa số từ 两 và danh từ 衣服.',
        correctHanzi: '我想买两件衣服。',
        correctPinyin: 'Wǒ xiǎng mǎi liǎng jiàn yīfu.',
        correctMeaning: 'Tôi muốn mua hai bộ quần áo.',
        reason: 'Quần áo dùng lượng từ 件 (jiàn) kẹp ở giữa 两 và 衣服.',
      },
      chunkedExamples: [
        {
          hanzi: '我想去图书馆借两本书。',
          pinyin: 'Wǒ xiǎng qù túshūguǎn jiè liǎng běn shū.',
          meaning: 'Tôi muốn đến thư viện mượn hai quyển sách.',
          chunks: [
            { hanzi: '我想', pinyin: 'Wǒ xiǎng', meaning: 'Tôi muốn' },
            { hanzi: '去图书馆', pinyin: 'qù túshūguǎn', meaning: 'đến thư viện' },
            { hanzi: '借', pinyin: 'jiè', meaning: 'mượn' },
            { hanzi: '两本书。', pinyin: 'liǎng běn shū.', meaning: 'hai quyển sách.' },
          ],
        },
        {
          hanzi: '服务员，请给我一杯热茶。',
          pinyin: 'Fúwùyuán, qǐng gěi wǒ yì bēi rè chá.',
          meaning: 'Phục vụ ơi, làm ơn cho tôi một cốc trà nóng.',
          chunks: [
            { hanzi: '服务员，', pinyin: 'Fúwùyuán,', meaning: 'Phục vụ ơi,' },
            { hanzi: '请给我', pinyin: 'qǐng gěi wǒ', meaning: 'làm ơn cho tôi' },
            { hanzi: '一杯', pinyin: 'yì bēi', meaning: 'một cốc' },
            { hanzi: '热茶。', pinyin: 'rè chá.', meaning: 'trà nóng.' },
          ],
        },
      ],
    },
  },

  // 8. g08_er_liang
  {
    rule: {
      id: 'g08_er_liang',
      index: 8,
      title: 'Phân biệt 二 (èr) và 两 (liǎng)',
      formula: 'Đếm số / thứ tự / số điện thoại dùng 二 | Trước lượng từ dùng 两 + [Lượng từ]',
      explanation:
        'Tiếng Việt đều dịch là "hai", nhưng tiếng Trung tách bạch: 二 dùng khi đếm số (一、二、三), số thứ tự (第二), số phòng/số xe; còn khi chỉ số lượng 2 cái/2 người/2 giờ phải dùng 两.',
      examples: [
        {
          hanzi: '我们下午两点在公司见面。',
          pinyin: 'Wǒmen xiàwǔ liǎng diǎn zài gōngsī jiànmiàn.',
          meaning: 'Chiều nay 2 giờ chúng ta gặp nhau ở công ty.',
        },
        {
          hanzi: '这些东西一共二十二块。',
          pinyin: 'Zhèxiē dōngxi yígòng èrshí\'èr kuài.',
          meaning: 'Những đồ này tổng cộng 22 đồng.',
        },
      ],
      vietnameseMistake:
        'Cần tránh: 我有二个中国朋友。(Dùng 二 trước lượng từ 个) → Chuẩn xác: 我有两个中国朋友。(Tôi có hai người bạn Trung Quốc).',
    },
    layer: {
      ruleId: 'g08_er_liang',
      formulaBlocks: [
        { text: 'Số đếm / Thứ tự / Số phòng → 二', tone: 'navy' },
        { text: '|', tone: 'operator' },
        { text: '两 + Lượng từ (个 / 本 / 点)', tone: 'gold' },
      ],
      mindsetNote:
        'Tiếng Việt đều dịch là "hai", nhưng tiếng Trung tách bạch: 二 dùng khi đếm số (一、二、三), số thứ tự (第二), số phòng/số xe; còn khi chỉ số lượng 2 cái/2 người/2 giờ phải dùng 两.',
      trapComparison: {
        wrongHanzi: '我有二个中国朋友。',
        wrongPinyin: 'Wǒ yǒu èr gè Zhōngguó péngyou.',
        wrongLiteral: 'Dùng 二 trước lượng từ 个 khi đếm số lượng 2 người.',
        correctHanzi: '我有两个中国朋友。',
        correctPinyin: 'Wǒ yǒu liǎng gè Zhōngguó péngyou.',
        correctMeaning: 'Tôi có hai người bạn Trung Quốc.',
        reason: 'Đứng trực tiếp trước lượng từ đơn (个, 本, 点...) bắt buộc đổi thành 两.',
      },
      chunkedExamples: [
        {
          hanzi: '我们下午两点在公司见面。',
          pinyin: 'Wǒmen xiàwǔ liǎng diǎn zài gōngsī jiànmiàn.',
          meaning: 'Chiều nay 2 giờ chúng ta gặp nhau ở công ty.',
          chunks: [
            { hanzi: '我们', pinyin: 'Wǒmen', meaning: 'Chúng ta' },
            { hanzi: '下午两点', pinyin: 'xiàwǔ liǎng diǎn', meaning: '2 giờ chiều' },
            { hanzi: '在公司', pinyin: 'zài gōngsī', meaning: 'ở công ty' },
            { hanzi: '见面。', pinyin: 'jiànmiàn.', meaning: 'gặp mặt.' },
          ],
        },
        {
          hanzi: '这些东西一共二十二块。',
          pinyin: 'Zhèxiē dōngxi yígòng èrshí\'èr kuài.',
          meaning: 'Những đồ này tổng cộng 22 đồng.',
          chunks: [
            { hanzi: '这些东西', pinyin: 'Zhèxiē dōngxi', meaning: 'Những đồ này' },
            { hanzi: '一共', pinyin: 'yígòng', meaning: 'tổng cộng' },
            { hanzi: '二十二', pinyin: 'èrshí\'èr', meaning: 'hai mươi hai' },
            { hanzi: '块。', pinyin: 'kuài.', meaning: 'đồng (tệ).' },
          ],
        },
      ],
    },
  },

  // 9. g09_time_clock
  {
    rule: {
      id: 'g09_time_clock',
      index: 9,
      title: 'Cách nói Giờ giấc & Thời điểm (点 / 分 / 半 / 刻)',
      formula: '[Buổi trong ngày] + [Số giờ] + 点 + [Số phút] + 分 / 半 (30 phút) / 一刻 (15 phút)',
      explanation:
        'Tiếng Trung sắp xếp đơn vị thời gian từ lớn đến nhỏ (Buổi -> Giờ -> Phút), ngược với tiếng Việt ("7 giờ rưỡi sáng").',
      examples: [
        {
          hanzi: '现在是上午十点一刻。',
          pinyin: 'Xiànzài shì shàngwǔ shí diǎn yí kè.',
          meaning: 'Bây giờ là 10 giờ 15 phút sáng.',
        },
        {
          hanzi: '电影晚上八点半开始。',
          pinyin: 'Diànyǐng wǎnshang bā diǎn bàn kāishǐ.',
          meaning: 'Bộ phim bắt đầu lúc 8 giờ rưỡi tối.',
        },
      ],
      vietnameseMistake:
        'Cần tránh: 七点半早上我起床。(Đặt buổi ra sau giờ) → Chuẩn xác: 我每天早上七点半起床。(Tôi thức dậy lúc 7 giờ rưỡi sáng mỗi ngày).',
    },
    layer: {
      ruleId: 'g09_time_clock',
      formulaBlocks: [
        { text: 'Buổi (早上/上午/晚上)', tone: 'navy' },
        { text: '+', tone: 'operator' },
        { text: 'Số giờ + 点', tone: 'gold' },
        { text: '+', tone: 'operator' },
        { text: '分 / 半 / 一刻', tone: 'emerald' },
      ],
      mindsetNote:
        'Tiếng Trung sắp xếp đơn vị thời gian từ lớn đến nhỏ (Buổi -> Giờ -> Phút), ngược với tiếng Việt ("7 giờ rưỡi sáng").',
      trapComparison: {
        wrongHanzi: '七点半早上我起床。',
        wrongPinyin: 'Qī diǎn bàn zǎoshang wǒ qǐchuáng.',
        wrongLiteral: 'Đặt buổi (早上) ra sau giờ (七点半) giống tiếng Việt.',
        correctHanzi: '我每天早上七点半起床。',
        correctPinyin: 'Wǒ měitiān zǎoshang qī diǎn bàn qǐchuáng.',
        correctMeaning: 'Tôi thức dậy lúc 7 giờ rưỡi sáng mỗi ngày.',
        reason: 'Buổi (早上) bao trùm hơn nên luôn đứng trước Giờ (七点半).',
      },
      chunkedExamples: [
        {
          hanzi: '现在是上午十点一刻。',
          pinyin: 'Xiànzài shì shàngwǔ shí diǎn yí kè.',
          meaning: 'Bây giờ là 10 giờ 15 phút sáng.',
          chunks: [
            { hanzi: '现在是', pinyin: 'Xiànzài shì', meaning: 'Bây giờ là' },
            { hanzi: '上午', pinyin: 'shàngwǔ', meaning: 'buổi sáng' },
            { hanzi: '十点', pinyin: 'shí diǎn', meaning: '10 giờ' },
            { hanzi: '一刻。', pinyin: 'yí kè.', meaning: '15 phút (1 khắc).' },
          ],
        },
        {
          hanzi: '电影晚上八点半开始。',
          pinyin: 'Diànyǐng wǎnshang bā diǎn bàn kāishǐ.',
          meaning: 'Bộ phim bắt đầu lúc 8 giờ rưỡi tối.',
          chunks: [
            { hanzi: '电影', pinyin: 'Diànyǐng', meaning: 'Bộ phim' },
            { hanzi: '晚上', pinyin: 'wǎnshang', meaning: 'buổi tối' },
            { hanzi: '八点半', pinyin: 'bā diǎn bàn', meaning: '8 giờ rưỡi' },
            { hanzi: '开始。', pinyin: 'kāishǐ.', meaning: 'bắt đầu.' },
          ],
        },
      ],
    },
  },

  // 10. g10_dates
  {
    rule: {
      id: 'g10_dates',
      index: 10,
      title: 'Cách nói Ngày, Tháng, Năm & Thứ (Quy tắc từ lớn đến nhỏ)',
      formula: '[Năm] 年 + [Tháng] 月 + [Ngày] 号/日 + 星期 [Thứ]',
      explanation:
        'Mọi mốc thời gian trong tiếng Trung đều đi theo phễu ngược từ khung thời gian bao quát nhất (Năm) thu nhỏ dần về (Tháng -> Ngày -> Thứ -> Giờ).',
      examples: [
        {
          hanzi: '2026年12月16号是星期三。',
          pinyin: 'Èr líng èr liù nián shí\'èr yuè shíliù hào shì Xīngqīsān.',
          meaning: 'Ngày 16 tháng 12 năm 2026 là thứ Tư.',
        },
        {
          hanzi: '我的生日是九月八号。',
          pinyin: 'Wǒ de shēngrì shì jiǔ yuè bā hào.',
          meaning: 'Sinh nhật của tôi là ngày 8 tháng 9.',
        },
      ],
      vietnameseMistake:
        'Cần tránh: 今天是号十五月十二。(Xếp ngày trước tháng theo tiếng Việt) → Chuẩn xác: 今天是十二月十五号。(Hôm nay là ngày 15 tháng 12).',
    },
    layer: {
      ruleId: 'g10_dates',
      formulaBlocks: [
        { text: 'Năm 年', tone: 'navy' },
        { text: '+', tone: 'operator' },
        { text: 'Tháng 月', tone: 'gold' },
        { text: '+', tone: 'operator' },
        { text: 'Ngày 号/日', tone: 'emerald' },
        { text: '+', tone: 'operator' },
        { text: '星期 Thứ', tone: 'amber' },
      ],
      mindsetNote:
        'Mọi mốc thời gian trong tiếng Trung đều đi theo phễu ngược từ khung thời gian bao quát nhất (Năm) thu nhỏ dần về (Tháng -> Ngày -> Thứ -> Giờ).',
      trapComparison: {
        wrongHanzi: '今天是号十五月十二。',
        wrongPinyin: 'Jīntiān shì hào shíwǔ yuè shí\'èr.',
        wrongLiteral: 'Xếp Ngày trước Tháng giống cách nói tiếng Việt ("ngày 15 tháng 12").',
        correctHanzi: '今天是十二月十五号。',
        correctPinyin: 'Jīntiān shì shí\'èr yuè shíwǔ hào.',
        correctMeaning: 'Hôm nay là ngày 15 tháng 12.',
        reason: 'Số luôn đứng trước đơn vị và đơn vị lớn (月) đứng trước đơn vị nhỏ (号).',
      },
      chunkedExamples: [
        {
          hanzi: '2026年12月16号是星期三。',
          pinyin: 'Èr líng èr liù nián shí\'èr yuè shíliù hào shì Xīngqīsān.',
          meaning: 'Ngày 16 tháng 12 năm 2026 là thứ Tư.',
          chunks: [
            { hanzi: '2026年', pinyin: 'Èr líng èr liù nián', meaning: 'Năm 2026' },
            { hanzi: '12月', pinyin: 'shí\'èr yuè', meaning: 'tháng 12' },
            { hanzi: '16号', pinyin: 'shíliù hào', meaning: 'ngày 16' },
            { hanzi: '是星期三。', pinyin: 'shì Xīngqīsān.', meaning: 'là thứ Tư.' },
          ],
        },
        {
          hanzi: '我的生日是九月八号。',
          pinyin: 'Wǒ de shēngrì shì jiǔ yuè bā hào.',
          meaning: 'Sinh nhật của tôi là ngày 8 tháng 9.',
          chunks: [
            { hanzi: '我的生日', pinyin: 'Wǒ de shēngrì', meaning: 'Sinh nhật của tôi' },
            { hanzi: '是', pinyin: 'shì', meaning: 'là' },
            { hanzi: '九月', pinyin: 'jiǔ yuè', meaning: 'tháng 9' },
            { hanzi: '八号。', pinyin: 'bā hào.', meaning: 'ngày 8.' },
          ],
        },
      ],
    },
  },

  // 11. g11_word_order
  {
    rule: {
      id: 'g11_word_order',
      index: 11,
      title: 'Trật tự câu chuẩn: Chủ ngữ + Thời gian + Địa điểm (在) + Hành động',
      formula: '[Chủ ngữ] + [Thời gian] + 在 + [Địa điểm] + [Động từ] + [Tân ngữ]',
      explanation:
        'Tiếng Trung luôn dựng bối cảnh trước (Khi nào? Ở đâu?) rồi mới mô tả hành động xảy ra trong bối cảnh đó, ngược hoàn toàn với thói quen nói hành động trước của người Việt ("Tôi học tiếng Trung ở thư viện vào buổi chiều").',
      examples: [
        {
          hanzi: '同学们都在教室里等老师。',
          pinyin: 'Tóngxuémen dōu zài jiàoshì lǐ děng lǎoshī.',
          meaning: 'Các bạn học đều đang đợi thầy giáo ở trong phòng học.',
        },
        {
          hanzi: '他每天晚上在家上网学习。',
          pinyin: 'Tā měitiān wǎnshang zài jiā shàngwǎng xuéxí.',
          meaning: 'Mỗi tối anh ấy đều lên mạng học tập ở nhà.',
        },
      ],
      vietnameseMistake:
        'Cần tránh: 我学习汉语在图书馆下午。(Bê nguyên trật tự tiếng Việt) → Chuẩn xác: 我下午在图书馆学习汉语。(Buổi chiều tôi học tiếng Trung ở thư viện).',
    },
    layer: {
      ruleId: 'g11_word_order',
      formulaBlocks: [
        { text: 'Chủ ngữ', tone: 'navy' },
        { text: '+', tone: 'operator' },
        { text: 'Thời gian', tone: 'gold' },
        { text: '+', tone: 'operator' },
        { text: '在 + Địa điểm', tone: 'emerald' },
        { text: '+', tone: 'operator' },
        { text: 'Động từ + Tân ngữ', tone: 'amber' },
      ],
      mindsetNote:
        'Tiếng Trung luôn dựng bối cảnh trước (Khi nào? Ở đâu?) rồi mới mô tả hành động xảy ra trong bối cảnh đó, ngược hoàn toàn với thói quen nói hành động trước của người Việt ("Tôi học tiếng Trung ở thư viện vào buổi chiều").',
      trapComparison: {
        wrongHanzi: '我学习汉语在图书馆下午。',
        wrongPinyin: 'Wǒ xuéxí Hànyǔ zài túshūguǎn xiàwǔ.',
        wrongLiteral: 'Bê nguyên trật tự tiếng Việt ("Tôi học tiếng Trung ở thư viện buổi chiều").',
        correctHanzi: '我下午在图书馆学习汉语。',
        correctPinyin: 'Wǒ xiàwǔ zài túshūguǎn xuéxí Hànyǔ.',
        correctMeaning: 'Buổi chiều tôi học tiếng Trung ở thư viện.',
        reason: 'Đặt Thời gian (下午) và Địa điểm (在图书馆) chặn ngay trước động từ 学习.',
      },
      chunkedExamples: [
        {
          hanzi: '同学们都在教室里等老师。',
          pinyin: 'Tóngxuémen dōu zài jiàoshì lǐ děng lǎoshī.',
          meaning: 'Các bạn học đều đang đợi thầy giáo ở trong phòng học.',
          chunks: [
            { hanzi: '同学们', pinyin: 'Tóngxuémen', meaning: 'Các bạn học' },
            { hanzi: '都', pinyin: 'dōu', meaning: 'đều' },
            { hanzi: '在教室里', pinyin: 'zài jiàoshì lǐ', meaning: 'ở trong phòng học' },
            { hanzi: '等老师。', pinyin: 'děng lǎoshī.', meaning: 'đợi thầy giáo.' },
          ],
        },
        {
          hanzi: '他每天晚上在家上网学习。',
          pinyin: 'Tā měitiān wǎnshang zài jiā shàngwǎng xuéxí.',
          meaning: 'Mỗi tối anh ấy đều lên mạng học tập ở nhà.',
          chunks: [
            { hanzi: '他', pinyin: 'Tā', meaning: 'Anh ấy' },
            { hanzi: '每天晚上', pinyin: 'měitiān wǎnshang', meaning: 'mỗi buổi tối' },
            { hanzi: '在家', pinyin: 'zài jiā', meaning: 'ở nhà' },
            { hanzi: '上网学习。', pinyin: 'shàngwǎng xuéxí.', meaning: 'lên mạng học tập.' },
          ],
        },
      ],
    },
  },

  // 12. g12_xiang_yao
  {
    rule: {
      id: 'g12_xiang_yao',
      index: 12,
      title: 'Động từ năng nguyện 想 / 要 (xiǎng / yào) — Mong muốn & Dự định',
      formula: '[Chủ ngữ] + 想 / 要 + [Động từ] + [Tân ngữ] (Phủ định thường dùng: 不想)',
      explanation:
        '想 thiên về ý nghĩ, mong muốn nhẹ nhàng ("muốn/nhớ"); 要 biểu thị ý chí quyết tâm cao hoặc yêu cầu trực tiếp ("muốn/cần/phải"). Khi phủ định lời mời hoặc nói không muốn làm gì, dùng 不想 sẽ lịch sự hơn 不要 (vì 不要 mang nghĩa "đừng").',
      examples: [
        {
          hanzi: '我明年想去中国旅游。',
          pinyin: 'Wǒ míngnián xiǎng qù Zhōngguó lǚyóu.',
          meaning: 'Năm sau tôi muốn đi Trung Quốc du lịch.',
        },
        {
          hanzi: '我要买两张去北京的火车票。',
          pinyin: 'Wǒ yào mǎi liǎng zhāng qù Běijīng de huǒchēpiào.',
          meaning: 'Tôi cần mua hai vé tàu hỏa đi Bắc Kinh.',
        },
      ],
      vietnameseMistake:
        'Cần tránh: 我不要去，我太累了。(Dùng 不要 dễ gây cảm giác gắt gỏng) → Chuẩn xác: 我不想去，我今天有点儿累。(Tôi không muốn đi, hôm nay tôi hơi mệt).',
    },
    layer: {
      ruleId: 'g12_xiang_yao',
      formulaBlocks: [
        { text: 'Chủ ngữ', tone: 'navy' },
        { text: '+', tone: 'operator' },
        { text: '想 / 要 / 不想', tone: 'gold' },
        { text: '+', tone: 'operator' },
        { text: 'Động từ + Tân ngữ', tone: 'emerald' },
      ],
      mindsetNote:
        '想 thiên về ý nghĩ, mong muốn nhẹ nhàng ("muốn/nhớ"); 要 biểu thị ý chí quyết tâm cao hoặc yêu cầu trực tiếp ("muốn/cần/phải"). Khi phủ định lời mời hoặc nói không muốn làm gì, dùng 不想 sẽ lịch sự hơn 不要 (vì 不要 mang nghĩa "đừng").',
      trapComparison: {
        wrongHanzi: '我不要去，我太累了。',
        wrongPinyin: 'Wǒ bú yào qù, wǒ tài lèi le.',
        wrongLiteral: 'Dùng 不要 ("Tôi không cần/đừng đi") khiến người nghe cảm thấy gắt gỏng.',
        correctHanzi: '我不想去，我今天有点儿累。',
        correctPinyin: 'Wǒ bù xiǎng qù, wǒ jīntiān yǒudiǎnr lèi.',
        correctMeaning: 'Tôi không muốn đi, hôm nay tôi hơi mệt.',
        reason: 'Khi từ chối nhẹ nhàng hãy dùng 不想 thay cho 不要.',
      },
      chunkedExamples: [
        {
          hanzi: '我明年想去中国旅游。',
          pinyin: 'Wǒ míngnián xiǎng qù Zhōngguó lǚyóu.',
          meaning: 'Năm sau tôi muốn đi Trung Quốc du lịch.',
          chunks: [
            { hanzi: '我', pinyin: 'Wǒ', meaning: 'Tôi' },
            { hanzi: '明年', pinyin: 'míngnián', meaning: 'năm sau' },
            { hanzi: '想去', pinyin: 'xiǎng qù', meaning: 'muốn đi' },
            { hanzi: '中国旅游。', pinyin: 'Zhōngguó lǚyóu.', meaning: 'Trung Quốc du lịch.' },
          ],
        },
        {
          hanzi: '我要买两张去北京的火车票。',
          pinyin: 'Wǒ yào mǎi liǎng zhāng qù Běijīng de huǒchēpiào.',
          meaning: 'Tôi cần mua hai vé tàu hỏa đi Bắc Kinh.',
          chunks: [
            { hanzi: '我要买', pinyin: 'Wǒ yào mǎi', meaning: 'Tôi cần mua' },
            { hanzi: '两张', pinyin: 'liǎng zhāng', meaning: 'hai tấm' },
            { hanzi: '去北京的', pinyin: 'qù Běijīng de', meaning: 'đi Bắc Kinh' },
            { hanzi: '火车票。', pinyin: 'huǒchēpiào.', meaning: 'vé tàu hỏa.' },
          ],
        },
      ],
    },
  },

  // 13. g13_hui_neng_keyi
  {
    rule: {
      id: 'g13_hui_neng_keyi',
      index: 13,
      title: 'Động từ năng nguyện 会 / 能 / 可以 (huì / néng / kěyǐ)',
      formula: '[Chủ ngữ] + 会 / 能 / 可以 + [Động từ] + [Tân ngữ]',
      explanation:
        'Cả 3 từ đều có thể dịch là "biết/có thể", nhưng khác nhau về bản chất: 会 là kỹ năng phải học mới biết (nói tiếng Trung, lái xe); 能 là khả năng thực tế hoặc điều kiện cho phép; 可以 dùng để xin phép hoặc cho phép.',
      examples: [
        {
          hanzi: '我会说汉语，也会写汉字。',
          pinyin: 'Wǒ huì shuō Hànyǔ, yě huì xiě Hànzì.',
          meaning: 'Tôi biết nói tiếng Hán, cũng biết viết chữ Hán.',
        },
        {
          hanzi: '明天我有时间，能帮你一起准备。',
          pinyin: 'Míngtiān wǒ yǒu shíjiān, néng bāng nǐ yìqǐ zhǔnbèi.',
          meaning: 'Ngày mai tôi có thời gian, có thể giúp bạn cùng chuẩn bị.',
        },
      ],
      vietnameseMistake:
        'Cần tránh: 我会坐在这里吗？(Dùng 会 để xin phép) → Chuẩn xác: 我可以坐在这里吗？(Tôi có thể ngồi ở đây được không?).',
    },
    layer: {
      ruleId: 'g13_hui_neng_keyi',
      formulaBlocks: [
        { text: 'Chủ ngữ', tone: 'navy' },
        { text: '+', tone: 'operator' },
        { text: '会 (Kỹ năng) / 能 (Khả năng) / 可以 (Xin phép)', tone: 'gold' },
        { text: '+', tone: 'operator' },
        { text: 'Động từ + Tân ngữ', tone: 'emerald' },
      ],
      mindsetNote:
        'Cả 3 từ đều có thể dịch là "biết/có thể", nhưng khác nhau về bản chất: 会 là kỹ năng phải học mới biết (nói tiếng Trung, lái xe); 能 là khả năng thực tế hoặc điều kiện cho phép; 可以 dùng để xin phép hoặc cho phép.',
      trapComparison: {
        wrongHanzi: '我会坐在这里吗？',
        wrongPinyin: 'Wǒ huì zuò zài zhèlǐ ma?',
        wrongLiteral: 'Dùng 会 (kỹ năng học được) để xin phép ngồi.',
        correctHanzi: '我可以坐在这里吗？',
        correctPinyin: 'Wǒ kěyǐ zuò zài zhèlǐ ma?',
        correctMeaning: 'Tôi có thể ngồi ở đây được không?',
        reason: 'Hành động xin phép / cho phép bắt buộc dùng 可以 (hoặc 能), không dùng 会.',
      },
      chunkedExamples: [
        {
          hanzi: '我会说汉语，也会写汉字。',
          pinyin: 'Wǒ huì shuō Hànyǔ, yě huì xiě Hànzì.',
          meaning: 'Tôi biết nói tiếng Hán, cũng biết viết chữ Hán.',
          chunks: [
            { hanzi: '我会', pinyin: 'Wǒ huì', meaning: 'Tôi biết' },
            { hanzi: '说汉语，', pinyin: 'shuō Hànyǔ,', meaning: 'nói tiếng Hán,' },
            { hanzi: '也会', pinyin: 'yě huì', meaning: 'cũng biết' },
            { hanzi: '写汉字。', pinyin: 'xiě Hànzì.', meaning: 'viết chữ Hán.' },
          ],
        },
        {
          hanzi: '明天我有时间，能帮你一起准备。',
          pinyin: 'Míngtiān wǒ yǒu shíjiān, néng bāng nǐ yìqǐ zhǔnbèi.',
          meaning: 'Ngày mai tôi có thời gian, có thể giúp bạn cùng chuẩn bị.',
          chunks: [
            { hanzi: '明天', pinyin: 'Míngtiān', meaning: 'Ngày mai' },
            { hanzi: '我有时间，', pinyin: 'wǒ yǒu shíjiān,', meaning: 'tôi có thời gian,' },
            { hanzi: '能帮你', pinyin: 'néng bāng nǐ', meaning: 'có thể giúp bạn' },
            { hanzi: '一起准备。', pinyin: 'yìqǐ zhǔnbèi.', meaning: 'cùng chuẩn bị.' },
          ],
        },
      ],
    },
  },
];
