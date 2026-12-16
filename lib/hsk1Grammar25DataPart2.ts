import type { FullGrammar25Item } from '@/lib/hsk1Grammar25DataPart1';

export const HSK1_GRAMMAR_25_PART2: readonly FullGrammar25Item[] = [
  // 14. g14_zhengzai
  {
    rule: {
      id: 'g14_zhengzai',
      index: 14,
      title: 'Hành động đang diễn ra: 正在 + Động từ + Tân ngữ + 呢',
      formula: '[Chủ ngữ] + 正在 / 在 + [Động từ] + [Tân ngữ] + 呢',
      explanation:
        'Kết hợp phó từ 正在 trước động từ và trợ từ ngữ khí 呢 ở cuối câu giúp nhấn mạnh hành động đang diễn ra ngay tại thời điểm nói.',
      examples: [
        {
          hanzi: '服务员正在打扫房间呢。',
          pinyin: 'Fúwùyuán zhèngzài dǎsǎo fángjiān ne.',
          meaning: 'Nhân viên phục vụ đang dọn dẹp phòng đấy.',
        },
        {
          hanzi: '妈妈正在厨房做晚饭呢。',
          pinyin: 'Māma zhèngzài chúfáng zuò wǎnfàn ne.',
          meaning: 'Mẹ đang nấu bữa tối trong bếp.',
        },
      ],
      vietnameseMistake:
        'Cần tránh: 他房间里练习正在发音。(Đặt 正在 sau động từ) → Chuẩn xác: 他正在房间里练习发音呢。(Anh ấy đang luyện phát âm ở trong phòng đấy).',
    },
    layer: {
      ruleId: 'g14_zhengzai',
      formulaBlocks: [
        { text: 'Chủ ngữ', tone: 'navy' },
        { text: '+', tone: 'operator' },
        { text: '正在 / 在', tone: 'gold' },
        { text: '+', tone: 'operator' },
        { text: 'Động từ + Tân ngữ', tone: 'emerald' },
        { text: '+', tone: 'operator' },
        { text: '呢', tone: 'amber' },
      ],
      mindsetNote:
        'Kết hợp phó từ 正在 trước động từ và trợ từ ngữ khí 呢 ở cuối câu giúp nhấn mạnh hành động đang diễn ra ngay tại thời điểm nói.',
      trapComparison: {
        wrongHanzi: '他房间里练习正在发音。',
        wrongPinyin: 'Tā fángjiān lǐ liànxí zhèngzài fāyīn.',
        wrongLiteral: 'Đặt 正在 sau động từ 练习 và thiếu giới từ 在 trước nơi chốn.',
        correctHanzi: '他正在房间里练习发音呢。',
        correctPinyin: 'Tā zhèngzài fángjiān lǐ liànxí fāyīn ne.',
        correctMeaning: 'Anh ấy đang luyện phát âm ở trong phòng đấy.',
        reason: '正在 luôn đứng trước cụm địa điểm + động từ, và có thể thêm 呢 ở cuối câu.',
      },
      chunkedExamples: [
        {
          hanzi: '服务员正在打扫房间呢。',
          pinyin: 'Fúwùyuán zhèngzài dǎsǎo fángjiān ne.',
          meaning: 'Nhân viên phục vụ đang dọn dẹp phòng đấy.',
          chunks: [
            { hanzi: '服务员', pinyin: 'Fúwùyuán', meaning: 'Nhân viên phục vụ' },
            { hanzi: '正在', pinyin: 'zhèngzài', meaning: 'đang' },
            { hanzi: '打扫房间', pinyin: 'dǎsǎo fángjiān', meaning: 'dọn dẹp phòng' },
            { hanzi: '呢。', pinyin: 'ne.', meaning: 'đấy.' },
          ],
        },
        {
          hanzi: '妈妈正在厨房做晚饭呢。',
          pinyin: 'Māma zhèngzài chúfáng zuò wǎnfàn ne.',
          meaning: 'Mẹ đang nấu bữa tối trong bếp.',
          chunks: [
            { hanzi: '妈妈', pinyin: 'Māma', meaning: 'Mẹ' },
            { hanzi: '正在', pinyin: 'zhèngzài', meaning: 'đang' },
            { hanzi: '厨房', pinyin: 'chúfáng', meaning: 'trong bếp' },
            { hanzi: '做晚饭呢。', pinyin: 'zuò wǎnfàn ne.', meaning: 'nấu bữa tối.' },
          ],
        },
      ],
    },
  },

  // 15. g15_le
  {
    rule: {
      id: 'g15_le',
      index: 15,
      title: 'Trợ từ ngữ khí 了 (le) — Hoàn thành hành động & Thay đổi trạng thái',
      formula: '[Chủ ngữ] + [Động từ] + 了 + [Số lượng/Tân ngữ] hoặc [Câu] + 了',
      explanation:
        '了 không đơn thuần là thì quá khứ mà biểu thị một hành động đã hoàn tất (hoặc sắp hoàn tất trước hành động khác) hoặc một trạng thái mới xuất hiện (ví dụ: Trời mưa rồi 下雨了).',
      examples: [
        {
          hanzi: '今天的作业我已经做完了。',
          pinyin: 'Jīntiān de zuòyè wǒ yǐjīng zuò wán le.',
          meaning: 'Bài tập hôm nay tôi đã làm xong rồi.',
        },
        {
          hanzi: '下雨了，我们快回房间吧！',
          pinyin: 'Xià yǔ le, wǒmen kuài huí fángjiān ba!',
          meaning: 'Trời mưa rồi, chúng ta mau về phòng thôi!',
        },
      ],
      vietnameseMistake:
        'Cần tránh: 昨天我没有去了学校。(Dùng chung 了 với phủ định 没有) → Chuẩn xác: 昨天我没有去学校。(Hôm qua tôi không đi học — đã dùng 没有 thì bỏ 了).',
    },
    layer: {
      ruleId: 'g15_le',
      formulaBlocks: [
        { text: 'Động từ + 了 + Số lượng/Tân ngữ', tone: 'navy' },
        { text: '|', tone: 'operator' },
        { text: 'Cuối câu + 了 (Trạng thái mới)', tone: 'gold' },
      ],
      mindsetNote:
        '了 không đơn thuần là thì quá khứ mà biểu thị một hành động đã hoàn tất (hoặc sắp hoàn tất trước hành động khác) hoặc một trạng thái mới xuất hiện (ví dụ: Trời mưa rồi 下雨了).',
      trapComparison: {
        wrongHanzi: '昨天我没有去了学校。',
        wrongPinyin: 'Zuótiān wǒ méiyǒu qù le xuéxiào.',
        wrongLiteral: 'Giữ lại trợ từ hoàn thành 了 dù câu đang dùng phủ định 没有.',
        correctHanzi: '昨天我没有去学校。',
        correctPinyin: 'Zuótiān wǒ méiyǒu qù xuéxiào.',
        correctMeaning: 'Hôm qua tôi không đi học.',
        reason: 'Đã dùng phủ định quá khứ 没有 (hoặc 没) thì bắt buộc phải bỏ chữ 了.',
      },
      chunkedExamples: [
        {
          hanzi: '今天的作业我已经做完了。',
          pinyin: 'Jīntiān de zuòyè wǒ yǐjīng zuò wán le.',
          meaning: 'Bài tập hôm nay tôi đã làm xong rồi.',
          chunks: [
            { hanzi: '今天的作业', pinyin: 'Jīntiān de zuòyè', meaning: 'Bài tập hôm nay' },
            { hanzi: '我', pinyin: 'wǒ', meaning: 'tôi' },
            { hanzi: '已经', pinyin: 'yǐjīng', meaning: 'đã' },
            { hanzi: '做完了。', pinyin: 'zuò wán le.', meaning: 'làm xong rồi.' },
          ],
        },
        {
          hanzi: '下雨了，我们快回房间吧！',
          pinyin: 'Xià yǔ le, wǒmen kuài huí fángjiān ba!',
          meaning: 'Trời mưa rồi, chúng ta mau về phòng thôi!',
          chunks: [
            { hanzi: '下雨了，', pinyin: 'Xià yǔ le,', meaning: 'Trời mưa rồi,' },
            { hanzi: '我们', pinyin: 'wǒmen', meaning: 'chúng ta' },
            { hanzi: '快回房间', pinyin: 'kuài huí fángjiān', meaning: 'mau về phòng' },
            { hanzi: '吧！', pinyin: 'ba!', meaning: 'thôi!' },
          ],
        },
      ],
    },
  },

  // 16. g16_affirmative_negative
  {
    rule: {
      id: 'g16_affirmative_negative',
      index: 16,
      title: 'Câu hỏi chính phản (V 不 V / A 不 A)',
      formula: '[Chủ ngữ] + [Động từ / Tính từ] + 不 + [Động từ / Tính từ] + [Tân ngữ]?',
      explanation:
        'Ghép liền dạng khẳng định và phủ định của động từ/tính từ để tạo thành câu hỏi lựa chọn trực tiếp. Vì bản thân cụm V 不 V đã mang nghĩa nghi vấn nên cuối câu tuyệt đối không thêm 吗.',
      examples: [
        {
          hanzi: '黑板上的字你看得清楚不清楚？',
          pinyin: 'Hēibǎn shàng de zì nǐ kàn de qīngchu bù qīngchu?',
          meaning: 'Chữ trên bảng đen bạn nhìn có rõ không?',
        },
        {
          hanzi: '这家饭馆的菜好吃不好吃？',
          pinyin: 'Zhè jiā fànguǎn de cài hǎochī bù hǎochī?',
          meaning: 'Món ăn của quán này có ngon không?',
        },
      ],
      vietnameseMistake:
        'Cần tránh: 你明天去不去北京吗？(Dùng thừa 吗 cuối câu chính phản) → Chuẩn xác: 你明天去不去北京？(Ngày mai bạn có đi Bắc Kinh không?).',
    },
    layer: {
      ruleId: 'g16_affirmative_negative',
      formulaBlocks: [
        { text: 'Chủ ngữ', tone: 'navy' },
        { text: '+', tone: 'operator' },
        { text: 'V / Adj', tone: 'emerald' },
        { text: '+', tone: 'operator' },
        { text: '不', tone: 'gold' },
        { text: '+', tone: 'operator' },
        { text: 'V / Adj', tone: 'emerald' },
        { text: '+', tone: 'operator' },
        { text: 'Tân ngữ ? (Không 吗)', tone: 'amber' },
      ],
      mindsetNote:
        'Ghép liền dạng khẳng định và phủ định của động từ/tính từ để tạo thành câu hỏi lựa chọn trực tiếp. Vì bản thân cụm V 不 V đã mang nghĩa nghi vấn nên cuối câu tuyệt đối không thêm 吗.',
      trapComparison: {
        wrongHanzi: '你明天去不去北京吗？',
        wrongPinyin: 'Nǐ míngtiān qù bu qù Běijīng ma?',
        wrongLiteral: 'Vừa dùng dạng chính phản 去不去 lại vừa thêm 吗 ở cuối câu.',
        correctHanzi: '你明天去不去北京？',
        correctPinyin: 'Nǐ míngtiān qù bu qù Běijīng?',
        correctMeaning: 'Ngày mai bạn có đi Bắc Kinh không?',
        reason: 'Đã dùng cấu trúc chính phản (V不V / A不A) thì phải bỏ 吗 ở cuối.',
      },
      chunkedExamples: [
        {
          hanzi: '黑板上的字你看得清楚不清楚？',
          pinyin: 'Hēibǎn shàng de zì nǐ kàn de qīngchu bù qīngchu?',
          meaning: 'Chữ trên bảng đen bạn nhìn có rõ không?',
          chunks: [
            { hanzi: '黑板上的字', pinyin: 'Hēibǎn shàng de zì', meaning: 'Chữ trên bảng đen' },
            { hanzi: '你看得', pinyin: 'nǐ kàn de', meaning: 'bạn nhìn có' },
            { hanzi: '清楚不清楚？', pinyin: 'qīngchu bù qīngchu?', meaning: 'rõ không?' },
          ],
        },
        {
          hanzi: '这家饭馆的菜好吃不好吃？',
          pinyin: 'Zhè jiā fànguǎn de cài hǎochī bù hǎochī?',
          meaning: 'Món ăn của quán này có ngon không?',
          chunks: [
            { hanzi: '这家饭馆的', pinyin: 'Zhè jiā fànguǎn de', meaning: 'Của quán ăn này' },
            { hanzi: '菜', pinyin: 'cài', meaning: 'món ăn' },
            { hanzi: '好吃不好吃？', pinyin: 'hǎochī bù hǎochī?', meaning: 'có ngon không?' },
          ],
        },
      ],
    },
  },

  // 17. g17_tai_le
  {
    rule: {
      id: 'g17_tai_le',
      index: 17,
      title: 'Cấu trúc cảm thán: 太 + Tính từ + 了 (tài... le)',
      formula: '[Chủ ngữ] + 太 + [Tính từ / Động từ tâm lý] + 了!',
      explanation:
        'Cặp khung 太... 了 dùng để cảm thán mức độ cao ("quá... rồi", "thật là..."), thường đi kèm 了 ở cuối câu để câu nói mềm mại và tự nhiên.',
      examples: [
        {
          hanzi: '你汉语说得太好了！',
          pinyin: 'Nǐ Hànyǔ shuō de tài hǎo le!',
          meaning: 'Bạn nói tiếng Hán giỏi quá!',
        },
        {
          hanzi: '太谢谢你了，帮了我一个大忙！',
          pinyin: 'Tài xièxie nǐ le, bāng le wǒ yí gè dà máng!',
          meaning: 'Cảm ơn bạn quá, đã giúp tôi một việc lớn!',
        },
      ],
      vietnameseMistake:
        'Cần tránh: 今天天气太热 (thiếu 了 ở cuối câu cảm thán hoàn chỉnh) → Chuẩn xác: 今天天气太热了！(Thời tiết hôm nay nóng quá đi mất!).',
    },
    layer: {
      ruleId: 'g17_tai_le',
      formulaBlocks: [
        { text: 'Chủ ngữ', tone: 'navy' },
        { text: '+', tone: 'operator' },
        { text: '太', tone: 'gold' },
        { text: '+', tone: 'operator' },
        { text: 'Tính từ / Động từ tâm lý', tone: 'emerald' },
        { text: '+', tone: 'operator' },
        { text: '了 ！', tone: 'gold' },
      ],
      mindsetNote:
        'Cặp khung 太... 了 dùng để cảm thán mức độ cao ("quá... rồi", "thật là..."), thường đi kèm 了 ở cuối câu để câu nói mềm mại và tự nhiên.',
      trapComparison: {
        wrongHanzi: '今天天气太热！',
        wrongPinyin: 'Jīntiān tiānqì tài rè!',
        wrongLiteral: 'Nói cộc thiếu trợ từ ngữ khí 了 trong câu cảm thán khẳng định.',
        correctHanzi: '今天天气太热了！',
        correctPinyin: 'Jīntiān tiānqì tài rè le!',
        correctMeaning: 'Thời tiết hôm nay nóng quá đi mất!',
        reason: 'Trong câu cảm thán khẳng định, 太 và 了 luôn đi thành cặp ôm lấy tính từ.',
      },
      chunkedExamples: [
        {
          hanzi: '你汉语说得太好了！',
          pinyin: 'Nǐ Hànyǔ shuō de tài hǎo le!',
          meaning: 'Bạn nói tiếng Hán giỏi quá!',
          chunks: [
            { hanzi: '你', pinyin: 'Nǐ', meaning: 'Bạn' },
            { hanzi: '汉语说得', pinyin: 'Hànyǔ shuō de', meaning: 'nói tiếng Hán' },
            { hanzi: '太好了！', pinyin: 'tài hǎo le!', meaning: 'giỏi quá rồi!' },
          ],
        },
        {
          hanzi: '太谢谢你了，帮了我一个大忙！',
          pinyin: 'Tài xièxie nǐ le, bāng le wǒ yí gè dà máng!',
          meaning: 'Cảm ơn bạn quá, đã giúp tôi một việc lớn!',
          chunks: [
            { hanzi: '太谢谢你了，', pinyin: 'Tài xièxie nǐ le,', meaning: 'Cảm ơn bạn quá,' },
            { hanzi: '帮了我', pinyin: 'bāng le wǒ', meaning: 'đã giúp tôi' },
            { hanzi: '一个大忙！', pinyin: 'yí gè dà máng!', meaning: 'một việc lớn!' },
          ],
        },
      ],
    },
  },

  // 18. g18_yidianr_youdianr
  {
    rule: {
      id: 'g18_yidianr_youdianr',
      index: 18,
      title: 'Phân biệt 一点儿 (yìdiǎnr) và 有点儿 (yǒudiǎnr)',
      formula: '[Động từ] + 一点儿 + [Danh từ]  vs  有点儿 + [Tính từ]',
      explanation:
        '一点儿 đứng sau động từ để chỉ số lượng ít ("một chút gì đó"); còn 有点儿 đứng trước tính từ để diễn tả cảm giác hơi không như ý hoặc phàn nàn nhẹ ("hơi... một chút").',
      examples: [
        {
          hanzi: '我不吃辣，请少放一点儿辣椒。',
          pinyin: 'Wǒ bù chī là, qǐng shǎo fàng yìdiǎnr làjiāo.',
          meaning: 'Tôi không ăn cay, làm ơn cho ít ớt một chút.',
        },
        {
          hanzi: '老师说得太快，我有点儿听不懂。',
          pinyin: 'Lǎoshī shuō de tài kuài, wǒ yǒudiǎnr tīng bù dǒng.',
          meaning: 'Thầy nói nhanh quá, tôi hơi nghe không hiểu.',
        },
      ],
      vietnameseMistake:
        'Cần tránh: 这件衣服一点儿贵。(Dùng 一点儿 trước tính từ) → Chuẩn xác: 这件衣服有点儿贵，能便宜一点儿吗？(Bộ quần áo này hơi đắt một chút, có thể rẻ hơn một chút không?).',
    },
    layer: {
      ruleId: 'g18_yidianr_youdianr',
      formulaBlocks: [
        { text: 'Động từ + 一点儿 + Danh từ', tone: 'navy' },
        { text: 'vs', tone: 'operator' },
        { text: '有点儿 + Tính từ (Hơi...)', tone: 'gold' },
      ],
      mindsetNote:
        '一点儿 đứng sau động từ để chỉ số lượng ít ("một chút gì đó"); còn 有点儿 đứng trước tính từ để diễn tả cảm giác hơi không như ý hoặc phàn nàn nhẹ ("hơi... một chút").',
      trapComparison: {
        wrongHanzi: '这件衣服一点儿贵。',
        wrongPinyin: 'Zhè jiàn yīfu yìdiǎnr guì.',
        wrongLiteral: 'Đặt 一点儿 ngay trước tính từ 贵.',
        correctHanzi: '这件衣服有点儿贵，能便宜一点儿吗？',
        correctPinyin: 'Zhè jiàn yīfu yǒudiǎnr guì, néng piányi yìdiǎnr ma?',
        correctMeaning: 'Bộ quần áo này hơi đắt một chút, có thể rẻ hơn một chút không?',
        reason: 'Trước tính từ chê nhẹ phải dùng 有点儿 (有点儿贵); sau tính từ/động từ dùng 一点儿 (便宜一点儿).',
      },
      chunkedExamples: [
        {
          hanzi: '我不吃辣，请少放一点儿辣椒。',
          pinyin: 'Wǒ bù chī là, qǐng shǎo fàng yìdiǎnr làjiāo.',
          meaning: 'Tôi không ăn cay, làm ơn cho ít ớt một chút.',
          chunks: [
            { hanzi: '我不吃辣，', pinyin: 'Wǒ bù chī là,', meaning: 'Tôi không ăn cay,' },
            { hanzi: '请少放', pinyin: 'qǐng shǎo fàng', meaning: 'làm ơn cho ít' },
            { hanzi: '一点儿', pinyin: 'yìdiǎnr', meaning: 'một chút' },
            { hanzi: '辣椒。', pinyin: 'làjiāo.', meaning: 'ớt.' },
          ],
        },
        {
          hanzi: '老师说得太快，我有点儿听不懂。',
          pinyin: 'Lǎoshī shuō de tài kuài, wǒ yǒudiǎnr tīng bù dǒng.',
          meaning: 'Thầy nói nhanh quá, tôi hơi nghe không hiểu.',
          chunks: [
            { hanzi: '老师说得太快，', pinyin: 'Lǎoshī shuō de tài kuài,', meaning: 'Thầy nói nhanh quá,' },
            { hanzi: '我', pinyin: 'wǒ', meaning: 'tôi' },
            { hanzi: '有点儿', pinyin: 'yǒudiǎnr', meaning: 'hơi' },
            { hanzi: '听不懂。', pinyin: 'tīng bù dǒng.', meaning: 'nghe không hiểu.' },
          ],
        },
      ],
    },
  },

  // 19. g19_separable_verbs
  {
    rule: {
      id: 'g19_separable_verbs',
      index: 19,
      title: 'Động từ ly hợp (帮忙 / 上网 / 吃饭 / 睡觉)',
      formula: '[Động từ âm tiết 1] + [Tân ngữ người / Số lượng] + [Âm tiết 2]',
      explanation:
        'Nhiều động từ 2 âm tiết tiếng Trung thực chất là cấu trúc Động từ + Tân ngữ gắn liền. Vì bản thân nó đã mang sẵn tân ngữ nên không được đặt thêm người nhận trực tiếp phía sau mà phải tách đôi để chèn vào giữa.',
      examples: [
        {
          hanzi: '我每天晚上睡八个小时觉。',
          pinyin: 'Wǒ měitiān wǎnshang shuì bā gè xiǎoshí jiào.',
          meaning: 'Mỗi tối tôi ngủ 8 tiếng đồng hồ.',
        },
        {
          hanzi: '我先给大家介绍一下我自己。',
          pinyin: 'Wǒ xiān gěi dàjiā jièshào yíxià wǒ zìjǐ.',
          meaning: 'Trước tiên tôi xin giới thiệu một chút về bản thân với mọi người.',
        },
      ],
      vietnameseMistake:
        'Cần tránh: 请你帮忙我。(Đặt tân ngữ 我 sau cả cụm 帮忙) → Chuẩn xác: 请你帮我一个忙。(Làm ơn giúp tôi một việc).',
    },
    layer: {
      ruleId: 'g19_separable_verbs',
      formulaBlocks: [
        { text: 'Âm tiết 1 (帮 / 睡 / 吃)', tone: 'navy' },
        { text: '+', tone: 'operator' },
        { text: 'Người / Thời lượng / Số lượng', tone: 'gold' },
        { text: '+', tone: 'operator' },
        { text: 'Âm tiết 2 (忙 / 觉 / 饭)', tone: 'emerald' },
      ],
      mindsetNote:
        'Nhiều động từ 2 âm tiết tiếng Trung thực chất là cấu trúc Động từ + Tân ngữ gắn liền. Vì bản thân nó đã mang sẵn tân ngữ nên không được đặt thêm người nhận trực tiếp phía sau mà phải tách đôi để chèn vào giữa.',
      trapComparison: {
        wrongHanzi: '请你帮忙我。',
        wrongPinyin: 'Qǐng nǐ bāngmáng wǒ.',
        wrongLiteral: 'Đặt tân ngữ 我 ngay sau động từ ly hợp 帮忙.',
        correctHanzi: '请你帮我一个忙。',
        correctPinyin: 'Qǐng nǐ bāng wǒ yí gè máng.',
        correctMeaning: 'Làm ơn giúp tôi một việc.',
        reason: 'Tách đôi 帮忙 ra để chèn tân ngữ (我) và lượng từ (一个) vào giữa.',
      },
      chunkedExamples: [
        {
          hanzi: '我每天晚上睡八个小时觉。',
          pinyin: 'Wǒ měitiān wǎnshang shuì bā gè xiǎoshí jiào.',
          meaning: 'Mỗi tối tôi ngủ 8 tiếng đồng hồ.',
          chunks: [
            { hanzi: '我每天晚上', pinyin: 'Wǒ měitiān wǎnshang', meaning: 'Mỗi tối tôi' },
            { hanzi: '睡', pinyin: 'shuì', meaning: 'ngủ' },
            { hanzi: '八个小时', pinyin: 'bā gè xiǎoshí', meaning: '8 tiếng đồng hồ' },
            { hanzi: '觉。', pinyin: 'jiào.', meaning: '(giấc ngủ).' },
          ],
        },
        {
          hanzi: '我先给大家介绍一下我自己。',
          pinyin: 'Wǒ xiān gěi dàjiā jièshào yíxià wǒ zìjǐ.',
          meaning: 'Trước tiên tôi xin giới thiệu một chút về bản thân với mọi người.',
          chunks: [
            { hanzi: '我先', pinyin: 'Wǒ xiān', meaning: 'Trước tiên tôi' },
            { hanzi: '给大家', pinyin: 'gěi dàjiā', meaning: 'cho mọi người' },
            { hanzi: '介绍一下', pinyin: 'jièshào yíxià', meaning: 'giới thiệu một chút' },
            { hanzi: '我自己。', pinyin: 'wǒ zìjǐ.', meaning: 'bản thân tôi.' },
          ],
        },
      ],
    },
  },

  // 20. g20_location_words
  {
    rule: {
      id: 'g20_location_words',
      index: 20,
      title: 'Phương vị từ với 在 (上 / 下 / 里 / 外 / 前面 / 后面 / 左边 / 右边)',
      formula: '[Sự vật A] + 在 + [Sự vật B] + [Phương vị từ]',
      explanation:
        'Khác với tiếng Việt ("ở trên bàn"), tiếng Trung đặt vật làm mốc trước rồi mới đặt từ chỉ vị trí phía sau (Bàn + trên = 桌子上).',
      examples: [
        {
          hanzi: '地铁站在医院的前面。',
          pinyin: 'Dìtiězhàn zài yīyuàn de qiánmiàn.',
          meaning: 'Trạm tàu điện ngầm ở phía trước bệnh viện.',
        },
        {
          hanzi: '图书馆在学校右边。',
          pinyin: 'Túshūguǎn zài xuéxiào yòubiān.',
          meaning: 'Thư viện ở bên phải trường học.',
        },
      ],
      vietnameseMistake:
        'Cần tránh: 手机在上面桌子。(Đặt từ chỉ vị trí trước danh từ mốc) → Chuẩn xác: 手机在桌子上，电脑在书包里。(Điện thoại ở trên bàn, máy tính ở trong cặp sách).',
    },
    layer: {
      ruleId: 'g20_location_words',
      formulaBlocks: [
        { text: 'Sự vật A', tone: 'navy' },
        { text: '+', tone: 'operator' },
        { text: '在', tone: 'gold' },
        { text: '+', tone: 'operator' },
        { text: 'Sự vật B (Mốc)', tone: 'emerald' },
        { text: '+', tone: 'operator' },
        { text: '上 / 下 / 里 / 前面 / 右边', tone: 'amber' },
      ],
      mindsetNote:
        'Khác với tiếng Việt ("ở trên bàn"), tiếng Trung đặt vật làm mốc trước rồi mới đặt từ chỉ vị trí phía sau (Bàn + trên = 桌子上).',
      trapComparison: {
        wrongHanzi: '手机在上面桌子。',
        wrongPinyin: 'Shǒujī zài shàngmiàn zhuōzi.',
        wrongLiteral: 'Đặt phương vị từ 上面 trước danh từ mốc 桌子.',
        correctHanzi: '手机在桌子上，电脑在书包里。',
        correctPinyin: 'Shǒujī zài zhuōzi shàng, diànnǎo zài shūbāo lǐ.',
        correctMeaning: 'Điện thoại ở trên bàn, máy tính ở trong cặp sách.',
        reason: 'Danh từ làm mốc (桌子, 书包) đứng trước, phương vị từ (上, 里) đứng sau.',
      },
      chunkedExamples: [
        {
          hanzi: '地铁站在医院的前面。',
          pinyin: 'Dìtiězhàn zài yīyuàn de qiánmiàn.',
          meaning: 'Trạm tàu điện ngầm ở phía trước bệnh viện.',
          chunks: [
            { hanzi: '地铁站', pinyin: 'Dìtiězhàn', meaning: 'Trạm tàu điện ngầm' },
            { hanzi: '在', pinyin: 'zài', meaning: 'ở' },
            { hanzi: '医院的', pinyin: 'yīyuàn de', meaning: 'của bệnh viện' },
            { hanzi: '前面。', pinyin: 'qiánmiàn.', meaning: 'phía trước.' },
          ],
        },
        {
          hanzi: '图书馆在学校右边。',
          pinyin: 'Túshūguǎn zài xuéxiào yòubiān.',
          meaning: 'Thư viện ở bên phải trường học.',
          chunks: [
            { hanzi: '图书馆', pinyin: 'Túshūguǎn', meaning: 'Thư viện' },
            { hanzi: '在', pinyin: 'zài', meaning: 'ở' },
            { hanzi: '学校', pinyin: 'xuéxiào', meaning: 'trường học' },
            { hanzi: '右边。', pinyin: 'yòubiān.', meaning: 'bên phải.' },
          ],
        },
      ],
    },
  },

  // 21. g21_serial_verbs
  {
    rule: {
      id: 'g21_serial_verbs',
      index: 21,
      title: 'Câu liên động: 去 / 来 + Địa điểm + Làm gì',
      formula: '[Chủ ngữ] + 去 / 来 + [Địa điểm] + [Hành động mục đích]',
      explanation:
        'Diễn tả việc di chuyển đến một nơi nào đó để thực hiện mục đích cụ thể; hành động xảy ra trước (去/来 + nơi chốn) đứng trước, hành động mục đích đứng ngay phía sau mà không cần thêm từ nối.',
      examples: [
        {
          hanzi: '明天上午我去图书馆看书。',
          pinyin: 'Míngtiān shàngwǔ wǒ qù túshūguǎn kànshū.',
          meaning: 'Sáng mai tôi đến thư viện đọc sách.',
        },
        {
          hanzi: '周末我们一起去公园跑步吧！',
          pinyin: 'Zhōumò wǒmen yìqǐ qù gōngyuán pǎobù ba!',
          meaning: 'Cuối tuần chúng ta cùng đi công viên chạy bộ nhé!',
        },
      ],
      vietnameseMistake:
        'Cần tránh: 我去买水果去超市。(Đảo mục đích lên trước nơi chốn) → Chuẩn xác: 下班以后我去超市买水果。(Sau khi tan làm tôi đi siêu thị mua trái cây).',
    },
    layer: {
      ruleId: 'g21_serial_verbs',
      formulaBlocks: [
        { text: 'Chủ ngữ', tone: 'navy' },
        { text: '+', tone: 'operator' },
        { text: '去 / 来', tone: 'gold' },
        { text: '+', tone: 'operator' },
        { text: 'Địa điểm', tone: 'emerald' },
        { text: '+', tone: 'operator' },
        { text: 'Hành động mục đích', tone: 'amber' },
      ],
      mindsetNote:
        'Diễn tả việc di chuyển đến một nơi nào đó để thực hiện mục đích cụ thể; hành động xảy ra trước (去/来 + nơi chốn) đứng trước, hành động mục đích đứng ngay phía sau mà không cần thêm từ nối.',
      trapComparison: {
        wrongHanzi: '我去买水果去超市。',
        wrongPinyin: 'Wǒ qù mǎi shuǐguǒ qù chāoshì.',
        wrongLiteral: 'Đảo hành động mục đích 买水果 lên trước địa điểm 超市.',
        correctHanzi: '下班以后我去超市买水果。',
        correctPinyin: 'Xiàbān yǐhòu wǒ qù chāoshì mǎi shuǐguǒ.',
        correctMeaning: 'Sau khi tan làm tôi đi siêu thị mua trái cây.',
        reason: 'Di chuyển tới nơi chốn (去超市) diễn ra trước rồi mới thực hiện mục đích (买水果).',
      },
      chunkedExamples: [
        {
          hanzi: '明天上午我去图书馆看书。',
          pinyin: 'Míngtiān shàngwǔ wǒ qù túshūguǎn kànshū.',
          meaning: 'Sáng mai tôi đến thư viện đọc sách.',
          chunks: [
            { hanzi: '明天上午', pinyin: 'Míngtiān shàngwǔ', meaning: 'Sáng mai' },
            { hanzi: '我', pinyin: 'wǒ', meaning: 'tôi' },
            { hanzi: '去图书馆', pinyin: 'qù túshūguǎn', meaning: 'đến thư viện' },
            { hanzi: '看书。', pinyin: 'kànshū.', meaning: 'đọc sách.' },
          ],
        },
        {
          hanzi: '周末我们一起去公园跑步吧！',
          pinyin: 'Zhōumò wǒmen yìqǐ qù gōngyuán pǎobù ba!',
          meaning: 'Cuối tuần chúng ta cùng đi công viên chạy bộ nhé!',
          chunks: [
            { hanzi: '周末', pinyin: 'Zhōumò', meaning: 'Cuối tuần' },
            { hanzi: '我们一起', pinyin: 'wǒmen yìqǐ', meaning: 'chúng ta cùng' },
            { hanzi: '去公园', pinyin: 'qù gōngyuán', meaning: 'đi công viên' },
            { hanzi: '跑步吧！', pinyin: 'pǎobù ba!', meaning: 'chạy bộ nhé!' },
          ],
        },
      ],
    },
  },

  // 22. g22_qing_ba
  {
    rule: {
      id: 'g22_qing_ba',
      index: 22,
      title: 'Câu cầu khiến lịch sự với 请 (qǐng) & Lời rủ rê với 吧 (ba)',
      formula: '请 + [Động từ] + [Tân ngữ]  /  [Câu đề nghị] + 吧!',
      explanation:
        'Dùng 请 ở đầu câu để nhờ vả hoặc mời mọc lịch sự; dùng trợ từ ngữ khí 吧 ở cuối câu để đưa ra lời rủ rê, gợi ý nhẹ nhàng ("nhé / thôi / đi").',
      examples: [
        {
          hanzi: '请大家看黑板上的生词。',
          pinyin: 'Qǐng dàjiā kàn hēibǎn shàng de shēngcí.',
          meaning: 'Mời mọi người nhìn từ mới trên bảng đen.',
        },
        {
          hanzi: '时间不早了，我们回家吧！',
          pinyin: 'Shíjiān bù zǎo le, wǒmen huí jiā ba!',
          meaning: 'Không còn sớm nữa rồi, chúng ta về nhà thôi!',
        },
      ],
      vietnameseMistake:
        'Cần tránh ra lệnh cộc lốc khi giao tiếp với người lạ hoặc nhân viên → Chuẩn xác: Dùng 请问... (Xin hỏi...), 请给我看一下菜单 (Làm ơn cho tôi xem thực đơn).',
    },
    layer: {
      ruleId: 'g22_qing_ba',
      formulaBlocks: [
        { text: '请 + Động từ + Tân ngữ', tone: 'navy' },
        { text: '|', tone: 'operator' },
        { text: 'Câu đề nghị + 吧 ！', tone: 'gold' },
      ],
      mindsetNote:
        'Dùng 请 ở đầu câu để nhờ vả hoặc mời mọc lịch sự; dùng trợ từ ngữ khí 吧 ở cuối câu để đưa ra lời rủ rê, gợi ý nhẹ nhàng ("nhé / thôi / đi").',
      trapComparison: {
        wrongHanzi: '给我看一下菜单。',
        wrongPinyin: 'Gěi wǒ kàn yíxià càidān.',
        wrongLiteral: 'Nói cộc lốc thiếu 请 khi nhờ nhân viên hoặc người lạ.',
        correctHanzi: '请给我看一下菜单。',
        correctPinyin: 'Qǐng gěi wǒ kàn yíxià càidān.',
        correctMeaning: 'Làm ơn cho tôi xem thực đơn một chút.',
        reason: 'Thêm 请 ở đầu (hoặc 吧 ở cuối khi đề nghị) giúp câu giao tiếp lịch sự và thân thiện hẳn.',
      },
      chunkedExamples: [
        {
          hanzi: '请大家看黑板上的生词。',
          pinyin: 'Qǐng dàjiā kàn hēibǎn shàng de shēngcí.',
          meaning: 'Mời mọi người nhìn từ mới trên bảng đen.',
          chunks: [
            { hanzi: '请大家', pinyin: 'Qǐng dàjiā', meaning: 'Mời mọi người' },
            { hanzi: '看', pinyin: 'kàn', meaning: 'nhìn' },
            { hanzi: '黑板上的', pinyin: 'hēibǎn shàng de', meaning: 'ở trên bảng đen' },
            { hanzi: '生词。', pinyin: 'shēngcí.', meaning: 'từ mới.' },
          ],
        },
        {
          hanzi: '时间不早了，我们回家吧！',
          pinyin: 'Shíjiān bù zǎo le, wǒmen huí jiā ba!',
          meaning: 'Không còn sớm nữa rồi, chúng ta về nhà thôi!',
          chunks: [
            { hanzi: '时间不早了，', pinyin: 'Shíjiān bù zǎo le,', meaning: 'Không còn sớm nữa rồi,' },
            { hanzi: '我们', pinyin: 'wǒmen', meaning: 'chúng ta' },
            { hanzi: '回家', pinyin: 'huí jiā', meaning: 'về nhà' },
            { hanzi: '吧！', pinyin: 'ba!', meaning: 'thôi!' },
          ],
        },
      ],
    },
  },

  // 23. g23_de_complement
  {
    rule: {
      id: 'g23_de_complement',
      index: 23,
      title: 'Trợ từ kết cấu 得 (de) — Đánh giá mức độ/trạng thái hành động',
      formula: '[Chủ ngữ] + [Động từ] + 得 + 很 / 非常 / 真 + [Tính từ]',
      explanation:
        'Khi muốn nhận xét một hành động được thực hiện như thế nào (nói trôi chảy, chạy nhanh, viết đẹp), phải đặt trợ từ 得 ngay sau động từ rồi mới nối với tính từ đánh giá. Nếu động từ có tân ngữ thì lặp lại động từ (说汉语说得很好).',
      examples: [
        {
          hanzi: '我弟弟打篮球打得很好。',
          pinyin: 'Wǒ dìdi dǎ lánqiú dǎ de hěn hǎo.',
          meaning: 'Em trai tôi chơi bóng rổ rất giỏi.',
        },
        {
          hanzi: '你今天来得真早！',
          pinyin: 'Nǐ jīntiān lái de zhēn zǎo!',
          meaning: 'Hôm nay bạn đến sớm thật đấy!',
        },
      ],
      vietnameseMistake:
        'Cần tránh: 他说汉语很好。(Thiếu động từ lặp lại và trợ từ 得) → Chuẩn xác: 他说汉语说得非常流利。(Anh ấy nói tiếng Hán rất trôi chảy).',
    },
    layer: {
      ruleId: 'g23_de_complement',
      formulaBlocks: [
        { text: 'Chủ ngữ', tone: 'navy' },
        { text: '+', tone: 'operator' },
        { text: '(V+O) + Động từ', tone: 'emerald' },
        { text: '+', tone: 'operator' },
        { text: '得', tone: 'gold' },
        { text: '+', tone: 'operator' },
        { text: '很 / 非常 / 真 + Tính từ', tone: 'amber' },
      ],
      mindsetNote:
        'Khi muốn nhận xét một hành động được thực hiện như thế nào (nói trôi chảy, chạy nhanh, viết đẹp), phải đặt trợ từ 得 ngay sau động từ rồi mới nối với tính từ đánh giá. Nếu động từ có tân ngữ thì lặp lại động từ (说汉语说得很好).',
      trapComparison: {
        wrongHanzi: '他说汉语很好。',
        wrongPinyin: 'Tā shuō Hànyǔ hěn hǎo.',
        wrongLiteral: 'Thiếu động từ lặp lại 说 và trợ từ kết cấu 得 sau tân ngữ 汉语.',
        correctHanzi: '他说汉语说得非常流利。',
        correctPinyin: 'Tā shuō Hànyǔ shuō de fēicháng liúlì.',
        correctMeaning: 'Anh ấy nói tiếng Hán rất trôi chảy.',
        reason: 'Khi động từ có tân ngữ (说汉语), phải lặp lại động từ (说) rồi mới gắn 得 + đánh giá.',
      },
      chunkedExamples: [
        {
          hanzi: '我弟弟打篮球打得很好。',
          pinyin: 'Wǒ dìdi dǎ lánqiú dǎ de hěn hǎo.',
          meaning: 'Em trai tôi chơi bóng rổ rất giỏi.',
          chunks: [
            { hanzi: '我弟弟', pinyin: 'Wǒ dìdi', meaning: 'Em trai tôi' },
            { hanzi: '打篮球', pinyin: 'dǎ lánqiú', meaning: 'chơi bóng rổ' },
            { hanzi: '打得', pinyin: 'dǎ de', meaning: 'chơi (mức độ)' },
            { hanzi: '很好。', pinyin: 'hěn hǎo.', meaning: 'rất giỏi.' },
          ],
        },
        {
          hanzi: '你今天来得真早！',
          pinyin: 'Nǐ jīntiān lái de zhēn zǎo!',
          meaning: 'Hôm nay bạn đến sớm thật đấy!',
          chunks: [
            { hanzi: '你今天', pinyin: 'Nǐ jīntiān', meaning: 'Hôm nay bạn' },
            { hanzi: '来得', pinyin: 'lái de', meaning: 'đến (trạng thái)' },
            { hanzi: '真早！', pinyin: 'zhēn zǎo!', meaning: 'sớm thật đấy!' },
          ],
        },
      ],
    },
  },

  // 24. g24_le_jiu
  {
    rule: {
      id: 'g24_le_jiu',
      index: 24,
      title: 'Hai hành động nối tiếp nhau: V1 + 了 + O1 + 就 + V2 + O2',
      formula: '[Chủ ngữ] + [V1] + 了 + [O1] + 就 + [V2] + [O2]',
      explanation:
        'Diễn tả hành động thứ hai xảy ra ngay lập tức sau khi hành động thứ nhất hoàn tất ("làm xong A là làm B ngay").',
      examples: [
        {
          hanzi: '他下了课就去图书馆复习。',
          pinyin: 'Tā xià le kè jiù qù túshūguǎn fùxí.',
          meaning: 'Tan học xong là anh ấy đến thư viện ôn tập ngay.',
        },
        {
          hanzi: '我到了机场就给你打电话。',
          pinyin: 'Wǒ dào le jīchǎng jiù gěi nǐ dǎ diànhuà.',
          meaning: 'Tôi đến sân bay là gọi điện thoại cho bạn ngay.',
        },
      ],
      vietnameseMistake:
        'Cần tránh: 我吃饭了做就作业。(Đặt sai vị trí 了 và 就) → Chuẩn xác: 我吃了饭就做作业。(Tôi ăn cơm xong là làm bài tập ngay).',
    },
    layer: {
      ruleId: 'g24_le_jiu',
      formulaBlocks: [
        { text: 'Chủ ngữ', tone: 'navy' },
        { text: '+', tone: 'operator' },
        { text: 'V1 + 了 + O1', tone: 'emerald' },
        { text: '+', tone: 'operator' },
        { text: '就', tone: 'gold' },
        { text: '+', tone: 'operator' },
        { text: 'V2 + O2', tone: 'amber' },
      ],
      mindsetNote:
        'Diễn tả hành động thứ hai xảy ra ngay lập tức sau khi hành động thứ nhất hoàn tất ("làm xong A là làm B ngay").',
      trapComparison: {
        wrongHanzi: '我吃饭了做就作业。',
        wrongPinyin: 'Wǒ chīfàn le zuò jiù zuòyè.',
        wrongLiteral: 'Đặt 了 sau tân ngữ 饭 và đặt 就 xen giữa động từ 做 và tân ngữ 作业.',
        correctHanzi: '我吃了饭就做作业。',
        correctPinyin: 'Wǒ chī le fàn jiù zuò zuòyè.',
        correctMeaning: 'Tôi ăn cơm xong là làm bài tập ngay.',
        reason: 'Đặt 了 ngay sau động từ thứ nhất (吃了饭) và đặt 就 ngay trước động từ thứ hai (就做作业).',
      },
      chunkedExamples: [
        {
          hanzi: '他下了课就去图书馆复习。',
          pinyin: 'Tā xià le kè jiù qù túshūguǎn fùxí.',
          meaning: 'Tan học xong là anh ấy đến thư viện ôn tập ngay.',
          chunks: [
            { hanzi: '他', pinyin: 'Tā', meaning: 'Anh ấy' },
            { hanzi: '下了课', pinyin: 'xià le kè', meaning: 'tan học xong' },
            { hanzi: '就', pinyin: 'jiù', meaning: 'liền / ngay' },
            { hanzi: '去图书馆复习。', pinyin: 'qù túshūguǎn fùxí.', meaning: 'đến thư viện ôn tập.' },
          ],
        },
        {
          hanzi: '我到了机场就给你打电话。',
          pinyin: 'Wǒ dào le jīchǎng jiù gěi nǐ dǎ diànhuà.',
          meaning: 'Tôi đến sân bay là gọi điện thoại cho bạn ngay.',
          chunks: [
            { hanzi: '我', pinyin: 'Wǒ', meaning: 'Tôi' },
            { hanzi: '到了机场', pinyin: 'dào le jīchǎng', meaning: 'đến sân bay xong' },
            { hanzi: '就', pinyin: 'jiù', meaning: 'là lập tức' },
            { hanzi: '给你打电话。', pinyin: 'gěi nǐ dǎ diànhuà.', meaning: 'gọi điện thoại cho bạn.' },
          ],
        },
      ],
    },
  },

  // 25. g25_ba_sentence
  {
    rule: {
      id: 'g25_ba_sentence',
      index: 25,
      title: 'Câu chữ 把 (bǎ) cơ bản — Đưa đối tượng chịu tác động lên trước động từ',
      formula: '[Chủ ngữ] + 把 + [Tân ngữ xác định] + [Động từ] + [Bổ ngữ kết quả / Đối tượng nhận]',
      explanation:
        'Khi muốn nhấn mạnh việc xử lý, di chuyển hoặc bàn giao một đồ vật cụ thể nào đó (đồ vật mà cả người nói và người nghe đều biết rõ), tiếng Trung đưa đồ vật đó lên trước động từ bằng chữ 把.',
      examples: [
        {
          hanzi: '请把你的护照给我看一下。',
          pinyin: 'Qǐng bǎ nǐ de hùzhào gěi wǒ kàn yíxià.',
          meaning: 'Xin vui lòng đưa hộ chiếu của bạn cho tôi xem một chút.',
        },
        {
          hanzi: '我已经把行李放在房间里了。',
          pinyin: 'Wǒ yǐjīng bǎ xíngli fàng zài fángjiān lǐ le.',
          meaning: 'Tôi đã đặt hành lý ở trong phòng rồi.',
        },
      ],
      vietnameseMistake:
        'Cần tránh: 请给我把菜单。(Đặt 把 sau động từ) → Chuẩn xác: 请把菜单给我。(Làm ơn đưa thực đơn cho tôi).',
    },
    layer: {
      ruleId: 'g25_ba_sentence',
      formulaBlocks: [
        { text: 'Chủ ngữ', tone: 'navy' },
        { text: '+', tone: 'operator' },
        { text: '把 + Tân ngữ xác định', tone: 'gold' },
        { text: '+', tone: 'operator' },
        { text: 'Động từ', tone: 'emerald' },
        { text: '+', tone: 'operator' },
        { text: 'Bổ ngữ kết quả / Người nhận', tone: 'amber' },
      ],
      mindsetNote:
        'Khi muốn nhấn mạnh việc xử lý, di chuyển hoặc bàn giao một đồ vật cụ thể nào đó (đồ vật mà cả người nói và người nghe đều biết rõ), tiếng Trung đưa đồ vật đó lên trước động từ bằng chữ 把.',
      trapComparison: {
        wrongHanzi: '请给我把菜单。',
        wrongPinyin: 'Qǐng gěi wǒ bǎ càidān.',
        wrongLiteral: 'Đặt 把 + đối tượng ra sau động từ 给.',
        correctHanzi: '请把菜单给我。',
        correctPinyin: 'Qǐng bǎ càidān gěi wǒ.',
        correctMeaning: 'Làm ơn đưa thực đơn cho tôi.',
        reason: 'Cụm 把 + Đồ vật xác định (把菜单) luôn đứng trước động từ xử lý (给我 / 放在...).',
      },
      chunkedExamples: [
        {
          hanzi: '请把你的护照给我看一下。',
          pinyin: 'Qǐng bǎ nǐ de hùzhào gěi wǒ kàn yíxià.',
          meaning: 'Xin vui lòng đưa hộ chiếu của bạn cho tôi xem một chút.',
          chunks: [
            { hanzi: '请', pinyin: 'Qǐng', meaning: 'Xin vui lòng' },
            { hanzi: '把你的护照', pinyin: 'bǎ nǐ de hùzhào', meaning: 'đem hộ chiếu của bạn' },
            { hanzi: '给我', pinyin: 'gěi wǒ', meaning: 'đưa cho tôi' },
            { hanzi: '看一下。', pinyin: 'kàn yíxià.', meaning: 'xem một chút.' },
          ],
        },
        {
          hanzi: '我已经把行李放在房间里了。',
          pinyin: 'Wǒ yǐjīng bǎ xíngli fàng zài fángjiān lǐ le.',
          meaning: 'Tôi đã đặt hành lý ở trong phòng rồi.',
          chunks: [
            { hanzi: '我已经', pinyin: 'Wǒ yǐjīng', meaning: 'Tôi đã' },
            { hanzi: '把行李', pinyin: 'bǎ xíngli', meaning: 'đem hành lý' },
            { hanzi: '放在', pinyin: 'fàng zài', meaning: 'đặt ở' },
            { hanzi: '房间里了。', pinyin: 'fángjiān lǐ le.', meaning: 'trong phòng rồi.' },
          ],
        },
      ],
    },
  },
];
