export type FormulaBlockTone = 'navy' | 'gold' | 'emerald' | 'amber' | 'operator';

export interface GrammarFormulaBlock {
  text: string;
  tone: FormulaBlockTone;
}

export interface GrammarTrapComparison {
  wrongHanzi: string;
  wrongPinyin: string;
  wrongLiteral: string;
  correctHanzi: string;
  correctPinyin: string;
  correctMeaning: string;
  reason: string;
}

export interface GrammarExampleChunk {
  hanzi: string;
  pinyin: string;
  meaning: string;
}

export interface GrammarChunkedExample {
  hanzi: string;
  pinyin: string;
  meaning: string;
  chunks: readonly GrammarExampleChunk[];
}

export interface Grammar4LayerAnalysis {
  ruleId: string;
  formulaBlocks: readonly GrammarFormulaBlock[];
  mindsetNote: string;
  trapComparison: GrammarTrapComparison;
  chunkedExamples: readonly GrammarChunkedExample[];
}

export const HSK1_GRAMMAR_4_LAYERS: readonly Grammar4LayerAnalysis[] = [
  {
    ruleId: 'g-01',
    formulaBlocks: [
      { text: 'Chủ ngữ', tone: 'navy' },
      { text: '+', tone: 'operator' },
      { text: 'Thời gian', tone: 'gold' },
      { text: '+', tone: 'operator' },
      { text: 'Địa điểm', tone: 'emerald' },
      { text: '+', tone: 'operator' },
      { text: 'Động từ', tone: 'amber' },
      { text: '+', tone: 'operator' },
      { text: 'Tân ngữ', tone: 'navy' },
    ],
    mindsetNote:
      'Người Việt hay nói "làm gì → ở đâu → khi nào" (Thời gian và Địa điểm đẩy ra cuối câu). Tư duy người Trung lại dựng "Bối cảnh trước, Hành động sau": luôn neo Thời gian và Nơi chốn ngay trước Động từ.',
    trapComparison: {
      wrongHanzi: '我开会在公司明天上午。',
      wrongPinyin: 'Wǒ kāihuì zài gōngsī míngtiān shàngwǔ.',
      wrongLiteral: 'Dịch từng chữ: Tôi họp ở công ty sáng mai.',
      correctHanzi: '明天上午我在公司开会。',
      correctPinyin: 'Míngtiān shàngwǔ wǒ zài gōngsī kāihuì.',
      correctMeaning: 'Sáng mai tôi họp ở công ty.',
      reason: 'Đưa Thời gian (明天上午) và Địa điểm (在公司) lên chặn trước động từ 开会.',
    },
    chunkedExamples: [
      {
        hanzi: '我明天上午在公司开会。',
        pinyin: 'Wǒ míngtiān shàngwǔ zài gōngsī kāihuì.',
        meaning: 'Sáng mai tôi họp ở công ty.',
        chunks: [
          { hanzi: '我', pinyin: 'Wǒ', meaning: 'Tôi' },
          { hanzi: '明天上午', pinyin: 'míngtiān shàngwǔ', meaning: 'sáng mai (Thời gian)' },
          { hanzi: '在公司', pinyin: 'zài gōngsī', meaning: 'ở công ty (Địa điểm)' },
          { hanzi: '开会。', pinyin: 'kāihuì.', meaning: 'họp (Hành động)' },
        ],
      },
      {
        hanzi: '他现在在图书馆看汉语书。',
        pinyin: 'Tā xiànzài zài túshūguǎn kàn Hànyǔ shū.',
        meaning: 'Bây giờ anh ấy đang đọc sách tiếng Hán ở thư viện.',
        chunks: [
          { hanzi: '他', pinyin: 'Tā', meaning: 'Anh ấy' },
          { hanzi: '现在', pinyin: 'xiànzài', meaning: 'bây giờ (Thời gian)' },
          { hanzi: '在图书馆', pinyin: 'zài túshūguǎn', meaning: 'ở thư viện (Địa điểm)' },
          { hanzi: '看', pinyin: 'kàn', meaning: 'đọc (Động từ)' },
          { hanzi: '汉语书。', pinyin: 'Hànyǔ shū.', meaning: 'sách tiếng Hán (Tân ngữ)' },
        ],
      },
    ],
  },
  {
    ruleId: 'g-02',
    formulaBlocks: [
      { text: 'Danh từ A', tone: 'navy' },
      { text: '+', tone: 'operator' },
      { text: '是 / 不是', tone: 'gold' },
      { text: '+', tone: 'operator' },
      { text: 'Danh từ B', tone: 'emerald' },
    ],
    mindsetNote:
      'Chữ 是 đóng vai trò như dấu "=" để định nghĩa hoặc xác nhận danh tính (A = B: tôi là học sinh, đây là sách). Khác với tiếng Anh "is/are", 是 KHÔNG bao giờ dùng để nối chủ ngữ với tính từ.',
    trapComparison: {
      wrongHanzi: '他是非常忙。',
      wrongPinyin: 'Tā shì fēicháng máng.',
      wrongLiteral: 'Dịch máy móc: Anh ấy thì rất bận.',
      correctHanzi: '他非常忙。',
      correctPinyin: 'Tā fēicháng máng.',
      correctMeaning: 'Anh ấy rất bận.',
      reason: '忙 (bận) là tính từ nên bỏ hẳn chữ 是, chỉ dùng phó từ 非常 hoặc 很 đứng trước.',
    },
    chunkedExamples: [
      {
        hanzi: '我是越南人，他是我的汉语老师。',
        pinyin: 'Wǒ shì Yuènánrén, tā shì wǒ de Hànyǔ lǎoshī.',
        meaning: 'Tôi là người Việt Nam, thầy ấy là giáo viên tiếng Hán của tôi.',
        chunks: [
          { hanzi: '我', pinyin: 'Wǒ', meaning: 'Tôi' },
          { hanzi: '是', pinyin: 'shì', meaning: 'là' },
          { hanzi: '越南人，', pinyin: 'Yuènánrén,', meaning: 'người Việt Nam,' },
          { hanzi: '他是', pinyin: 'tā shì', meaning: 'thầy ấy là' },
          { hanzi: '我的汉语老师。', pinyin: 'wǒ de Hànyǔ lǎoshī.', meaning: 'giáo viên tiếng Hán của tôi.' },
        ],
      },
      {
        hanzi: '那不是我的手机，那是妹妹的。',
        pinyin: 'Nà bú shì wǒ de shǒujī, nà shì mèimei de.',
        meaning: 'Kia không phải điện thoại của tôi, cái đó là của em gái.',
        chunks: [
          { hanzi: '那', pinyin: 'Nà', meaning: 'Kia' },
          { hanzi: '不是', pinyin: 'bú shì', meaning: 'không phải' },
          { hanzi: '我的手机，', pinyin: 'wǒ de shǒujī,', meaning: 'điện thoại của tôi,' },
          { hanzi: '那是', pinyin: 'nà shì', meaning: 'cái đó là' },
          { hanzi: '妹妹的。', pinyin: 'mèimei de.', meaning: 'của em gái.' },
        ],
      },
    ],
  },
  {
    ruleId: 'g-03',
    formulaBlocks: [
      { text: 'Chủ ngữ', tone: 'navy' },
      { text: '+', tone: 'operator' },
      { text: '很 / 非常 / 真', tone: 'gold' },
      { text: '+', tone: 'operator' },
      { text: 'Tính từ', tone: 'emerald' },
    ],
    mindsetNote:
      'Trong câu miêu tả tính chất bằng tiếng Trung, phó từ 很 đứng trước tính từ chủ yếu đóng vai trò "nhịp đệm ngữ pháp" cho câu cân đối chứ không nhất thiết dịch nặng là "rất". Nếu bỏ 很 để nói trơ "今天热", câu thường mang hàm ý so sánh đối chiếu ("Hôm nay nóng hơn hôm qua").',
    trapComparison: {
      wrongHanzi: '这件衣服是漂亮。',
      wrongPinyin: 'Zhè jiàn yīfu shì piàoliang.',
      wrongLiteral: 'Dịch từng chữ: Bộ quần áo này là đẹp / thì đẹp.',
      correctHanzi: '这件衣服很漂亮。',
      correctPinyin: 'Zhè jiàn yīfu hěn piàoliang.',
      correctMeaning: 'Bộ quần áo này đẹp thật / rất đẹp.',
      reason: 'Thay chữ 是 bằng phó từ đệm 很 trước tính từ 漂亮.',
    },
    chunkedExamples: [
      {
        hanzi: '今天的天气很暖和，非常舒服。',
        pinyin: 'Jīntiān de tiānqì hěn nuǎnhuo, fēicháng shūfu.',
        meaning: 'Thời tiết hôm nay ấm áp, vô cùng dễ chịu.',
        chunks: [
          { hanzi: '今天的', pinyin: 'Jīntiān de', meaning: 'Của hôm nay' },
          { hanzi: '天气', pinyin: 'tiānqì', meaning: 'thời tiết' },
          { hanzi: '很暖和，', pinyin: 'hěn nuǎnhuo,', meaning: 'ấm áp,' },
          { hanzi: '非常舒服。', pinyin: 'fēicháng shūfu.', meaning: 'vô cùng dễ chịu.' },
        ],
      },
      {
        hanzi: '这件衣服太贵了，我有点儿买不起。',
        pinyin: 'Zhè jiàn yīfu tài guì le, wǒ yǒudiǎnr mǎi bu qǐ.',
        meaning: 'Chiếc áo này đắt quá rồi, tôi hơi không mua nổi.',
        chunks: [
          { hanzi: '这件衣服', pinyin: 'Zhè jiàn yīfu', meaning: 'Chiếc áo này' },
          { hanzi: '太贵了，', pinyin: 'tài guì le,', meaning: 'đắt quá rồi,' },
          { hanzi: '我有点儿', pinyin: 'wǒ yǒudiǎnr', meaning: 'tôi có chút' },
          { hanzi: '买不起。', pinyin: 'mǎi bu qǐ.', meaning: 'mua không nổi.' },
        ],
      },
    ],
  },
  {
    ruleId: 'g-04',
    formulaBlocks: [
      { text: 'Chủ ngữ', tone: 'navy' },
      { text: '+', tone: 'operator' },
      { text: '在 + Địa điểm', tone: 'emerald' },
      { text: '+', tone: 'operator' },
      { text: 'Động từ', tone: 'amber' },
    ],
    mindsetNote:
      'Tiếng Việt tách "làm việc ở Hà Nội" (hành động trước, nơi chốn sau). Tiếng Trung coi nơi chốn là cái khung sân khấu phải dựng lên trước khi diễn viên hành động: "ở Hà Nội làm việc".',
    trapComparison: {
      wrongHanzi: '我工作在上海一家医院。',
      wrongPinyin: 'Wǒ gōngzuò zài Shànghǎi yì jiā yīyuàn.',
      wrongLiteral: 'Dịch từng chữ: Tôi làm việc tại một bệnh viện Thượng Hải.',
      correctHanzi: '我在上海一家医院工作。',
      correctPinyin: 'Wǒ zài Shànghǎi yì jiā yīyuàn gōngzuò.',
      correctMeaning: 'Tôi làm việc tại một bệnh viện ở Thượng Hải.',
      reason: 'Đưa toàn bộ cụm giới từ 在 + Địa điểm lên đứng trước động từ 工作.',
    },
    chunkedExamples: [
      {
        hanzi: '小猫在椅子下面睡觉。',
        pinyin: 'Xiǎo māo zài yǐzi xiàmian shuìjiào.',
        meaning: 'Con mèo nhỏ đang ngủ ở dưới cái ghế.',
        chunks: [
          { hanzi: '小猫', pinyin: 'Xiǎo māo', meaning: 'Con mèo nhỏ' },
          { hanzi: '在椅子下面', pinyin: 'zài yǐzi xiàmian', meaning: 'ở dưới cái ghế' },
          { hanzi: '睡觉。', pinyin: 'shuìjiào.', meaning: 'ngủ.' },
        ],
      },
      {
        hanzi: '我爸爸在上海一家医院工作。',
        pinyin: 'Wǒ bàba zài Shànghǎi yì jiā yīyuàn gōngzuò.',
        meaning: 'Bố tôi làm việc tại một bệnh viện ở Thượng Hải.',
        chunks: [
          { hanzi: '我爸爸', pinyin: 'Wǒ bàba', meaning: 'Bố tôi' },
          { hanzi: '在上海', pinyin: 'zài Shànghǎi', meaning: 'ở Thượng Hải' },
          { hanzi: '一家医院', pinyin: 'yì jiā yīyuàn', meaning: 'một bệnh viện' },
          { hanzi: '工作。', pinyin: 'gōngzuò.', meaning: 'làm việc.' },
        ],
      },
    ],
  },
  {
    ruleId: 'g-05',
    formulaBlocks: [
      { text: 'Địa điểm A', tone: 'emerald' },
      { text: '+', tone: 'operator' },
      { text: '有 / 没有', tone: 'gold' },
      { text: '+', tone: 'operator' },
      { text: 'Vật B', tone: 'navy' },
    ],
    mindsetNote:
      'Chọn 有 hay 在 phụ thuộc vào điểm xuất phát thông tin: mở đầu bằng ĐỊA ĐIỂM (cái chỗ rộng) thì dùng 有 ("Nơi A có B"); mở đầu bằng VẬT/NGƯỜI (đối tượng cụ thể) thì dùng 在 ("Vật B ở nơi A").',
    trapComparison: {
      wrongHanzi: '房间里不有人。',
      wrongPinyin: 'Fángjiān lǐ bù yǒu rén.',
      wrongLiteral: 'Ghép cơ học: Trong phòng không có người (不 + 有).',
      correctHanzi: '房间里没有人。',
      correctPinyin: 'Fángjiān lǐ méiyǒu rén.',
      correctMeaning: 'Trong phòng không có ai cả.',
      reason: 'Phủ định của 有 là ngoại lệ duy nhất trong tiếng Trung: luôn dùng 没 (没有), tuyệt đối cấm nói 不有.',
    },
    chunkedExamples: [
      {
        hanzi: '桌子上面有一杯热茶和两本书。',
        pinyin: 'Zhuōzi shàngmian yǒu yì bēi rè chá hé liǎng běn shū.',
        meaning: 'Trên mặt bàn có một tách trà nóng và hai quyển sách.',
        chunks: [
          { hanzi: '桌子上面', pinyin: 'Zhuōzi shàngmian', meaning: 'Trên mặt bàn' },
          { hanzi: '有', pinyin: 'yǒu', meaning: 'có' },
          { hanzi: '一杯热茶', pinyin: 'yì bēi rè chá', meaning: 'một tách trà nóng' },
          { hanzi: '和两本书。', pinyin: 'hé liǎng běn shū.', meaning: 'và hai quyển sách.' },
        ],
      },
      {
        hanzi: '房间里没有人，大家都在楼下呢。',
        pinyin: 'Fángjiān lǐ méiyǒu rén, dàjiā dōu zài lóuxià ne.',
        meaning: 'Trong phòng không có ai, mọi người đều ở dưới tầng.',
        chunks: [
          { hanzi: '房间里', pinyin: 'Fángjiān lǐ', meaning: 'Trong phòng' },
          { hanzi: '没有人，', pinyin: 'méiyǒu rén,', meaning: 'không có ai,' },
          { hanzi: '大家都在', pinyin: 'dàjiā dōu zài', meaning: 'mọi người đều ở' },
          { hanzi: '楼下呢。', pinyin: 'lóuxià ne.', meaning: 'dưới tầng đấy.' },
        ],
      },
    ],
  },
  {
    ruleId: 'g-06',
    formulaBlocks: [
      { text: 'Phần bổ nghĩa / Chủ sở hữu', tone: 'gold' },
      { text: '+', tone: 'operator' },
      { text: '的 (de)', tone: 'amber' },
      { text: '+', tone: 'operator' },
      { text: 'Danh từ chính', tone: 'navy' },
    ],
    mindsetNote:
      'Ngược chiều 100% với tiếng Việt! Tiếng Việt nói "Cái chính + bổ nghĩa" (máy tính + anh tôi mua). Tiếng Trung gom hết "phần bổ nghĩa" lên trước 的 rồi mới chốt Danh từ chính ở cuối cụm.',
    trapComparison: {
      wrongHanzi: '这是衣服很漂亮。',
      wrongPinyin: 'Zhè shì yīfu hěn piàoliang.',
      wrongLiteral: 'Dịch xuôi tiếng Việt: Đây là áo rất đẹp.',
      correctHanzi: '这是很漂亮的衣服。',
      correctPinyin: 'Zhè shì hěn piàoliang de yīfu.',
      correctMeaning: 'Đây là bộ quần áo rất đẹp.',
      reason: 'Đưa phần miêu tả 很漂亮 lên trước 的 rồi mới đặt danh từ 衣服 ở sau cùng.',
    },
    chunkedExamples: [
      {
        hanzi: '这是我哥哥去年买的电脑。',
        pinyin: 'Zhè shì wǒ gēge qùnián mǎi de diànnǎo.',
        meaning: 'Đây là chiếc máy tính anh trai tôi mua năm ngoái.',
        chunks: [
          { hanzi: '这是', pinyin: 'Zhè shì', meaning: 'Đây là' },
          { hanzi: '我哥哥去年买的', pinyin: 'wǒ gēge qùnián mǎi de', meaning: 'mà anh trai tôi mua năm ngoái' },
          { hanzi: '电脑。', pinyin: 'diànnǎo.', meaning: 'chiếc máy tính (Danh từ chính).' },
        ],
      },
      {
        hanzi: '我妈妈做的越南菜非常好吃。',
        pinyin: 'Wǒ māma zuò de Yuènán cài fēicháng hǎochī.',
        meaning: 'Món Việt Nam mẹ tôi nấu rất ngon.',
        chunks: [
          { hanzi: '我妈妈做的', pinyin: 'Wǒ māma zuò de', meaning: 'Mà mẹ tôi làm' },
          { hanzi: '越南菜', pinyin: 'Yuènán cài', meaning: 'món ăn Việt Nam' },
          { hanzi: '非常好吃。', pinyin: 'fēicháng hǎochī.', meaning: 'rất ngon.' },
        ],
      },
    ],
  },
  {
    ruleId: 'g-07',
    formulaBlocks: [
      { text: 'Câu khẳng định hoàn chỉnh', tone: 'navy' },
      { text: '+', tone: 'operator' },
      { text: '吗 (ma)?', tone: 'gold' },
    ],
    mindsetNote:
      'Tiếng Trung không đảo trợ động từ lên đầu câu như tiếng Anh ("Do you...?"). Chỉ cần giữ nguyên câu khẳng định và gắn thêm nút hỏi 吗 ở cuối câu là thành câu hỏi Có/Không.',
    trapComparison: {
      wrongHanzi: '你叫什么名字吗？',
      wrongPinyin: 'Nǐ jiào shénme míngzi ma?',
      wrongLiteral: 'Thừa chữ 吗 khi trong câu đã có từ để hỏi 什么.',
      correctHanzi: '你叫什么名字？',
      correctPinyin: 'Nǐ jiào shénme míngzi?',
      correctMeaning: 'Bạn tên là gì?',
      reason: 'Câu đã có đại từ nghi vấn (什么, 谁, 哪儿, 几...) thì TUYỆT ĐỐI bỏ 吗.',
    },
    chunkedExamples: [
      {
        hanzi: '你明天下午有空一起去喝茶吗？',
        pinyin: 'Nǐ míngtiān xiàwǔ yǒukòng yìqǐ qù hē chá ma?',
        meaning: 'Chiều mai bạn có rảnh đi uống trà cùng không?',
        chunks: [
          { hanzi: '你明天下午', pinyin: 'Nǐ míngtiān xiàwǔ', meaning: 'Chiều mai bạn' },
          { hanzi: '有空', pinyin: 'yǒukòng', meaning: 'có rảnh' },
          { hanzi: '一起去喝茶', pinyin: 'yìqǐ qù hē chá', meaning: 'cùng đi uống trà' },
          { hanzi: '吗？', pinyin: 'ma?', meaning: 'không?' },
        ],
      },
      {
        hanzi: '老师刚才说的话你都听明白了吗？',
        pinyin: 'Lǎoshī gāngcái shuō de huà nǐ dōu tīng míngbai le ma?',
        meaning: 'Lời thầy giáo vừa nói bạn đều nghe hiểu cả chưa?',
        chunks: [
          { hanzi: '老师刚才说的话', pinyin: 'Lǎoshī gāngcái shuō de huà', meaning: 'Lời thầy vừa nói' },
          { hanzi: '你都', pinyin: 'nǐ dōu', meaning: 'bạn đều' },
          { hanzi: '听明白了', pinyin: 'tīng míngbai le', meaning: 'nghe hiểu rồi' },
          { hanzi: '吗？', pinyin: 'ma?', meaning: 'chưa?' },
        ],
      },
    ],
  },
  {
    ruleId: 'g-08',
    formulaBlocks: [
      { text: 'Chủ ngữ', tone: 'navy' },
      { text: '+', tone: 'operator' },
      { text: 'Động từ', tone: 'emerald' },
      { text: '不 / 没', tone: 'amber' },
      { text: 'Động từ', tone: 'emerald' },
      { text: '+', tone: 'operator' },
      { text: 'Tân ngữ?', tone: 'navy' },
    ],
    mindsetNote:
      'Cách hỏi tự nhiên nhất của người bản xứ: ghép cả hai vế "làm" và "không làm" cạnh nhau (去不去, 有没有) để người nghe chọn 1 trong 2, giống kiểu "có đi hay không đi" trong tiếng Việt nhưng gọn thành 3 âm tiết.',
    trapComparison: {
      wrongHanzi: '今天晚上你去不去吗？',
      wrongPinyin: 'Jīntiān wǎnshang nǐ qù bu qù ma?',
      wrongLiteral: 'Ghép chồng 2 kiểu hỏi (V不V + 吗) cùng một câu.',
      correctHanzi: '今天晚上你去不去？',
      correctPinyin: 'Jīntiān wǎnshang nǐ qù bu qù?',
      correctMeaning: 'Tối nay bạn có đi không?',
      reason: 'Đã dùng dạng Chính phản (去不去 / 有没有) thì bỏ hẳn trợ từ 吗 ở cuối.',
    },
    chunkedExamples: [
      {
        hanzi: '今天晚上你去不去参加朋友的生日？',
        pinyin: 'Jīntiān wǎnshang nǐ qù bu qù cānjiā péngyou de shēngrì?',
        meaning: 'Tối nay bạn có đi dự sinh nhật bạn không?',
        chunks: [
          { hanzi: '今天晚上', pinyin: 'Jīntiān wǎnshang', meaning: 'Tối nay' },
          { hanzi: '你去不去', pinyin: 'nǐ qù bu qù', meaning: 'bạn có đi không' },
          { hanzi: '参加', pinyin: 'cānjiā', meaning: 'tham dự' },
          { hanzi: '朋友的生日？', pinyin: 'péngyou de shēngrì?', meaning: 'sinh nhật của bạn?' },
        ],
      },
      {
        hanzi: '你今天有没有时间复习 HSK 一级？',
        pinyin: 'Nǐ jīntiān yǒu méiyǒu shíjiān fùxí HSK yī jí?',
        meaning: 'Hôm nay bạn có thời gian ôn tập HSK 1 không?',
        chunks: [
          { hanzi: '你今天', pinyin: 'Nǐ jīntiān', meaning: 'Hôm nay bạn' },
          { hanzi: '有没有时间', pinyin: 'yǒu méiyǒu shíjiān', meaning: 'có thời gian không' },
          { hanzi: '复习 HSK 一级？', pinyin: 'fùxí HSK yī jí?', meaning: 'ôn tập HSK cấp 1?' },
        ],
      },
    ],
  },
  {
    ruleId: 'g-09',
    formulaBlocks: [
      { text: 'Danh từ / Đại từ', tone: 'navy' },
      { text: '+', tone: 'operator' },
      { text: '呢 (ne)?', tone: 'gold' },
      { text: '|', tone: 'operator' },
      { text: '在 / 正', tone: 'emerald' },
      { text: '+', tone: 'operator' },
      { text: 'Động từ + 呢', tone: 'gold' },
    ],
    mindsetNote:
      '呢 không dùng để hỏi từ con số 0 mà dùng để "bắt nối tiếp" vào ngữ cảnh đang nói ("Còn bạn thì sao?", "Cái chìa khóa của tôi đâu rồi nhỉ?"), hoặc làm mềm câu đang diễn ra.',
    trapComparison: {
      wrongHanzi: '你喝茶呢？',
      wrongPinyin: 'Nǐ hē chá ne?',
      wrongLiteral: 'Dùng nhầm 呢 thay cho 吗 để hỏi Có/Không.',
      correctHanzi: '我喝咖啡，你呢？',
      correctPinyin: 'Wǒ hē kāfēi, nǐ ne?',
      correctMeaning: 'Tôi uống cà phê, còn bạn thì sao?',
      reason: 'Muốn hỏi Có/Không dùng 吗 (你喝茶吗？); chỉ dùng 呢 để hỏi nối tiếp ("còn... thì sao?").',
    },
    chunkedExamples: [
      {
        hanzi: '我喜欢喝咖啡，你呢？你喜欢喝什么？',
        pinyin: 'Wǒ xǐhuan hē kāfēi, nǐ ne? Nǐ xǐhuan hē shénme?',
        meaning: 'Tôi thích uống cà phê, còn bạn thì sao? Bạn thích uống gì?',
        chunks: [
          { hanzi: '我喜欢喝咖啡，', pinyin: 'Wǒ xǐhuan hē kāfēi,', meaning: 'Tôi thích uống cà phê,' },
          { hanzi: '你呢？', pinyin: 'nǐ ne?', meaning: 'còn bạn thì sao?' },
          { hanzi: '你喜欢', pinyin: 'Nǐ xǐhuan', meaning: 'Bạn thích' },
          { hanzi: '喝什么？', pinyin: 'hē shénme?', meaning: 'uống gì?' },
        ],
      },
      {
        hanzi: '外边正下着大雨呢，别出门了。',
        pinyin: 'Wàibian zhèng xiàzhe dàyǔ ne, bié chūmén le.',
        meaning: 'Ngoài trời đang mưa to đấy, đừng ra ngoài nữa.',
        chunks: [
          { hanzi: '外边', pinyin: 'Wàibian', meaning: 'Bên ngoài' },
          { hanzi: '正下着大雨呢，', pinyin: 'zhèng xiàzhe dàyǔ ne,', meaning: 'đang mưa to đấy,' },
          { hanzi: '别出门了。', pinyin: 'bié chūmén le.', meaning: 'đừng ra ngoài nữa.' },
        ],
      },
    ],
  },
  {
    ruleId: 'g-10',
    formulaBlocks: [
      { text: 'Câu đề nghị / Phỏng đoán', tone: 'navy' },
      { text: '+', tone: 'operator' },
      { text: '吧 (ba)。', tone: 'gold' },
    ],
    mindsetNote:
      'Người Trung rất chú trọng ngữ khí mềm mỏng. Một câu mệnh lệnh "回家休息" nghe khá cứng nhắc; chỉ cần thêm 1 chữ 吧 cuối câu là biến thành lời rủ rê thân mật ("Về nhà nghỉ ngơi đi nhé!").',
    trapComparison: {
      wrongHanzi: '我们去吃饭吗？(khi muốn rủ đi ăn)',
      wrongPinyin: 'Wǒmen qù chīfàn ma?',
      wrongLiteral: 'Hỏi kiểu dò xét "Chúng ta đi ăn cơm à?" thay vì rủ rê.',
      correctHanzi: '我们去吃饭吧！',
      correctPinyin: 'Wǒmen qù chīfàn ba!',
      correctMeaning: 'Chúng ta đi ăn cơm đi thôi!',
      reason: 'Dùng 吗 là hỏi thông tin; muốn rủ rê, khuyên nhủ hay gợi ý phải chốt bằng 吧.',
    },
    chunkedExamples: [
      {
        hanzi: '外面有点儿冷，你多穿点儿衣服吧。',
        pinyin: 'Wàimian yǒudiǎnr lěng, nǐ duō chuān diǎnr yīfu ba.',
        meaning: 'Bên ngoài hơi lạnh, bạn mặc thêm chút áo nhé.',
        chunks: [
          { hanzi: '外面有点儿冷，', pinyin: 'Wàimian yǒudiǎnr lěng,', meaning: 'Bên ngoài hơi lạnh,' },
          { hanzi: '你多穿点儿', pinyin: 'nǐ duō chuān diǎnr', meaning: 'bạn mặc thêm chút' },
          { hanzi: '衣服吧。', pinyin: 'yīfu ba.', meaning: 'áo nhé.' },
        ],
      },
      {
        hanzi: '都十一点了，我们回家休息吧。',
        pinyin: 'Dōu shíyī diǎn le, wǒmen huí jiā xiūxi ba.',
        meaning: 'Đã 11 giờ rồi, chúng ta về nhà nghỉ ngơi đi thôi.',
        chunks: [
          { hanzi: '都十一点了，', pinyin: 'Dōu shíyī diǎn le,', meaning: 'Đã 11 giờ rồi,' },
          { hanzi: '我们回家', pinyin: 'wǒmen huí jiā', meaning: 'chúng ta về nhà' },
          { hanzi: '休息吧。', pinyin: 'xiūxi ba.', meaning: 'nghỉ ngơi đi thôi.' },
        ],
      },
    ],
  },
  {
    ruleId: 'g-11',
    formulaBlocks: [
      { text: 'Chủ ngữ', tone: 'navy' },
      { text: '+', tone: 'operator' },
      { text: 'Động từ', tone: 'emerald' },
      { text: '+', tone: 'operator' },
      { text: '什么 / 谁 / 哪儿', tone: 'gold' },
    ],
    mindsetNote:
      'Mẹo siêu nhanh: bạn muốn hỏi mẩu thông tin nào trong câu trả lời, chỉ việc đặt thẳng đại từ nghi vấn (什么, 谁, 哪儿) đúng vào vị trí của mẩu thông tin đó, giữ nguyên toàn bộ trật tự câu như tiếng Việt.',
    trapComparison: {
      wrongHanzi: '哪儿你去？',
      wrongPinyin: 'Nǎr nǐ qù?',
      wrongLiteral: 'Đảo từ để hỏi lên đầu câu theo thói quen tiếng Anh (Where do you go?).',
      correctHanzi: '你去哪儿？',
      correctPinyin: 'Nǐ qù nǎr?',
      correctMeaning: 'Bạn đi đâu thế?',
      reason: 'Giữ đúng trật tự Chủ ngữ + Động từ rồi đặt 哪儿 vào đúng chỗ đáp án địa điểm.',
    },
    chunkedExamples: [
      {
        hanzi: '刚才谁给你打电话？他找你有什么事？',
        pinyin: 'Gāngcái shéi gěi nǐ dǎ diànhuà? Tā zhǎo nǐ yǒu shénme shì?',
        meaning: 'Vừa nãy ai gọi điện cho bạn thế? Anh ấy tìm bạn có việc gì vậy?',
        chunks: [
          { hanzi: '刚才', pinyin: 'Gāngcái', meaning: 'Vừa nãy' },
          { hanzi: '谁', pinyin: 'shéi', meaning: 'ai' },
          { hanzi: '给你打电话？', pinyin: 'gěi nǐ dǎ diànhuà?', meaning: 'gọi điện cho bạn?' },
          { hanzi: '他找你有', pinyin: 'Tā zhǎo nǐ yǒu', meaning: 'Anh ấy tìm bạn có' },
          { hanzi: '什么事？', pinyin: 'shénme shì?', meaning: 'việc gì?' },
        ],
      },
      {
        hanzi: '周末你打算去哪儿旅游？',
        pinyin: 'Zhōumò nǐ dǎsuàn qù nǎr lǚyóu?',
        meaning: 'Cuối tuần bạn dự định đi du lịch ở đâu?',
        chunks: [
          { hanzi: '周末', pinyin: 'Zhōumò', meaning: 'Cuối tuần' },
          { hanzi: '你打算', pinyin: 'nǐ dǎsuàn', meaning: 'bạn dự định' },
          { hanzi: '去哪儿', pinyin: 'qù nǎr', meaning: 'đi đâu' },
          { hanzi: '旅游？', pinyin: 'lǚyóu?', meaning: 'du lịch?' },
        ],
      },
    ],
  },
  {
    ruleId: 'g-12',
    formulaBlocks: [
      { text: '几 (1–9)', tone: 'gold' },
      { text: '+', tone: 'operator' },
      { text: 'Lượng từ (bắt buộc)', tone: 'amber' },
      { text: '+', tone: 'operator' },
      { text: 'Danh từ', tone: 'navy' },
    ],
    mindsetNote:
      'Người Việt phân biệt "mấy" và "bao nhiêu" khá linh hoạt, còn người Trung quy định rất rõ: hỏi số nhỏ ước chừng dưới 10 (số người nhà, mấy quả táo, mấy giờ) dùng 几 + lượng từ; hỏi số lớn hoặc giá cả dùng 多少.',
    trapComparison: {
      wrongHanzi: '你买几书？',
      wrongPinyin: 'Nǐ mǎi jǐ shū?',
      wrongLiteral: 'Dịch xuôi tiếng Việt: Bạn mua mấy sách? (thiếu lượng từ).',
      correctHanzi: '你买几本书？',
      correctPinyin: 'Nǐ mǎi jǐ běn shū?',
      correctMeaning: 'Bạn mua mấy quyển sách?',
      reason: 'Sau 几 bắt buộc phải có lượng từ tương ứng (sách dùng 本, người dùng 个 hoặc 口).',
    },
    chunkedExamples: [
      {
        hanzi: '你家有几口人？你买了几个苹果？',
        pinyin: 'Nǐ jiā yǒu jǐ kǒu rén? Nǐ mǎi le jǐ gè píngguǒ?',
        meaning: 'Nhà bạn có mấy người? Bạn mua mấy quả táo?',
        chunks: [
          { hanzi: '你家有', pinyin: 'Nǐ jiā yǒu', meaning: 'Nhà bạn có' },
          { hanzi: '几口人？', pinyin: 'jǐ kǒu rén?', meaning: 'mấy nhân khẩu?' },
          { hanzi: '你买了', pinyin: 'Nǐ mǎi le', meaning: 'Bạn đã mua' },
          { hanzi: '几个苹果？', pinyin: 'jǐ gè píngguǒ?', meaning: 'mấy quả táo?' },
        ],
      },
      {
        hanzi: '你们学校一共有多少个学生？',
        pinyin: 'Nǐmen xuéxiào yígòng yǒu duōshao gè xuésheng?',
        meaning: 'Trường của các bạn tổng cộng có bao nhiêu học sinh?',
        chunks: [
          { hanzi: '你们学校', pinyin: 'Nǐmen xuéxiào', meaning: 'Trường các bạn' },
          { hanzi: '一共有', pinyin: 'yígòng yǒu', meaning: 'tổng cộng có' },
          { hanzi: '多少个', pinyin: 'duōshao gè', meaning: 'bao nhiêu (lượng từ)' },
          { hanzi: '学生？', pinyin: 'xuésheng?', meaning: 'học sinh?' },
        ],
      },
    ],
  },
  {
    ruleId: 'g-13',
    formulaBlocks: [
      { text: 'Số từ / 这 / 那', tone: 'navy' },
      { text: '+', tone: 'operator' },
      { text: 'Lượng từ (个, 本, 件, 张, 杯)', tone: 'gold' },
      { text: '+', tone: 'operator' },
      { text: 'Danh từ', tone: 'emerald' },
    ],
    mindsetNote:
      'Trong tiếng Việt ta có thể nói tắt "hai người" hoặc "hai sách" khi nói nhanh, nhưng tiếng Trung BẮT BUỘC phải có Lượng từ kẹp giữa Số đếm và Danh từ (đặc biệt chỉ thị từ 这/那 cũng phải đi kèm lượng từ: 这本书, 那个人).',
    trapComparison: {
      wrongHanzi: '我买了二本书。',
      wrongPinyin: 'Wǒ mǎi le èr běn shū.',
      wrongLiteral: 'Dùng nhầm số đếm 二 (èr) đứng trước lượng từ.',
      correctHanzi: '我买了两本书。',
      correctPinyin: 'Wǒ mǎi le liǎng běn shū.',
      correctMeaning: 'Tôi đã mua hai quyển sách.',
      reason: 'Khi biểu thị số lượng "2 + lượng từ" phải đổi 二 thành 两 (liǎng): 两个人, 两杯茶.',
    },
    chunkedExamples: [
      {
        hanzi: '我买了两本书、三件衣服和一杯咖啡。',
        pinyin: 'Wǒ mǎi le liǎng běn shū, sān jiàn yīfu hé yì bēi kāfēi.',
        meaning: 'Tôi đã mua 2 quyển sách, 3 chiếc áo và 1 ly cà phê.',
        chunks: [
          { hanzi: '我买了', pinyin: 'Wǒ mǎi le', meaning: 'Tôi đã mua' },
          { hanzi: '两本书、', pinyin: 'liǎng běn shū,', meaning: '2 quyển sách,' },
          { hanzi: '三件衣服', pinyin: 'sān jiàn yīfu', meaning: '3 chiếc áo' },
          { hanzi: '和一杯咖啡。', pinyin: 'hé yì bēi kāfēi.', meaning: 'và 1 ly cà phê.' },
        ],
      },
      {
        hanzi: '那张桌子旁边放着两把椅子。',
        pinyin: 'Nà zhāng zhuōzi pángbiān fàngzhe liǎng bǎ yǐzi.',
        meaning: 'Bên cạnh chiếc bàn kia đặt hai cái ghế.',
        chunks: [
          { hanzi: '那张桌子', pinyin: 'Nà zhāng zhuōzi', meaning: 'Chiếc bàn kia' },
          { hanzi: '旁边', pinyin: 'pángbiān', meaning: 'bên cạnh' },
          { hanzi: '放着', pinyin: 'fàngzhe', meaning: 'đang đặt' },
          { hanzi: '两把椅子。', pinyin: 'liǎng bǎ yǐzi.', meaning: 'hai cái ghế.' },
        ],
      },
    ],
  },
  {
    ruleId: 'g-14',
    formulaBlocks: [
      { text: 'Chủ ngữ', tone: 'navy' },
      { text: '+', tone: 'operator' },
      { text: 'Động từ + 了', tone: 'gold' },
      { text: '+', tone: 'operator' },
      { text: 'Số lượng + Danh từ', tone: 'emerald' },
    ],
    mindsetNote:
      '了 KHÔNG phải là thì Quá khứ (như "-ed" tiếng Anh). 了 đánh dấu sự HOÀN TẤT của một hành động (V + 了) hoặc sự THAY ĐỔI TRẠNG THÁI mới ("...rồi"). Vì nó đánh dấu việc đã xong, nên khi phủ định "chưa làm" thì việc đó chưa xảy ra → dùng 没 và phải bỏ 了.',
    trapComparison: {
      wrongHanzi: '昨天我没买了新手机。',
      wrongPinyin: 'Zuótiān wǒ méi mǎi le xīn shǒujī.',
      wrongLiteral: 'Dịch gộp quá khứ: Hôm qua tôi không có mua rồi.',
      correctHanzi: '昨天我没买新手机。',
      correctPinyin: 'Zuótiān wǒ méi mǎi xīn shǒujī.',
      correctMeaning: 'Hôm qua tôi không mua điện thoại mới.',
      reason: 'Phủ định bằng 没 / 没有 thì hành động chưa hoàn thành, bắt buộc xóa chữ 了 sau động từ.',
    },
    chunkedExamples: [
      {
        hanzi: '我昨天去商店买了一台新手机。',
        pinyin: 'Wǒ zuótiān qù shāngdiàn mǎi le yì tái xīn shǒujī.',
        meaning: 'Hôm qua tôi đến cửa hàng mua một chiếc điện thoại mới.',
        chunks: [
          { hanzi: '我昨天', pinyin: 'Wǒ zuótiān', meaning: 'Hôm qua tôi' },
          { hanzi: '去商店', pinyin: 'qù shāngdiàn', meaning: 'đến cửa hàng' },
          { hanzi: '买了', pinyin: 'mǎi le', meaning: 'đã mua xong' },
          { hanzi: '一台新手机。', pinyin: 'yì tái xīn shǒujī.', meaning: '1 chiếc điện thoại mới.' },
        ],
      },
      {
        hanzi: '现在天气慢慢热了，我没穿外套。',
        pinyin: 'Xiànzài tiānqì mànmàn rè le, wǒ méi chuān wàitào.',
        meaning: 'Bây giờ trời dần nóng lên rồi, tôi không mặc áo khoác.',
        chunks: [
          { hanzi: '现在天气', pinyin: 'Xiànzài tiānqì', meaning: 'Bây giờ thời tiết' },
          { hanzi: '慢慢热了，', pinyin: 'mànmàn rè le,', meaning: 'dần nóng lên rồi,' },
          { hanzi: '我没穿外套。', pinyin: 'wǒ méi chuān wàitào.', meaning: 'tôi không mặc áo khoác.' },
        ],
      },
    ],
  },
  {
    ruleId: 'g-15',
    formulaBlocks: [
      { text: 'Chủ ngữ', tone: 'navy' },
      { text: '+', tone: 'operator' },
      { text: '已经', tone: 'gold' },
      { text: '+', tone: 'operator' },
      { text: 'Động từ / Tính từ', tone: 'emerald' },
      { text: '+', tone: 'operator' },
      { text: '了', tone: 'amber' },
    ],
    mindsetNote:
      '已经 (đã) và 了 (rồi) tạo thành một chiếc kẹp thời gian khóa chặt mệnh đề: 已经 mở đầu ở trước vị ngữ để báo hiệu "sự việc đã diễn ra", còn 了 đóng chốt ở cuối câu như tiếng Việt "Đã... rồi".',
    trapComparison: {
      wrongHanzi: '我已经回家。',
      wrongPinyin: 'Wǒ yǐjīng huí jiā.',
      wrongLiteral: 'Nói cộc thiếu trợ từ 了 ở cuối khiến câu nghe hụt hơi.',
      correctHanzi: '我已经回家了。',
      correctPinyin: 'Wǒ yǐjīng huí jiā le.',
      correctMeaning: 'Tôi đã về đến nhà rồi.',
      reason: 'Khi câu có 已经 mà chỉ có 1 vế đơn, gần như luôn đi cùng 了 ở cuối câu.',
    },
    chunkedExamples: [
      {
        hanzi: '我已经学了半年汉语，会说日常对话了。',
        pinyin: 'Wǒ yǐjīng xué le bàn nián Hànyǔ, huì shuō rìcháng duìhuà le.',
        meaning: 'Tôi đã học tiếng Trung nửa năm rồi, biết nói hội thoại hằng ngày rồi.',
        chunks: [
          { hanzi: '我已经', pinyin: 'Wǒ yǐjīng', meaning: 'Tôi đã' },
          { hanzi: '学了半年汉语，', pinyin: 'xué le bàn nián Hànyǔ,', meaning: 'học nửa năm tiếng Trung,' },
          { hanzi: '会说日常对话了。', pinyin: 'huì shuō rìcháng duìhuà le.', meaning: 'biết nói hội thoại hằng ngày rồi.' },
        ],
      },
      {
        hanzi: '现在已经九点一刻了，快出发吧！',
        pinyin: 'Xiànzài yǐjīng jiǔ diǎn yí kè le, kuài chūfā ba!',
        meaning: 'Bây giờ đã 9 giờ 15 phút rồi, mau xuất phát thôi!',
        chunks: [
          { hanzi: '现在', pinyin: 'Xiànzài', meaning: 'Bây giờ' },
          { hanzi: '已经', pinyin: 'yǐjīng', meaning: 'đã' },
          { hanzi: '九点一刻了，', pinyin: 'jiǔ diǎn yí kè le,', meaning: '9 giờ 15 phút rồi,' },
          { hanzi: '快出发吧！', pinyin: 'kuài chūfā ba!', meaning: 'mau xuất phát thôi!' },
        ],
      },
    ],
  },
  {
    ruleId: 'g-16',
    formulaBlocks: [
      { text: 'Chủ ngữ', tone: 'navy' },
      { text: '+', tone: 'operator' },
      { text: '也', tone: 'gold' },
      { text: '+', tone: 'operator' },
      { text: '都', tone: 'amber' },
      { text: '+', tone: 'operator' },
      { text: 'Động từ / Tính từ', tone: 'emerald' },
    ],
    mindsetNote:
      'Cả 也 (cũng) và 都 (đều) là phó từ nên chỉ có duy nhất 1 chỗ đứng: kẹp ngay trước Động từ/Tính từ. Khi ghép đôi hai chữ này ("cũng đều"), thứ tự bất biến là 也 trước 都 sau ("也都").',
    trapComparison: {
      wrongHanzi: '我们班同学都也喜欢汉语。',
      wrongPinyin: 'Wǒmen bān tóngxué dōu yě xǐhuan Hànyǔ.',
      wrongLiteral: 'Đảo ngược thứ tự 都也 (đều cũng).',
      correctHanzi: '我们班同学也都喜欢汉语。',
      correctPinyin: 'Wǒmen bān tóngxué yě dōu xǐhuan Hànyǔ.',
      correctMeaning: 'Các bạn lớp chúng tôi cũng đều thích tiếng Hán.',
      reason: 'Luôn đặt 也 đứng trước 都: 也 + 都 + Động từ/Tính từ.',
    },
    chunkedExamples: [
      {
        hanzi: '我们班的同学也都喜欢跟李老师学习。',
        pinyin: 'Wǒmen bān de tóngxué yě dōu xǐhuan gēn Lǐ lǎoshī xuéxí.',
        meaning: 'Các bạn học lớp chúng tôi cũng đều thích học với cô Lý.',
        chunks: [
          { hanzi: '我们班的同学', pinyin: 'Wǒmen bān de tóngxué', meaning: 'Các bạn lớp chúng tôi' },
          { hanzi: '也都', pinyin: 'yě dōu', meaning: 'cũng đều' },
          { hanzi: '喜欢', pinyin: 'xǐhuan', meaning: 'thích' },
          { hanzi: '跟李老师学习。', pinyin: 'gēn Lǐ lǎoshī xuéxí.', meaning: 'học cùng cô Lý.' },
        ],
      },
      {
        hanzi: '北京和上海都是中国很有名的城市。',
        pinyin: 'Běijīng hé Shànghǎi dōu shì Zhōngguó hěn yǒumíng de chéngshì.',
        meaning: 'Bắc Kinh và Thượng Hải đều là thành phố rất nổi tiếng của Trung Quốc.',
        chunks: [
          { hanzi: '北京和上海', pinyin: 'Běijīng hé Shànghǎi', meaning: 'Bắc Kinh và Thượng Hải' },
          { hanzi: '都是', pinyin: 'dōu shì', meaning: 'đều là' },
          { hanzi: '中国很有名的', pinyin: 'Zhōngguó hěn yǒumíng de', meaning: 'rất nổi tiếng của Trung Quốc' },
          { hanzi: '城市。', pinyin: 'chéngshì.', meaning: 'thành phố.' },
        ],
      },
    ],
  },
  {
    ruleId: 'g-17',
    formulaBlocks: [
      { text: 'Chủ ngữ', tone: 'navy' },
      { text: '+', tone: 'operator' },
      { text: '会 / 能 / 可以', tone: 'gold' },
      { text: '+', tone: 'operator' },
      { text: 'Động từ', tone: 'emerald' },
      { text: '+', tone: 'operator' },
      { text: 'Tân ngữ', tone: 'navy' },
    ],
    mindsetNote:
      'Tiếng Việt dùng chung 1 từ "biết" và "có thể", nhưng tiếng Trung chia rất rạch ròi: 会 là kỹ năng phải học mới làm được (nói ngoại ngữ, bơi); 能 là khả năng thể chất/điều kiện khách quan; 可以 dùng để xin phép lịch sự.',
    trapComparison: {
      wrongHanzi: '我知道说汉语。',
      wrongPinyin: 'Wǒ zhīdao shuō Hànyǔ.',
      wrongLiteral: 'Dịch chữ "biết" sang 知道 (biết thông tin).',
      correctHanzi: '我会说汉语。',
      correctPinyin: 'Wǒ huì shuō Hànyǔ.',
      correctMeaning: 'Tôi biết nói tiếng Hán (kỹ năng đã học).',
      reason: '知道 chỉ dùng cho tin tức/sự thật ("Tôi biết chuyện đó"). Kỹ năng thực hành phải dùng 会.',
    },
    chunkedExamples: [
      {
        hanzi: '我会说汉语，也会用电脑写汉字。',
        pinyin: 'Wǒ huì shuō Hànyǔ, yě huì yòng diànnǎo xiě Hànzì.',
        meaning: 'Tôi biết nói tiếng Hán, cũng biết dùng máy tính gõ chữ Hán.',
        chunks: [
          { hanzi: '我会说汉语，', pinyin: 'Wǒ huì shuō Hànyǔ,', meaning: 'Tôi biết nói tiếng Hán,' },
          { hanzi: '也会', pinyin: 'yě huì', meaning: 'cũng biết' },
          { hanzi: '用电脑', pinyin: 'yòng diànnǎo', meaning: 'dùng máy tính' },
          { hanzi: '写汉字。', pinyin: 'xiě Hànzì.', meaning: 'viết chữ Hán.' },
        ],
      },
      {
        hanzi: '请问，这里可以拍照吗？',
        pinyin: 'Qǐngwèn, zhèlǐ kěyǐ pāizhào ma?',
        meaning: 'Xin hỏi, ở đây có được chụp ảnh không?',
        chunks: [
          { hanzi: '请问，', pinyin: 'Qǐngwèn,', meaning: 'Xin hỏi,' },
          { hanzi: '这里', pinyin: 'zhèlǐ', meaning: 'ở đây' },
          { hanzi: '可以', pinyin: 'kěyǐ', meaning: 'có thể / được phép' },
          { hanzi: '拍照吗？', pinyin: 'pāizhào ma?', meaning: 'chụp ảnh không?' },
        ],
      },
    ],
  },
  {
    ruleId: 'g-18',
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
      'Theo đúng dòng chảy thời gian thực tế: bước chân phải di chuyển tới địa điểm trước (去/来 + Nơi chốn), rồi mới thực hiện hành động mục đích ngay phía sau, KHÔNG cần chèn thêm từ nối "để" ở giữa.',
    trapComparison: {
      wrongHanzi: '我去买书在书店。',
      wrongPinyin: 'Wǒ qù mǎi shū zài shūdiàn.',
      wrongLiteral: 'Dịch xuôi tiếng Việt: Tôi đi mua sách ở hiệu sách.',
      correctHanzi: '我去书店买书。',
      correctPinyin: 'Wǒ qù shūdiàn mǎi shū.',
      correctMeaning: 'Tôi đi hiệu sách mua sách.',
      reason: 'Ghép liền mạch theo trình tự thời gian: 去 + Địa điểm (书店) → Mục đích (买书).',
    },
    chunkedExamples: [
      {
        hanzi: '明天上午我去医院看病，下午回学校上课。',
        pinyin: 'Míngtiān shàngwǔ wǒ qù yīyuàn kànbìng, xiàwǔ huí xuéxiào shàngkè.',
        meaning: 'Sáng mai tôi đi bệnh viện khám bệnh, chiều về trường lên lớp.',
        chunks: [
          { hanzi: '明天上午', pinyin: 'Míngtiān shàngwǔ', meaning: 'Sáng mai' },
          { hanzi: '我去医院', pinyin: 'wǒ qù yīyuàn', meaning: 'tôi đi bệnh viện' },
          { hanzi: '看病，', pinyin: 'kànbìng,', meaning: 'khám bệnh,' },
          { hanzi: '下午回学校上课。', pinyin: 'xiàwǔ huí xuéxiào shàngkè.', meaning: 'chiều về trường lên lớp.' },
        ],
      },
      {
        hanzi: '很多外国留学生来北京学习中国文化。',
        pinyin: 'Hěn duō wàiguó liúxuéshēng lái Běijīng xuéxí Zhōngguó wénhuà.',
        meaning: 'Rất nhiều du học sinh nước ngoài đến Bắc Kinh học văn hóa Trung Quốc.',
        chunks: [
          { hanzi: '很多外国留学生', pinyin: 'Hěn duō wàiguó liúxuéshēng', meaning: 'Nhiều du học sinh nước ngoài' },
          { hanzi: '来北京', pinyin: 'lái Běijīng', meaning: 'đến Bắc Kinh' },
          { hanzi: '学习', pinyin: 'xuéxí', meaning: 'học tập' },
          { hanzi: '中国文化。', pinyin: 'Zhōngguó wénhuà.', meaning: 'văn hóa Trung Quốc.' },
        ],
      },
    ],
  },
  {
    ruleId: 'g-19',
    formulaBlocks: [
      { text: 'Chủ ngữ', tone: 'navy' },
      { text: '+', tone: 'operator' },
      { text: '给 / 跟 + Đối tượng', tone: 'gold' },
      { text: '+', tone: 'operator' },
      { text: 'Động từ', tone: 'emerald' },
      { text: '+', tone: 'operator' },
      { text: 'Tân ngữ', tone: 'navy' },
    ],
    mindsetNote:
      'Người Việt hay nói "Hành động + cho ai / cùng ai" (gọi điện cho bạn, nói chuyện cùng thầy). Tiếng Trung coi đối tượng tiếp nhận/cùng tham gia là điều kiện của hành động nên đặt cụm "给/跟 + Người" LÊN TRƯỚC Động từ.',
    trapComparison: {
      wrongHanzi: '我喝茶跟中国朋友。',
      wrongPinyin: 'Wǒ hē chá gēn Zhōngguó péngyou.',
      wrongLiteral: 'Dịch y hệt tiếng Việt: Tôi uống trà cùng bạn Trung Quốc.',
      correctHanzi: '我跟中国朋友喝茶。',
      correctPinyin: 'Wǒ gēn Zhōngguó péngyou hē chá.',
      correctMeaning: 'Tôi uống trà cùng bạn Trung Quốc.',
      reason: 'Đưa cụm giới từ 跟中国朋友 lên chặn trước động từ 喝茶.',
    },
    chunkedExamples: [
      {
        hanzi: '下班以后，我给你打电话好吗？',
        pinyin: 'Xiàbān yǐhòu, wǒ gěi nǐ dǎ diànhuà hǎo ma?',
        meaning: 'Sau khi tan làm, tôi gọi điện thoại cho bạn nhé?',
        chunks: [
          { hanzi: '下班以后，', pinyin: 'Xiàbān yǐhòu,', meaning: 'Sau khi tan làm,' },
          { hanzi: '我给你', pinyin: 'wǒ gěi nǐ', meaning: 'tôi cho bạn (hướng tới bạn)' },
          { hanzi: '打电话', pinyin: 'dǎ diànhuà', meaning: 'gọi điện thoại' },
          { hanzi: '好吗？', pinyin: 'hǎo ma?', meaning: 'được không?' },
        ],
      },
      {
        hanzi: '我经常跟中国朋友一起练习口语。',
        pinyin: 'Wǒ jīngcháng gēn Zhōngguó péngyou yìqǐ liànxí kǒuyǔ.',
        meaning: 'Tôi thường xuyên cùng bạn Trung Quốc luyện nói khẩu ngữ.',
        chunks: [
          { hanzi: '我经常', pinyin: 'Wǒ jīngcháng', meaning: 'Tôi thường xuyên' },
          { hanzi: '跟中国朋友', pinyin: 'gēn Zhōngguó péngyou', meaning: 'cùng bạn Trung Quốc' },
          { hanzi: '一起练习', pinyin: 'yìqǐ liànxí', meaning: 'cùng luyện tập' },
          { hanzi: '口语。', pinyin: 'kǒuyǔ.', meaning: 'khẩu ngữ.' },
        ],
      },
    ],
  },
  {
    ruleId: 'g-20',
    formulaBlocks: [
      { text: 'Chủ ngữ', tone: 'navy' },
      { text: '+', tone: 'operator' },
      { text: '是', tone: 'gold' },
      { text: '+', tone: 'operator' },
      { text: 'Thời gian / Địa điểm / Cách thức', tone: 'amber' },
      { text: '+', tone: 'operator' },
      { text: 'Động từ + 的', tone: 'emerald' },
    ],
    mindsetNote:
      'Cả hai người nói đều đã biết sự việc xảy ra rồi (ví dụ: biết anh ta đã tới Bắc Kinh), nên khung 是……的 giống như chiếc đèn rọi kẹp vào phần ở giữa để nhấn mạnh "Vào lúc nào / Ở đâu / Bằng cách nào".',
    trapComparison: {
      wrongHanzi: '我是坐飞机来北京了。',
      wrongPinyin: 'Wǒ shì zuò fēijī lái Běijīng le.',
      wrongLiteral: 'Mở đầu bằng 是 nhưng cuối câu lại chốt bằng 了.',
      correctHanzi: '我是坐飞机来北京的。',
      correctPinyin: 'Wǒ shì zuò fēijī lái Běijīng de.',
      correctMeaning: 'Tôi đến Bắc Kinh bằng máy bay đấy.',
      reason: 'Khung nhấn mạnh đã mở bằng 是 ở trước thì bắt buộc đóng lại bằng 的 ở cuối câu.',
    },
    chunkedExamples: [
      {
        hanzi: '我是去年九月坐飞机来北京的。',
        pinyin: 'Wǒ shì qùnián jiǔ yuè zuò fēijī lái Běijīng de.',
        meaning: 'Tôi đến Bắc Kinh bằng máy bay vào tháng 9 năm ngoái.',
        chunks: [
          { hanzi: '我是', pinyin: 'Wǒ shì', meaning: 'Tôi (nhấn mạnh)' },
          { hanzi: '去年九月', pinyin: 'qùnián jiǔ yuè', meaning: 'tháng 9 năm ngoái' },
          { hanzi: '坐飞机', pinyin: 'zuò fēijī', meaning: 'ngồi máy bay' },
          { hanzi: '来北京的。', pinyin: 'lái Běijīng de.', meaning: 'đến Bắc Kinh.' },
        ],
      },
      {
        hanzi: '这本教材是在网上书店买的。',
        pinyin: 'Zhè běn jiàocái shì zài wǎngshàng shūdiàn mǎi de.',
        meaning: 'Cuốn giáo trình này được mua tại hiệu sách trực tuyến.',
        chunks: [
          { hanzi: '这本教材', pinyin: 'Zhè běn jiàocái', meaning: 'Cuốn giáo trình này' },
          { hanzi: '是在网上书店', pinyin: 'shì zài wǎngshàng shūdiàn', meaning: 'là ở hiệu sách online' },
          { hanzi: '买的。', pinyin: 'mǎi de.', meaning: 'mua đấy.' },
        ],
      },
    ],
  },
  {
    ruleId: 'g-21',
    formulaBlocks: [
      { text: 'Đối tượng A', tone: 'navy' },
      { text: '+', tone: 'operator' },
      { text: '比 (bǐ)', tone: 'gold' },
      { text: '+', tone: 'operator' },
      { text: 'Đối tượng B', tone: 'emerald' },
      { text: '+', tone: 'operator' },
      { text: 'Tính từ', tone: 'amber' },
      { text: '+', tone: 'operator' },
      { text: '一点儿 / 得多', tone: 'gold' },
    ],
    mindsetNote:
      'Tiếng Việt nói "cao hơn anh ấy" (Tính từ trước, đối tượng B sau). Tiếng Trung đưa cán cân "A so với B" lên trước, rồi mới nêu kết quả so sánh (Tính từ) ở cuối; mức độ hơn ít hay nhiều đặt SAU tính từ.',
    trapComparison: {
      wrongHanzi: '他比我很高。',
      wrongPinyin: 'Tā bǐ wǒ hěn gāo.',
      wrongLiteral: 'Ghép 很 vào sau 比 theo thói quen đặt 很 trước tính từ.',
      correctHanzi: '他比我高得多。',
      correctPinyin: 'Tā bǐ wǒ gāo de duō.',
      correctMeaning: 'Anh ấy cao hơn tôi rất nhiều.',
      reason: 'Cấm dùng 很/非常 trước tính từ trong câu 比. Muốn nói "hơn nhiều" phải thêm 得多 hoặc 多了 ở SAU tính từ.',
    },
    chunkedExamples: [
      {
        hanzi: '今天的天气比昨天暖和一点儿。',
        pinyin: 'Jīntiān de tiānqì bǐ zuótiān nuǎnhuo yìdiǎnr.',
        meaning: 'Thời tiết hôm nay ấm hơn hôm qua một chút.',
        chunks: [
          { hanzi: '今天的天气', pinyin: 'Jīntiān de tiānqì', meaning: 'Thời tiết hôm nay' },
          { hanzi: '比昨天', pinyin: 'bǐ zuótiān', meaning: 'so với hôm qua' },
          { hanzi: '暖和', pinyin: 'nuǎnhuo', meaning: 'ấm áp hơn' },
          { hanzi: '一点儿。', pinyin: 'yìdiǎnr.', meaning: 'một chút.' },
        ],
      },
      {
        hanzi: '坐地铁比骑自行车快得多。',
        pinyin: 'Zuò dìtiě bǐ qí zìxíngchē kuài de duō.',
        meaning: 'Đi tàu điện ngầm nhanh hơn đi xe đạp nhiều.',
        chunks: [
          { hanzi: '坐地铁', pinyin: 'Zuò dìtiě', meaning: 'Đi tàu điện ngầm' },
          { hanzi: '比骑自行车', pinyin: 'bǐ qí zìxíngchē', meaning: 'so với đạp xe đạp' },
          { hanzi: '快', pinyin: 'kuài', meaning: 'nhanh hơn' },
          { hanzi: '得多。', pinyin: 'de duō.', meaning: 'rất nhiều.' },
        ],
      },
    ],
  },
  {
    ruleId: 'g-22',
    formulaBlocks: [
      { text: 'Chủ ngữ', tone: 'navy' },
      { text: '+', tone: 'operator' },
      { text: '正在 / 在', tone: 'gold' },
      { text: '+', tone: 'operator' },
      { text: 'Động từ', tone: 'emerald' },
      { text: '+', tone: 'operator' },
      { text: '(Tân ngữ) + 呢', tone: 'amber' },
    ],
    mindsetNote:
      'Khung 在/正在……呢 diễn tả bức ảnh chụp khoảnh khắc ngay tại giây phút đang nói. Lưu ý phân biệt 在 (ở) với 在 + Động từ (đang); nếu vừa chỉ nơi chốn vừa chỉ đang làm, gộp chung làm 1 chữ 在 là được (我在厨房做饭呢).',
    trapComparison: {
      wrongHanzi: '妈妈正在做了晚饭。',
      wrongPinyin: 'Māma zhèngzài zuò le wǎnfàn.',
      wrongLiteral: 'Ghép "đang làm" (正在) chung với "đã xong" (了).',
      correctHanzi: '妈妈正在做晚饭呢。',
      correctPinyin: 'Māma zhèngzài zuò wǎnfàn ne.',
      correctMeaning: 'Mẹ đang nấu bữa tối đấy.',
      reason: 'Hành động đang diễn ra (正在) xung đột với sự hoàn tất (了), phải bỏ 了 và có thể thêm 呢.',
    },
    chunkedExamples: [
      {
        hanzi: '妈妈正在厨房里做晚饭呢。',
        pinyin: 'Māma zhèngzài chúfáng lǐ zuò wǎnfàn ne.',
        meaning: 'Mẹ đang nấu bữa tối trong bếp đấy.',
        chunks: [
          { hanzi: '妈妈', pinyin: 'Māma', meaning: 'Mẹ' },
          { hanzi: '正在', pinyin: 'zhèngzài', meaning: 'đang' },
          { hanzi: '厨房里', pinyin: 'chúfáng lǐ', meaning: 'trong phòng bếp' },
          { hanzi: '做晚饭呢。', pinyin: 'zuò wǎnfàn ne.', meaning: 'nấu bữa tối đấy.' },
        ],
      },
      {
        hanzi: '弟弟在复习明天考试的生词。',
        pinyin: 'Dìdi zài fùxí míngtiān kǎoshì de shēngcí.',
        meaning: 'Em trai đang ôn từ mới cho bài thi ngày mai.',
        chunks: [
          { hanzi: '弟弟', pinyin: 'Dìdi', meaning: 'Em trai' },
          { hanzi: '在复习', pinyin: 'zài fùxí', meaning: 'đang ôn tập' },
          { hanzi: '明天考试的', pinyin: 'míngtiān kǎoshì de', meaning: 'của bài thi ngày mai' },
          { hanzi: '生词。', pinyin: 'shēngcí.', meaning: 'từ mới.' },
        ],
      },
    ],
  },
  {
    ruleId: 'g-23',
    formulaBlocks: [
      { text: 'Chủ ngữ', tone: 'navy' },
      { text: '+', tone: 'operator' },
      { text: 'Động từ + Tân ngữ', tone: 'emerald' },
      { text: '+', tone: 'operator' },
      { text: 'Lặp Động từ + 得', tone: 'gold' },
      { text: '+', tone: 'operator' },
      { text: '很 + Tính từ', tone: 'amber' },
    ],
    mindsetNote:
      'Chữ 得 là chiếc móc chỉ gắn thẳng vào ngay sau ĐỘNG TỪ (写得, 说得). Do đó nếu động từ lỡ kéo theo Tân ngữ phía sau (说汉语, 写汉字), ta buộc phải lặp lại Động từ một lần nữa rồi mới móc 得 vào.',
    trapComparison: {
      wrongHanzi: '他说汉语得非常流利。',
      wrongPinyin: 'Tā shuō Hànyǔ de fēicháng liúlì.',
      wrongLiteral: 'Gắn thẳng 得 sau tân ngữ 汉语 theo thứ tự tiếng Việt.',
      correctHanzi: '他说汉语说得非常流利。',
      correctPinyin: 'Tā shuō Hànyǔ shuō de fēicháng liúlì.',
      correctMeaning: 'Anh ấy nói tiếng Hán rất lưu loát.',
      reason: 'Phải lặp lại động từ 说 ngay trước 得 (说汉语说得...) hoặc đưa 汉语 lên đầu câu.',
    },
    chunkedExamples: [
      {
        hanzi: '他说汉语说得非常流利、自然。',
        pinyin: 'Tā shuō Hànyǔ shuō de fēicháng liúlì, zìrán.',
        meaning: 'Anh ấy nói tiếng Hán rất lưu loát, tự nhiên.',
        chunks: [
          { hanzi: '他', pinyin: 'Tā', meaning: 'Anh ấy' },
          { hanzi: '说汉语', pinyin: 'shuō Hànyǔ', meaning: 'nói tiếng Hán' },
          { hanzi: '说得', pinyin: 'shuō de', meaning: 'nói (đánh giá mức độ)' },
          { hanzi: '非常流利、自然。', pinyin: 'fēicháng liúlì, zìrán.', meaning: 'rất lưu loát, tự nhiên.' },
        ],
      },
      {
        hanzi: '妹妹写汉字写得比我好看多了。',
        pinyin: 'Mèimei xiě Hànzì xiě de bǐ wǒ hǎokàn duō le.',
        meaning: 'Em gái viết chữ Hán đẹp hơn tôi nhiều.',
        chunks: [
          { hanzi: '妹妹', pinyin: 'Mèimei', meaning: 'Em gái' },
          { hanzi: '写汉字', pinyin: 'xiě Hànzì', meaning: 'viết chữ Hán' },
          { hanzi: '写得', pinyin: 'xiě de', meaning: 'viết (mức độ)' },
          { hanzi: '比我好看多了。', pinyin: 'bǐ wǒ hǎokàn duō le.', meaning: 'đẹp hơn tôi nhiều.' },
        ],
      },
    ],
  },
  {
    ruleId: 'g-24',
    formulaBlocks: [
      { text: '因为 / 虽然', tone: 'gold' },
      { text: 'Vế 1', tone: 'navy' },
      { text: '，', tone: 'operator' },
      { text: '所以 / 但是', tone: 'amber' },
      { text: 'Vế 2', tone: 'emerald' },
    ],
    mindsetNote:
      'Người Việt hay nói "tuy... nhưng" và "vì... nên" giống hệt cặp liên từ tiếng Trung. Điểm khác biệt tinh tế: trong tiếng Trung chuẩn, cặp 因为……，所以…… và 虽然……，但是…… đi trọn bộ cả 2 chữ cực kỳ phổ biến, không hề bị coi là lặp thừa.',
    trapComparison: {
      wrongHanzi: '虽然今天很冷，所以我不出门。',
      wrongPinyin: 'Suīrán jīntiān hěn lěng, suǒyǐ wǒ bù chūmén.',
      wrongLiteral: 'Ghép nhầm đầu "Tuy" (虽然) với đuôi "nên" (所以).',
      correctHanzi: '因为今天很冷，所以我不出门。',
      correctPinyin: 'Yīnwèi jīntiān hěn lěng, suǒyǐ wǒ bù chūmén.',
      correctMeaning: 'Vì hôm nay rất lạnh nên tôi không ra ngoài.',
      reason: 'Phải bắt đúng cặp: 因为 đi với 所以 (Vì–Nên); 虽然 đi với 但是 (Tuy–Nhưng).',
    },
    chunkedExamples: [
      {
        hanzi: '因为外边下大雨，所以我们坐出租车去车站。',
        pinyin: 'Yīnwèi wàibian xià dàyǔ, suǒyǐ wǒmen zuò chūzūchē qù chēzhàn.',
        meaning: 'Vì ngoài trời mưa to nên chúng tôi bắt taxi ra nhà ga.',
        chunks: [
          { hanzi: '因为', pinyin: 'Yīnwèi', meaning: 'Vì' },
          { hanzi: '外边下大雨，', pinyin: 'wàibian xià dàyǔ,', meaning: 'ngoài trời mưa to,' },
          { hanzi: '所以', pinyin: 'suǒyǐ', meaning: 'nên' },
          { hanzi: '我们坐出租车去车站。', pinyin: 'wǒmen zuò chūzūchē qù chēzhàn.', meaning: 'chúng tôi đi taxi tới nhà ga.' },
        ],
      },
      {
        hanzi: '汉语声调虽然有点儿难，但是学起来很有意思。',
        pinyin: 'Hànyǔ shēngdiào suīrán yǒudiǎnr nán, dànshì xué qǐlái hěn yǒuyìsi.',
        meaning: 'Thanh điệu tiếng Hán tuy hơi khó nhưng học lên rất thú vị.',
        chunks: [
          { hanzi: '汉语声调', pinyin: 'Hànyǔ shēngdiào', meaning: 'Thanh điệu tiếng Hán' },
          { hanzi: '虽然有点儿难，', pinyin: 'suīrán yǒudiǎnr nán,', meaning: 'tuy có hơi khó,' },
          { hanzi: '但是', pinyin: 'dànshì', meaning: 'nhưng mà' },
          { hanzi: '学起来很有意思。', pinyin: 'xué qǐlái hěn yǒuyìsi.', meaning: 'học lên rất thú vị.' },
        ],
      },
    ],
  },
  {
    ruleId: 'g-25',
    formulaBlocks: [
      { text: '又 + Tính từ 1 + 又 + Tính từ 2', tone: 'gold' },
      { text: '|', tone: 'operator' },
      { text: 'Động từ + 一下 (làm một lát)', tone: 'emerald' },
    ],
    mindsetNote:
      '又……又…… liệt kê 2 đặc điểm xảy ra đồng thời trên cùng một sự vật (vừa rẻ vừa ngon). Còn thêm 一下 sau động từ giúp giảm bớt độ nặng nề, biến yêu cầu thành lời nhờ thân thiện ("nghỉ ngơi chút nhé", "xem giúp một lát").',
    trapComparison: {
      wrongHanzi: '那件衣服又贵又便宜。',
      wrongPinyin: 'Nà jiàn yīfu yòu guì yòu piányi.',
      wrongLiteral: 'Ghép hai tính từ trái nghĩa hoàn toàn vào mẫu 又……又……',
      correctHanzi: '那件衣服又好看又便宜。',
      correctPinyin: 'Nà jiàn yīfu yòu hǎokàn yòu piányi.',
      correctMeaning: 'Chiếc áo đó vừa đẹp vừa rẻ.',
      reason: 'Hai tính từ đi sau 又 phải cùng sắc thái tích cực (đẹp + rẻ) hoặc cùng tiêu cực (đắt + xấu).',
    },
    chunkedExamples: [
      {
        hanzi: '这家餐厅的菜又便宜又好吃，大家都很喜欢。',
        pinyin: 'Zhè jiā cāntīng de cài yòu piányi yòu hǎochī, dàjiā dōu hěn xǐhuan.',
        meaning: 'Món ăn của nhà hàng này vừa rẻ vừa ngon, mọi người đều rất thích.',
        chunks: [
          { hanzi: '这家餐厅的菜', pinyin: 'Zhè jiā cāntīng de cài', meaning: 'Món ăn của nhà hàng này' },
          { hanzi: '又便宜', pinyin: 'yòu piányi', meaning: 'vừa rẻ' },
          { hanzi: '又好吃，', pinyin: 'yòu hǎochī,', meaning: 'vừa ngon,' },
          { hanzi: '大家都很喜欢。', pinyin: 'dàjiā dōu hěn xǐhuan.', meaning: 'mọi người đều rất thích.' },
        ],
      },
      {
        hanzi: '请大家休息一下，十分钟后我们继续练习。',
        pinyin: 'Qǐng dàjiā xiūxi yíxià, shí fēnzhōng hòu wǒmen jìxù liànxí.',
        meaning: 'Mời mọi người nghỉ ngơi một lát, 10 phút sau chúng ta tiếp tục luyện tập.',
        chunks: [
          { hanzi: '请大家', pinyin: 'Qǐng dàjiā', meaning: 'Mời mọi người' },
          { hanzi: '休息一下，', pinyin: 'xiūxi yíxià,', meaning: 'nghỉ ngơi một lát,' },
          { hanzi: '十分钟后', pinyin: 'shí fēnzhōng hòu', meaning: '10 phút sau' },
          { hanzi: '我们继续练习。', pinyin: 'wǒmen jìxù liànxí.', meaning: 'chúng ta tiếp tục luyện tập.' },
        ],
      },
    ],
  },
];

export const HSK1_GRAMMAR_4_LAYERS_BY_ID: Record<string, Grammar4LayerAnalysis> =
  Object.fromEntries(HSK1_GRAMMAR_4_LAYERS.map((item) => [item.ruleId, item]));
