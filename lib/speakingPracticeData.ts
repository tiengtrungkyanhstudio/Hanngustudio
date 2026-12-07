export type SpeakingCategory =
  | 'Thanh điệu & Âm khó'
  | 'Giao tiếp ngắn HSK 1–2'
  | 'Câu ghép HSK 3'
  | 'Đoạn hội thoại dài';

export interface SpeakingSampleItem {
  id: string;
  category: SpeakingCategory;
  title: string;
  hanzi: string;
  meaning: string;
  focusTip: string;
}

export interface GrammarQuickExample {
  id: string;
  label: string;
  text: string;
  hint: string;
}

export const SPEAKING_CATEGORIES: ReadonlyArray<{
  id: SpeakingCategory;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'Thanh điệu & Âm khó',
    shortLabel: 'Thanh điệu & Âm khó',
    description: 'Luyện phân biệt 4 thanh điệu và các cặp âm zh/z, ch/c, sh/s, q/ch, x/s, n/l',
  },
  {
    id: 'Giao tiếp ngắn HSK 1–2',
    shortLabel: 'Giao tiếp HSK 1–2',
    description: 'Mẫu câu hỏi đường, mua sắm, gọi món và giao tiếp hàng ngày',
  },
  {
    id: 'Câu ghép HSK 3',
    shortLabel: 'Câu ghép HSK 3',
    description: 'Câu nối 因为…所以, 虽然…但是, câu chữ 把, câu so sánh 比',
  },
  {
    id: 'Đoạn hội thoại dài',
    shortLabel: 'Đoạn hội thoại dài',
    description: 'Đoạn văn 2–4 câu rèn hơi thở, ngắt nhịp và ngữ điệu tự nhiên',
  },
];

export const GRAMMAR_QUICK_EXAMPLES: ReadonlyArray<GrammarQuickExample> = [
  {
    id: 'err-shi-adj',
    label: 'Thừa "是" trước tính từ',
    text: '我是很好，你呢？',
    hint: 'Lỗi hay gặp: thêm "是" trước tính từ "很好"',
  },
  {
    id: 'err-time-end',
    label: 'Trạng ngữ thời gian cuối câu',
    text: '我去图书馆看书明天。',
    hint: 'Lỗi hay gặp: đặt "明天" sau động từ',
  },
  {
    id: 'err-zai-place',
    label: 'Vị trí "在 + địa điểm"',
    text: '我学习汉语在北京大学。',
    hint: 'Lỗi hay gặp: đặt "在北京大学" cuối câu',
  },
  {
    id: 'err-bi-hen',
    label: 'Dùng "很" trong câu so sánh 比',
    text: '今天比昨天很冷。',
    hint: 'Lỗi hay gặp: dùng "很" cùng chữ "比"',
  },
  {
    id: 'err-measure',
    label: 'Thiếu lượng từ / dùng nhầm 二',
    text: '我想买二书和三苹果。',
    hint: 'Lỗi hay gặp: thiếu lượng từ 本/个 và dùng 二 thay vì 两',
  },
  {
    id: 'err-youdianr',
    label: 'Nhầm "有点儿" và "一点儿"',
    text: '这件衣服一点儿贵，我想看有点儿别的。',
    hint: 'Lỗi hay gặp: đảo ngược cách dùng 一点儿 và 有点儿',
  },
];

export const SPEAKING_PRACTICE_SAMPLES: ReadonlyArray<SpeakingSampleItem> = [
  // 1. Thanh điệu & Âm khó (12 items)
  {
    id: 'tone-01',
    category: 'Thanh điệu & Âm khó',
    title: 'Bốn thanh điệu cơ bản (mā má mǎ mà)',
    hanzi: '妈妈骑马，马慢，妈妈骂马。',
    meaning: 'Mẹ cưỡi ngựa, ngựa đi chậm, mẹ mắng ngựa.',
    focusTip: 'Giữ rõ thanh 1 (mā) ngang cao và thanh 4 (mà) dứt khoát.',
  },
  {
    id: 'tone-02',
    category: 'Thanh điệu & Âm khó',
    title: 'Phân biệt âm đầu lưỡi z / zh (số 4 và số 10)',
    hanzi: '四是四，十是十，十四是十四，四十是四十。',
    meaning: 'Bốn là bốn, mười là mười, mười bốn là mười bốn, bốn mươi là bốn mươi.',
    focusTip: 'sì (thẳng lưỡi, thanh 4) khác với shí (cong lưỡi, thanh 2).',
  },
  {
    id: 'tone-03',
    category: 'Thanh điệu & Âm khó',
    title: 'Phân biệt âm mặt lưỡi j / q / x',
    hanzi: '七月七日，我去超市买西瓜和香蕉。',
    meaning: 'Ngày 7 tháng 7, tôi đi siêu thị mua dưa hấu và chuối.',
    focusTip: 'Chú ý bật hơi ở qī (七) và qù (去), cong lưỡi ở chāo (超).',
  },
  {
    id: 'tone-04',
    category: 'Thanh điệu & Âm khó',
    title: 'Phân biệt thanh mẫu n / l',
    hanzi: '牛奶和绿茶，你喜欢喝哪一种？',
    meaning: 'Sữa bò và trà xanh, bạn thích uống loại nào?',
    focusTip: 'niúnǎi (âm mũi n) phân biệt rõ với lǜchá (âm bên l + vận mẫu ü).',
  },
  {
    id: 'tone-05',
    category: 'Thanh điệu & Âm khó',
    title: 'Luyện âm cong lưỡi ch / sh và p / t bật hơi',
    hanzi: '吃葡萄不吐葡萄皮，不吃葡萄倒吐葡萄皮。',
    meaning: 'Ăn nho không nhả vỏ nho, không ăn nho lại nhả vỏ nho.',
    focusTip: 'Bật hơi rõ chữ 吃 (chī), 吐 (tǔ), 皮 (pí), 葡 (pú).',
  },
  {
    id: 'tone-06',
    category: 'Thanh điệu & Âm khó',
    title: 'Phân biệt âm mũi trước -n và mũi sau -ng',
    hanzi: '今天天气真晴朗，风景非常漂亮。',
    meaning: 'Thời tiết hôm nay thật quang đãng, phong cảnh vô cùng đẹp.',
    focusTip: 'jīntiān (-n) khép lưỡi gọn; qínglǎng, fēngjǐng (-ng) vang cuống họng.',
  },
  {
    id: 'tone-07',
    category: 'Thanh điệu & Âm khó',
    title: 'Biến điệu thanh 3 liên tiếp',
    hanzi: '你好，我也很好，请问你想买什么水果？',
    meaning: 'Xin chào, tôi cũng rất khỏe, xin hỏi bạn muốn mua hoa quả gì?',
    focusTip: '你好 đọc thành ní hǎo; 我也很好 đọc lướt nhẹ ở các âm tiết trước.',
  },
  {
    id: 'tone-08',
    category: 'Thanh điệu & Âm khó',
    title: 'Biến điệu của 一 (yī) và 不 (bù)',
    hanzi: '我一个人去不去都可以，一点儿也不累。',
    meaning: 'Tôi đi một mình hay không đều được, một chút cũng không mệt.',
    focusTip: '一个 (yí gè), 不去 (bú qù), 一点儿 (yì diǎnr) biến điệu tự nhiên.',
  },
  {
    id: 'tone-09',
    category: 'Thanh điệu & Âm khó',
    title: 'Luyện thanh mẫu zh / ch / sh',
    hanzi: '早上起床以后，我先吃早饭再看报纸。',
    meaning: 'Sau khi thức dậy buổi sáng, tôi ăn sáng trước rồi mới đọc báo.',
    focusTip: 'Phân biệt zǎo (z) với zhǐ (zh) và chī (ch).',
  },
  {
    id: 'tone-10',
    category: 'Thanh điệu & Âm khó',
    title: 'Luyện vần tròn môi ü và ju / qu / xu',
    hanzi: '外面下着小雨，我们去图书馆看书吧。',
    meaning: 'Bên ngoài đang mưa nhỏ, chúng ta đến thư viện đọc sách nhé.',
    focusTip: 'yǔ (雨) và qù (去) giữ khẩu hình môi tròn nhỏ.',
  },
  {
    id: 'tone-11',
    category: 'Thanh điệu & Âm khó',
    title: 'Luyện âm cuốn lưỡi 儿化 (érhuà)',
    hanzi: '请你等一会儿，我马上就过来这儿。',
    meaning: 'Xin bạn đợi một chút, tôi qua đây ngay bây giờ.',
    focusTip: 'Cuốn nhẹ đầu lưỡi ở cuối 一会儿 (yíhuìr) và 这儿 (zhèr).',
  },
  {
    id: 'tone-12',
    category: 'Thanh điệu & Âm khó',
    title: 'Cặp âm r / l và sh / s',
    hanzi: '认识你真高兴，这里的老师和同学都很热情。',
    meaning: 'Rất vui được làm quen với bạn, thầy cô và bạn học ở đây đều rất nhiệt tình.',
    focusTip: 'rènshi (r), lǎoshī (l + sh), rèqíng (r) đọc rõ nét.',
  },

  // 2. Giao tiếp ngắn HSK 1–2 (12 items)
  {
    id: 'hsk12-01',
    category: 'Giao tiếp ngắn HSK 1–2',
    title: 'Hỏi tên và quốc tịch',
    hanzi: '你好，我叫明安，我是越南人，很高兴认识你。',
    meaning: 'Xin chào, tôi tên Minh An, tôi là người Việt Nam, rất vui được làm quen với bạn.',
    focusTip: 'Ngắt nhịp nhẹ sau dấu phẩy, giữ thanh 4 rõ ở 叫 và 越.',
  },
  {
    id: 'hsk12-02',
    category: 'Giao tiếp ngắn HSK 1–2',
    title: 'Hỏi giá cả ở cửa hàng',
    hanzi: '请问，这件衣服多少钱？可以便宜一点儿吗？',
    meaning: 'Xin hỏi, chiếc áo này bao nhiêu tiền? Có thể rẻ hơn một chút không?',
    focusTip: 'Lên giọng tự nhiên ở cuối câu hỏi 吗.',
  },
  {
    id: 'hsk12-03',
    category: 'Giao tiếp ngắn HSK 1–2',
    title: 'Gọi món trong quán ăn',
    hanzi: '服务员，我要一碗牛肉面和一杯热茶。',
    meaning: 'Phục vụ ơi, cho tôi một bát mì bò và một cốc trà nóng.',
    focusTip: 'Chú ý biến điệu 一碗 (yì wǎn) và 一杯 (yì bēi).',
  },
  {
    id: 'hsk12-04',
    category: 'Giao tiếp ngắn HSK 1–2',
    title: 'Hỏi đường đến ga tàu điện ngầm',
    hanzi: '请问，地铁站在哪儿？离这里远不远？',
    meaning: 'Xin hỏi, ga tàu điện ngầm ở đâu? Có xa đây không?',
    focusTip: 'Âm 站 (zhàn) thanh 4 cong lưỡi, 远 (yuǎn) thanh 3 trầm.',
  },
  {
    id: 'hsk12-05',
    category: 'Giao tiếp ngắn HSK 1–2',
    title: 'Hẹn giờ gặp mặt cuối tuần',
    hanzi: '明天上午九点半，我们在学校门口见面吧。',
    meaning: 'Sáng mai lúc 9 rưỡi, chúng ta gặp nhau ở cổng trường nhé.',
    focusTip: 'Giữ nhịp đều ở cụm thời gian 明天上午九点半.',
  },
  {
    id: 'hsk12-06',
    category: 'Giao tiếp ngắn HSK 1–2',
    title: 'Nói về thời tiết hôm nay',
    hanzi: '今天天气有点儿冷，你出门记得多穿衣服。',
    meaning: 'Thời tiết hôm nay hơi lạnh, bạn ra ngoài nhớ mặc thêm áo.',
    focusTip: '有点儿 (yǒudiǎnr) nhấn nhẹ, thanh 3 ở 冷 (lěng) giữ rõ.',
  },
  {
    id: 'hsk12-07',
    category: 'Giao tiếp ngắn HSK 1–2',
    title: 'Hỏi thăm sức khỏe và công việc',
    hanzi: '最近工作忙不忙？一定要注意休息啊。',
    meaning: 'Dạo này công việc có bận không? Nhất định phải chú ý nghỉ ngơi nhé.',
    focusTip: '忙 (máng) thanh 2 lên giọng, 一定 (yídìng) biến điệu thanh 2.',
  },
  {
    id: 'hsk12-08',
    category: 'Giao tiếp ngắn HSK 1–2',
    title: 'Chia sẻ sở thích học tiếng Trung',
    hanzi: '我每天早上都听中文录音，练习说普通话。',
    meaning: 'Mỗi sáng tôi đều nghe file ghi âm tiếng Trung và luyện nói tiếng phổ thông.',
    focusTip: '都 (dōu) và 听 (tīng) đọc rõ thanh 1.',
  },
  {
    id: 'hsk12-09',
    category: 'Giao tiếp ngắn HSK 1–2',
    title: 'Xin lỗi và cảm ơn lịch sự',
    hanzi: '不好意思，我来晚了，让你久等了。',
    meaning: 'Xin lỗi, tôi đến muộn rồi, để bạn phải đợi lâu.',
    focusTip: '意思 (yìsi) và 了 (le) đọc khinh thanh nhẹ.',
  },
  {
    id: 'hsk12-10',
    category: 'Giao tiếp ngắn HSK 1–2',
    title: 'Đặt phòng khách sạn',
    hanzi: '我想预订一间安静一点儿的双人房，住三个晚上。',
    meaning: 'Tôi muốn đặt một phòng đôi yên tĩnh hơn một chút, ở ba đêm.',
    focusTip: '预订 (yùdìng) hai thanh 4 dứt khoát; 安静 (ānjìng).',
  },
  {
    id: 'hsk12-11',
    category: 'Giao tiếp ngắn HSK 1–2',
    title: 'Hỏi về phương tiện đi lại',
    hanzi: '你平时坐公共汽车还是骑自行车去上班？',
    meaning: 'Bình thường bạn đi xe buýt hay đi xe đạp đi làm?',
    focusTip: 'Phân biệt 坐 (zuò) và 车 (chē), 自行车 (zìxíngchē).',
  },
  {
    id: 'hsk12-12',
    category: 'Giao tiếp ngắn HSK 1–2',
    title: 'Khen món ăn ngon',
    hanzi: '这家饭馆的菜真好吃，特别是麻婆豆腐。',
    meaning: 'Món ăn của nhà hàng này thật ngon, đặc biệt là đậu phụ Tứ Xuyên.',
    focusTip: 'Chú ý bật hơi 菜 (cài) và 吃 (chī), 特别 (tèbié).',
  },

  // 3. Câu ghép HSK 3 (10 items)
  {
    id: 'hsk3-01',
    category: 'Câu ghép HSK 3',
    title: 'Cấu trúc nguyên nhân – kết quả 因为…所以…',
    hanzi: '因为今天下大雨，所以我们决定在家里看电影，不出去玩了。',
    meaning: 'Vì hôm nay trời mưa to nên chúng tôi quyết định ở nhà xem phim, không ra ngoài chơi nữa.',
    focusTip: 'Nhấn nhẹ ở cặp liên từ 因为 và 所以.',
  },
  {
    id: 'hsk3-02',
    category: 'Câu ghép HSK 3',
    title: 'Cấu trúc nhượng bộ 虽然…但是…',
    hanzi: '虽然汉字写起来有点儿难，但是只要每天练习，就会越写越漂亮。',
    meaning: 'Tuy viết chữ Hán hơi khó, nhưng chỉ cần luyện tập mỗi ngày thì sẽ viết càng ngày càng đẹp.',
    focusTip: 'Ngắt hơi sau 难, giữ thanh 4 ở 但是 (dànshì).',
  },
  {
    id: 'hsk3-03',
    category: 'Câu ghép HSK 3',
    title: 'Câu chữ 把 (bǎ)',
    hanzi: '请把桌子上的那本汉语词典拿给我，顺便把门关上。',
    meaning: 'Làm ơn đưa giúp tôi cuốn từ điển tiếng Hán trên bàn, tiện thể đóng cửa lại.',
    focusTip: '把 (bǎ) và 本 (běn) giữ rõ thanh 3.',
  },
  {
    id: 'hsk3-04',
    category: 'Câu ghép HSK 3',
    title: 'Câu so sánh 比 với bổ ngữ mức độ',
    hanzi: '我觉得今年夏天的天气比去年热得多，空调几乎每天都要开。',
    meaning: 'Tôi thấy thời tiết mùa hè năm nay nóng hơn năm ngoái nhiều, điều hòa hầu như ngày nào cũng phải bật.',
    focusTip: 'Cụm 热得多 (rè de duō): 的 đọc khinh thanh nhẹ.',
  },
  {
    id: 'hsk3-05',
    category: 'Câu ghép HSK 3',
    title: 'Cấu trúc tăng tiến 不但…而且…',
    hanzi: '王老师不但普通话说得非常标准，而且对学生也特别有耐心。',
    meaning: 'Thầy Vương không những nói tiếng phổ thông rất chuẩn mà còn đặc biệt kiên nhẫn với học sinh.',
    focusTip: 'Đọc mạch lạc ở bổ ngữ trạng thái 说得非常标准.',
  },
  {
    id: 'hsk3-06',
    category: 'Câu ghép HSK 3',
    title: 'Cấu trúc song hành 一边…一边…',
    hanzi: '周末的时候，我常常一边喝乌龙茶，一边听中文播客。',
    meaning: 'Vào cuối tuần, tôi thường vừa uống trà Ô Long vừa nghe podcast tiếng Trung.',
    focusTip: '一边 (yìbiān) thanh 4 + thanh 1 đọc dứt khoát.',
  },
  {
    id: 'hsk3-07',
    category: 'Câu ghép HSK 3',
    title: 'Cấu trúc điều kiện 如果…就…',
    hanzi: '如果你有空的话，下个星期六我们一起去爬山，顺便拍几张照片。',
    meaning: 'Nếu bạn có thời gian rảnh, thứ Bảy tuần sau chúng mình cùng đi leo núi, tiện thể chụp vài tấm ảnh.',
    focusTip: 'Lên nhẹ ở 的话, đọc mượt cụm 一起去爬山.',
  },
  {
    id: 'hsk3-08',
    category: 'Câu ghép HSK 3',
    title: 'Cấu trúc chỉ thứ tự 先…再…然后…',
    hanzi: '每天晚上我先复习今天学过的生词，再朗读课文，然后才睡觉。',
    meaning: 'Mỗi tối tôi ôn lại từ mới đã học hôm nay trước, rồi đọc to bài khóa, sau đó mới đi ngủ.',
    focusTip: 'Nhấn nhịp tại 先, 再, 然后 để câu mạch lạc.',
  },
  {
    id: 'hsk3-09',
    category: 'Câu ghép HSK 3',
    title: 'Cấu trúc 除了…以外，还…',
    hanzi: '除了学习课本上的知识以外，我还经常用软件练习发音和对话。',
    meaning: 'Ngoài việc học kiến thức trong sách giáo khoa ra, tôi còn thường dùng phần mềm luyện phát âm và hội thoại.',
    focusTip: 'Ngoài 以外 (yǐwài), chú ý âm x ở 学习 (xuéxí) và 经常 (jīngcháng).',
  },
  {
    id: 'hsk3-10',
    category: 'Câu ghép HSK 3',
    title: 'Cấu trúc diễn tả thay đổi 越来越…',
    hanzi: '练习了一段时间以后，我的汉语听力越来越好，说话也更自信了。',
    meaning: 'Sau khi luyện tập một thời gian, khả năng nghe tiếng Hán của tôi ngày càng tốt, nói chuyện cũng tự tin hơn.',
    focusTip: '自 (zì) và 信 (xìn) thanh 4 rõ ràng, ngữ điệu tự nhiên.',
  },

  // 4. Đoạn hội thoại dài (10 items)
  {
    id: 'dlg-01',
    category: 'Đoạn hội thoại dài',
    title: 'Giới thiệu bản thân & mục tiêu học tiếng Trung',
    hanzi: '大家好，我叫清河，今年二十二岁，来自越南河内。我现在正在准备参加汉语水平考试三级，所以每天都会抽出一个小时练习听力和口语。我希望明年能去北京旅游，用流利的中文和当地朋友交流。',
    meaning: 'Chào mọi người, tôi tên Thanh Hà, năm nay 22 tuổi, đến từ Hà Nội, Việt Nam. Hiện tôi đang chuẩn bị thi HSK cấp 3, nên mỗi ngày đều dành một tiếng luyện nghe và nói. Tôi hy vọng năm sau có thể đi du lịch Bắc Kinh, dùng tiếng Trung lưu loát để trò chuyện với bạn bè bản xứ.',
    focusTip: 'Ngắt nghỉ rõ ràng tại các dấu phẩy và dấu chấm để giọng đọc truyền cảm như người Bắc Kinh.',
  },
  {
    id: 'dlg-02',
    category: 'Đoạn hội thoại dài',
    title: 'Đặt đồ ăn và hỏi gợi ý của nhân viên',
    hanzi: '你好，请问你们店里有什么特色菜可以推荐吗？我们今天一共四个人，想点几个不太辣的菜。另外，可以帮我们拿两双筷子和一壶热茶吗？谢谢！',
    meaning: 'Xin chào, xin hỏi quán mình có món đặc sản nào gợi ý không ạ? Hôm nay chúng tôi có tổng cộng 4 người, muốn gọi vài món không quá cay. Ngoài ra, có thể lấy giúp chúng tôi hai đôi đũa và một ấm trà nóng không? Cảm ơn!',
    focusTip: 'Chú ý ngữ điệu lịch sự khi nhờ vả với 请问 và 可以…吗.',
  },
  {
    id: 'dlg-03',
    category: 'Đoạn hội thoại dài',
    title: 'Lên kế hoạch du lịch Bắc Kinh vào mùa thu',
    hanzi: '听说北京的秋天是最美的季节，天气不冷也不热，天空特别蓝。如果你十月份去那里旅行，一定要去看看香山的红叶，还要尝尝正宗的北京烤鸭。不过那时候游客比较多，最好提前在网上订好门票。',
    meaning: 'Nghe nói mùa thu Bắc Kinh là mùa đẹp nhất, thời tiết không lạnh cũng không nóng, bầu trời đặc biệt xanh. Nếu tháng 10 bạn đi du lịch ở đó, nhất định phải đi ngắm lá đỏ Hương Sơn và thưởng thức vịt quay Bắc Kinh chính hiệu. Tuy nhiên lúc đó khá đông khách, tốt nhất nên đặt vé trước trên mạng.',
    focusTip: 'Nhấn nhẹ vào các từ chuyển ý 一定 và 不过 để đoạn văn có chiều sâu.',
  },
  {
    id: 'dlg-04',
    category: 'Đoạn hội thoại dài',
    title: 'Kinh nghiệm luyện phát âm chuẩn thanh điệu',
    hanzi: '很多朋友刚开始学中文的时候，常常分不清第二声和第三声，读起来听着有点儿别扭。其实只要放慢速度，把每一个音节的声调发饱满，再多跟读标准录音，过几个星期就会发现明显进步了。',
    meaning: 'Nhiều bạn lúc mới bắt đầu học tiếng Trung thường khó phân biệt thanh 2 và thanh 3, khi đọc lên nghe hơi gượng. Thực ra chỉ cần giảm tốc độ, phát âm tròn đầy thanh điệu từng âm tiết, rồi đọc nhại theo bản thu chuẩn nhiều lần, sau vài tuần sẽ thấy tiến bộ rõ rệt.',
    focusTip: 'Đọc rõ cụm 声调发饱满 và 明显进步了.',
  },
  {
    id: 'dlg-05',
    category: 'Đoạn hội thoại dài',
    title: 'Hỏi thăm lịch trình làm việc trong ngày',
    hanzi: '今天上午我有两个重要的会议，中午要陪客户去一家广东菜馆吃午饭。下午三点半回办公室以后，我得整理完这个月的报告。晚上如果不太累的话，我想去健身房跑半个小时步。',
    meaning: 'Sáng nay tôi có hai cuộc họp quan trọng, buổi trưa phải đi cùng khách hàng tới một nhà hàng Quảng Đông ăn trưa. Sau khi về văn phòng lúc 3 rưỡi chiều, tôi phải hoàn thành báo cáo tháng này. Buổi tối nếu không quá mệt, tôi muốn đến phòng gym chạy bộ nửa tiếng.',
    focusTip: 'Giữ nhịp thời gian rõ ràng: 今天上午, 中午, 下午三点半, 晚上.',
  },
  {
    id: 'dlg-06',
    category: 'Đoạn hội thoại dài',
    title: 'Mua quà tặng sinh nhật cho bạn thân',
    hanzi: '这个星期天是我好朋友的生日，我一直在想送她什么礼物比较合适。她平时很喜欢喝茶，也喜欢看中国古典文学书。所以我打算买一套精致的茶具，再写一张中文祝福卡片送给她。',
    meaning: 'Chủ nhật tuần này là sinh nhật bạn thân của tôi, tôi cứ nghĩ mãi nên tặng cô ấy món quà gì cho phù hợp. Bình thường cô ấy rất thích uống trà, cũng thích đọc sách văn học cổ điển Trung Quốc. Vì vậy tôi định mua một bộ ấm chén tinh xảo và viết thêm một tấm thiệp chúc mừng bằng tiếng Trung tặng cô ấy.',
    focusTip: 'Phân biệt âm x / sh trong 送, 写, 书, 精 và 送给她.',
  },
  {
    id: 'dlg-07',
    category: 'Đoạn hội thoại dài',
    title: 'Cuộc gọi đặt lịch hẹn khám sức khỏe',
    hanzi: '喂，您好，请问是仁爱医院吗？我想预约明天早上九点的体检。以前我来过一次，但是最近换了新的手机号码。请问明天去的时候，需要带身份证和以前的病历本吗？',
    meaning: 'Alo, xin chào, xin hỏi có phải Bệnh viện Nhân Ái không ạ? Tôi muốn đặt lịch khám sức khỏe lúc 9 giờ sáng mai. Trước đây tôi từng đến một lần, nhưng gần đây mới đổi số điện thoại. Xin hỏi ngày mai khi đến có cần mang theo căn cước và sổ khám bệnh cũ không ạ?',
    focusTip: 'Âm 喂 (wéi) đọc lên giọng tự nhiên như khi nghe điện thoại.',
  },
  {
    id: 'dlg-08',
    category: 'Đoạn hội thoại dài',
    title: 'Thảo luận về thói quen đọc sách mỗi tối',
    hanzi: '睡前少看手机、多看二十分钟书，对提高睡眠质量很有帮助。我最近在读一本关于中国历史和茶文化的小说，里面有很多地道又优美的表达，每次读完都觉得心情特别平静。',
    meaning: 'Trước khi ngủ hạn chế xem điện thoại, đọc sách thêm 20 phút rất có ích cho việc nâng cao chất lượng giấc ngủ. Gần đây tôi đang đọc một cuốn tiểu thuyết về lịch sử và văn hóa trà Trung Hoa, bên trong có nhiều cách diễn đạt bản xứ rất hay, mỗi lần đọc xong đều thấy tâm trạng vô cùng bình yên.',
    focusTip: 'Chú ý cụm 地道 (dìdao) đọc khinh thanh ở âm tiết thứ hai.',
  },
  {
    id: 'dlg-09',
    category: 'Đoạn hội thoại dài',
    title: 'Xin nghỉ phép vì việc gia đình đột xuất',
    hanzi: '张经理，实在不好意思，我家里临时有点儿急事，明天上午可能需要请半天假。今天手头上的工作我已经全部处理好了，重要文件也发到您的邮箱里了。明天下午两点我一定准时回来上班。',
    meaning: 'Giám đốc Trương ơi, thật sự xin lỗi anh/chị, nhà tôi đột xuất có chút việc gấp, sáng mai có thể tôi cần xin nghỉ nửa buổi. Công việc hôm nay trên tay tôi đã xử lý xong hết, tài liệu quan trọng cũng đã gửi vào hòm thư của anh/chị rồi ạ. Chiều mai lúc 2 giờ tôi nhất định sẽ quay lại làm việc đúng giờ.',
    focusTip: 'Giữ nhịp trang trọng, rõ từng từ ở 准时回来上班.',
  },
  {
    id: 'dlg-10',
    category: 'Đoạn hội thoại dài',
    title: 'Chia sẻ cảm nhận sau khóa học tiếng Hán',
    hanzi: '刚报名学习汉语的时候，我连最基本的拼音都拼不对，每次开口说中文都很紧张。多亏老师耐心地帮我纠正声调，我才慢慢找到了语感。现在不管是在网上聊天，还是给中国客户发语音，我都越来越有信心了。',
    meaning: 'Lúc mới đăng ký học tiếng Hán, ngay cả Pinyin cơ bản nhất tôi cũng ghép sai, mỗi lần mở miệng nói tiếng Trung đều rất căng thẳng. Nhờ thầy cô kiên nhẫn giúp tôi sửa từng thanh điệu, tôi mới dần tìm thấy cảm giác ngôn ngữ. Bây giờ dù là trò chuyện trên mạng hay gửi tin nhắn thoại cho khách hàng Trung Quốc, tôi đều ngày càng tự tin hơn.',
    focusTip: 'Đọc rõ cụm 多亏老师耐心地帮我纠正声调 để giữ mạch cảm xúc.',
  },
];
