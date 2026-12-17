export interface KangxiRadicalEntry {
  number: number;
  radical: string;
  variants?: readonly string[];
  strokes: number;
  pinyin: string;
  hanViet: string;
  meaning: string;
  sampleChars: readonly string[];
}

export const RADICALS_214: readonly KangxiRadicalEntry[] = [
  { number: 1, radical: '一', strokes: 1, pinyin: 'yī', hanViet: 'Nhất', meaning: 'số một, nét ngang', sampleChars: ['一', '三', '上', '下'] },
  { number: 2, radical: '丨', strokes: 1, pinyin: 'gǔn', hanViet: 'Cổn', meaning: 'nét sổ dọc, thông suốt', sampleChars: ['中', '丰', '串'] },
  { number: 3, radical: '丶', strokes: 1, pinyin: 'zhǔ', hanViet: 'Chủ', meaning: 'nét chấm, ngọn đèn', sampleChars: ['主', '丸', '丹'] },
  { number: 4, radical: '丿', variants: ['乀', '乁'], strokes: 1, pinyin: 'piě', hanViet: 'Phiệt', meaning: 'nét phẩy sang trái', sampleChars: ['久', '么', '之'] },
  { number: 5, radical: '乙', variants: ['乚', '乛'], strokes: 1, pinyin: 'yǐ', hanViet: 'Ất', meaning: 'vị trí thứ 2, nét cong gập', sampleChars: ['九', '也', '书', '买'] },
  { number: 6, radical: '亅', strokes: 1, pinyin: 'jué', hanViet: 'Quyết', meaning: 'nét sổ có móc', sampleChars: ['了', '事', '予'] },
  { number: 7, radical: '二', strokes: 2, pinyin: 'èr', hanViet: 'Nhị', meaning: 'số hai', sampleChars: ['二', '五', '些', '亚'] },
  { number: 8, radical: '亠', strokes: 2, pinyin: 'tóu', hanViet: 'Đầu', meaning: 'phần đầu, mái che nhỏ', sampleChars: ['京', '亮', '高', '交'] },
  { number: 9, radical: '人', variants: ['亻'], strokes: 2, pinyin: 'rén', hanViet: 'Nhân', meaning: 'con người', sampleChars: ['你', '他', '们', '休'] },
  { number: 10, radical: '儿', strokes: 2, pinyin: 'ér', hanViet: 'Nhi', meaning: 'trẻ em, đôi chân', sampleChars: ['儿', '元', '兄', '光'] },
  { number: 11, radical: '入', strokes: 2, pinyin: 'rù', hanViet: 'Nhập', meaning: 'đi vào', sampleChars: ['入', '全', '内'] },
  { number: 12, radical: '八', variants: ['丷'], strokes: 2, pinyin: 'bā', hanViet: 'Bát', meaning: 'số tám, chia tách', sampleChars: ['八', '六', '公', '共'] },
  { number: 13, radical: '冂', strokes: 2, pinyin: 'jiōng', hanViet: 'Quynh', meaning: 'vùng biên giới, khung bao', sampleChars: ['内', '同', '周', '网'] },
  { number: 14, radical: '冖', strokes: 2, pinyin: 'mì', hanViet: 'Mịch', meaning: 'khăn trùm, che phủ', sampleChars: ['写', '军', '农', '冠'] },
  { number: 15, radical: '冫', strokes: 2, pinyin: 'bīng', hanViet: 'Băng', meaning: 'nước đá, lạnh giá', sampleChars: ['冰', '冷', '凉', '准'] },
  { number: 16, radical: '几', strokes: 2, pinyin: 'jǐ', hanViet: 'Kỷ', meaning: 'cái bàn nhỏ, ghế tựa', sampleChars: ['几', '机', '风', '凭'] },
  { number: 17, radical: '凵', strokes: 2, pinyin: 'kǎn', hanViet: 'Khảm', meaning: 'hố trũng, há miệng', sampleChars: ['出', '画', '山'] },
  { number: 18, radical: '刀', variants: ['刂', '⺈'], strokes: 2, pinyin: 'dāo', hanViet: 'Đao', meaning: 'con dao, cắt gọt', sampleChars: ['刀', '分', '到', '别'] },
  { number: 19, radical: '力', strokes: 2, pinyin: 'lì', hanViet: 'Lực', meaning: 'sức mạnh, nỗ lực', sampleChars: ['力', '办', '加', '动'] },
  { number: 20, radical: '勹', strokes: 2, pinyin: 'bāo', hanViet: 'Bao', meaning: 'bao bọc, ôm ấp', sampleChars: ['包', '句', '勺', '勿'] },
  { number: 21, radical: '匕', strokes: 2, pinyin: 'bǐ', hanViet: 'Chủy', meaning: 'cái thìa, dao găm', sampleChars: ['比', '北', '化', '匙'] },
  { number: 22, radical: '匚', strokes: 2, pinyin: 'fāng', hanViet: 'Phương', meaning: 'hộp vuông đựng đồ', sampleChars: ['区', '医', '匹', '匠'] },
  { number: 23, radical: '匸', strokes: 2, pinyin: 'xǐ', hanViet: 'Hệ', meaning: 'che đậy, cất giấu', sampleChars: ['匹', '区', '匿'] },
  { number: 24, radical: '十', strokes: 2, pinyin: 'shí', hanViet: 'Thập', meaning: 'số mười, đầy đủ', sampleChars: ['十', '千', '午', '南'] },
  { number: 25, radical: '卜', strokes: 2, pinyin: 'bǔ', hanViet: 'Bốc', meaning: 'xem bói', sampleChars: ['外', '占', '卡', '处'] },
  { number: 26, radical: '卩', variants: ['㔾'], strokes: 2, pinyin: 'jié', hanViet: 'Tiết', meaning: 'đốt tre, ấn tín', sampleChars: ['即', '却', '印', '卫'] },
  { number: 27, radical: '厂', strokes: 2, pinyin: 'hǎn', hanViet: 'Hán', meaning: 'vách đá, nhà xưởng', sampleChars: ['厂', '厅', '原', '历'] },
  { number: 28, radical: '厶', strokes: 2, pinyin: 'sī', hanViet: 'Tư', meaning: 'riêng tư', sampleChars: ['去', '参', '私', '台'] },
  { number: 29, radical: '又', strokes: 2, pinyin: 'yòu', hanViet: 'Hựu', meaning: 'lại nữa, bàn tay phải', sampleChars: ['又', '友', '双', '对'] },
  { number: 30, radical: '口', strokes: 3, pinyin: 'kǒu', hanViet: 'Khẩu', meaning: 'cái miệng, lời nói', sampleChars: ['口', '吃', '喝', '吗'] },
  { number: 31, radical: '囗', strokes: 3, pinyin: 'wéi', hanViet: 'Vi', meaning: 'vây quanh, biên giới', sampleChars: ['国', '四', '回', '园'] },
  { number: 32, radical: '土', strokes: 3, pinyin: 'tǔ', hanViet: 'Thổ', meaning: 'đất đai, thổ nhưỡng', sampleChars: ['地', '坐', '场', '城'] },
  { number: 33, radical: '士', strokes: 3, pinyin: 'shì', hanViet: 'Sĩ', meaning: 'học giả, kẻ sĩ', sampleChars: ['士', '声', '志', '壳'] },
  { number: 34, radical: '夂', strokes: 3, pinyin: 'zhǐ', hanViet: 'Trĩ', meaning: 'bước chân đi sau', sampleChars: ['各', '处', '冬'] },
  { number: 35, radical: '夊', strokes: 3, pinyin: 'suī', hanViet: 'Tuy', meaning: 'đi chậm rãi', sampleChars: ['夏', '复', '爱'] },
  { number: 36, radical: '夕', strokes: 3, pinyin: 'xī', hanViet: 'Tịch', meaning: 'buổi tối, chiều tà', sampleChars: ['多', '外', '名', '夜'] },
  { number: 37, radical: '大', strokes: 3, pinyin: 'dà', hanViet: 'Đại', meaning: 'to lớn', sampleChars: ['大', '天', '太', '夫'] },
  { number: 38, radical: '女', strokes: 3, pinyin: 'nǚ', hanViet: 'Nữ', meaning: 'phụ nữ, con gái', sampleChars: ['好', '她', '妈', '妹'] },
  { number: 39, radical: '子', strokes: 3, pinyin: 'zǐ', hanViet: 'Tử', meaning: 'con cái, đứa trẻ', sampleChars: ['子', '字', '学', '孩'] },
  { number: 40, radical: '宀', strokes: 3, pinyin: 'mián', hanViet: 'Miên', meaning: 'mái nhà', sampleChars: ['家', '安', '字', '室'] },
  { number: 41, radical: '寸', strokes: 3, pinyin: 'cùn', hanViet: 'Thốn', meaning: 'tấc (đơn vị đo)', sampleChars: ['对', '时', '封', '导'] },
  { number: 42, radical: '小', variants: ['⺌', '⺍'], strokes: 3, pinyin: 'xiǎo', hanViet: 'Tiểu', meaning: 'nhỏ bé', sampleChars: ['小', '少', '尔', '常'] },
  { number: 43, radical: '尢', variants: ['尣', '兀'], strokes: 3, pinyin: 'wāng', hanViet: 'Uông', meaning: 'yếu ớt, què quặt', sampleChars: ['就', '尤', '尴'] },
  { number: 44, radical: '尸', strokes: 3, pinyin: 'shī', hanViet: 'Thi', meaning: 'thân thể, mái che', sampleChars: ['居', '屋', '层', '尺'] },
  { number: 45, radical: '屮', strokes: 3, pinyin: 'chè', hanViet: 'Triệt', meaning: 'mầm non mới mọc', sampleChars: ['出', '屯'] },
  { number: 46, radical: '山', strokes: 3, pinyin: 'shān', hanViet: 'Sơn', meaning: 'núi non', sampleChars: ['山', '岁', '岛', '岸'] },
  { number: 47, radical: '巛', variants: ['川'], strokes: 3, pinyin: 'chuān', hanViet: 'Xuyên', meaning: 'dòng sông chảy', sampleChars: ['川', '州', '顺'] },
  { number: 48, radical: '工', strokes: 3, pinyin: 'gōng', hanViet: 'Công', meaning: 'công việc, người thợ', sampleChars: ['工', '作', '左', '差'] },
  { number: 49, radical: '己', variants: ['已', '巳'], strokes: 3, pinyin: 'jǐ', hanViet: 'Kỷ', meaning: 'bản thân mình', sampleChars: ['己', '已', '改', '记'] },
  { number: 50, radical: '巾', strokes: 3, pinyin: 'jīn', hanViet: 'Cân', meaning: 'khăn vải', sampleChars: ['师', '市', '帮', '带'] },
  { number: 51, radical: '干', strokes: 3, pinyin: 'gān', hanViet: 'Can', meaning: 'khô ráo, cái khiên', sampleChars: ['干', '平', '年', '并'] },
  { number: 52, radical: '幺', strokes: 3, pinyin: 'yāo', hanViet: 'Yêu', meaning: 'nhỏ bé, sợi tơ nhỏ', sampleChars: ['几', '幼', '乡', '幻'] },
  { number: 53, radical: '广', strokes: 3, pinyin: 'guǎng', hanViet: 'Nghiễm', meaning: 'mái nhà rộng', sampleChars: ['广', '店', '床', '座'] },
  { number: 54, radical: '廴', strokes: 3, pinyin: 'yǐn', hanViet: 'Dẫn', meaning: 'bước đi dài', sampleChars: ['建', '延', '廷'] },
  { number: 55, radical: '廾', strokes: 3, pinyin: 'gǒng', hanViet: 'Củng', meaning: 'chắp hai tay', sampleChars: ['开', '异', '弄', '弃'] },
  { number: 56, radical: '弋', strokes: 3, pinyin: 'yì', hanViet: 'Dặc', meaning: 'bắn tên, cọc gỗ', sampleChars: ['式', '武', '代'] },
  { number: 57, radical: '弓', strokes: 3, pinyin: 'gōng', hanViet: 'Cung', meaning: 'cái cung tên', sampleChars: ['张', '弟', '引', '强'] },
  { number: 58, radical: '彐', variants: ['彑', '⺕'], strokes: 3, pinyin: 'jì', hanViet: 'Kệ', meaning: 'đầu con nhím', sampleChars: ['雪', '扫', '寻', '录'] },
  { number: 59, radical: '彡', strokes: 3, pinyin: 'shān', hanViet: 'Sam', meaning: 'lông tóc, hoa văn', sampleChars: ['影', '形', '彩', '须'] },
  { number: 60, radical: '彳', strokes: 3, pinyin: 'chì', hanViet: 'Xích', meaning: 'bước chân đi', sampleChars: ['很', '行', '得', '往'] },
  { number: 61, radical: '心', variants: ['忄', '⺗'], strokes: 4, pinyin: 'xīn', hanViet: 'Tâm', meaning: 'trái tim, cảm xúc', sampleChars: ['心', '想', '忘', '忙'] },
  { number: 62, radical: '戈', strokes: 4, pinyin: 'gē', hanViet: 'Qua', meaning: 'cây giáo, binh khí', sampleChars: ['我', '找', '成', '或'] },
  { number: 63, radical: '戶', variants: ['户'], strokes: 4, pinyin: 'hù', hanViet: 'Hộ', meaning: 'cánh cửa, hộ gia đình', sampleChars: ['房', '所', '扇'] },
  { number: 64, radical: '手', variants: ['扌', '龵'], strokes: 4, pinyin: 'shǒu', hanViet: 'Thủ', meaning: 'bàn tay, thao tác', sampleChars: ['手', '打', '找', '拿'] },
  { number: 65, radical: '支', strokes: 4, pinyin: 'zhī', hanViet: 'Chi', meaning: 'cành nhánh, chi trả', sampleChars: ['支', '枝', '技'] },
  { number: 66, radical: '攴', variants: ['攵'], strokes: 4, pinyin: 'pū', hanViet: 'Phộc', meaning: 'đánh khẽ, gõ nhẹ', sampleChars: ['教', '放', '做', '改'] },
  { number: 67, radical: '文', strokes: 4, pinyin: 'wén', hanViet: 'Văn', meaning: 'văn chương, chữ viết', sampleChars: ['文', '齐', '刘'] },
  { number: 68, radical: '斗', strokes: 4, pinyin: 'dǒu', hanViet: 'Đẩu', meaning: 'cái đấu đong thóc', sampleChars: ['斗', '料', '斜'] },
  { number: 69, radical: '斤', strokes: 4, pinyin: 'jīn', hanViet: 'Cân', meaning: 'cái rìu, đơn vị cân (0.5kg)', sampleChars: ['斤', '新', '听', '近'] },
  { number: 70, radical: '方', strokes: 4, pinyin: 'fāng', hanViet: 'Phương', meaning: 'vuông vức, phương hướng', sampleChars: ['方', '放', '旁', '旅'] },
  { number: 71, radical: '无', variants: ['旡'], strokes: 4, pinyin: 'wú', hanViet: 'Vô', meaning: 'không có', sampleChars: ['无', '既'] },
  { number: 72, radical: '日', strokes: 4, pinyin: 'rì', hanViet: 'Nhật', meaning: 'mặt trời, ngày', sampleChars: ['日', '明', '时', '早'] },
  { number: 73, radical: '曰', strokes: 4, pinyin: 'yuē', hanViet: 'Viết', meaning: 'nói rằng', sampleChars: ['书', '最', '曾', '替'] },
  { number: 74, radical: '月', strokes: 4, pinyin: 'yuè', hanViet: 'Nguyệt', meaning: 'mặt trăng, tháng (hoặc nhục: thịt)', sampleChars: ['月', '明', '期', '朋'] },
  { number: 75, radical: '木', strokes: 4, pinyin: 'mù', hanViet: 'Mộc', meaning: 'cây cối, gỗ', sampleChars: ['木', '本', '机', '桌'] },
  { number: 76, radical: '欠', strokes: 4, pinyin: 'qiàn', hanViet: 'Khiếm', meaning: 'ngáp, thiếu nợ', sampleChars: ['欢', '歌', '次', '吹'] },
  { number: 77, radical: '止', strokes: 4, pinyin: 'zhǐ', hanViet: 'Chỉ', meaning: 'dừng lại, bàn chân', sampleChars: ['正', '步', '此', '历'] },
  { number: 78, radical: '歹', variants: ['歺'], strokes: 4, pinyin: 'dǎi', hanViet: 'Đãi', meaning: 'xấu xa, xương khô', sampleChars: ['死', '残', '殊'] },
  { number: 79, radical: '殳', strokes: 4, pinyin: 'shū', hanViet: 'Thù', meaning: 'binh khí dài', sampleChars: ['段', '没', '杀', '般'] },
  { number: 80, radical: '毋', variants: ['母'], strokes: 4, pinyin: 'wú', hanViet: 'Vô / Mẫu', meaning: 'chớ đừng, người mẹ', sampleChars: ['母', '每', '海', '毒'] },
  { number: 81, radical: '比', strokes: 4, pinyin: 'bǐ', hanViet: 'Tỷ', meaning: 'so sánh, sánh đôi', sampleChars: ['比', '较', '毕'] },
  { number: 82, radical: '毛', strokes: 4, pinyin: 'máo', hanViet: 'Mao', meaning: 'lông tóc', sampleChars: ['毛', '笔', '毫'] },
  { number: 83, radical: '氏', strokes: 4, pinyin: 'shì', hanViet: 'Thị', meaning: 'họ tộc', sampleChars: ['民', '纸', '低'] },
  { number: 84, radical: '气', strokes: 4, pinyin: 'qì', hanViet: 'Khí', meaning: 'hơi thở, không khí', sampleChars: ['气', '汽', '氧'] },
  { number: 85, radical: '水', variants: ['氵', '氺'], strokes: 4, pinyin: 'shuǐ', hanViet: 'Thủy', meaning: 'nước, chất lỏng', sampleChars: ['水', '汉', '没', '洗'] },
  { number: 86, radical: '火', variants: ['灬'], strokes: 4, pinyin: 'huǒ', hanViet: 'Hỏa', meaning: 'ngọn lửa, nóng', sampleChars: ['火', '热', '点', '烧'] },
  { number: 87, radical: '爪', variants: ['爫'], strokes: 4, pinyin: 'zhǎo', hanViet: 'Trảo', meaning: 'móng vuốt', sampleChars: ['爬', '爱', '受', '菜'] },
  { number: 88, radical: '父', strokes: 4, pinyin: 'fù', hanViet: 'Phụ', meaning: 'người cha', sampleChars: ['父', '爸', '爷'] },
  { number: 89, radical: '爻', strokes: 4, pinyin: 'yáo', hanViet: 'Hào', meaning: 'hào quẻ kinh dịch', sampleChars: ['学', '爽'] },
  { number: 90, radical: '爿', variants: ['丬'], strokes: 4, pinyin: 'qiáng', hanViet: 'Tường', meaning: 'mảnh gỗ, giường', sampleChars: ['床', '状', '墙'] },
  { number: 91, radical: '片', strokes: 4, pinyin: 'piàn', hanViet: 'Phiến', meaning: 'mảnh, tấm mỏng', sampleChars: ['片', '版', '牌'] },
  { number: 92, radical: '牙', strokes: 4, pinyin: 'yá', hanViet: 'Nha', meaning: 'cái răng', sampleChars: ['牙', '穿', '鸦'] },
  { number: 93, radical: '牛', variants: ['牜'], strokes: 4, pinyin: 'niú', hanViet: 'Ngưu', meaning: 'con trâu, con bò', sampleChars: ['牛', '物', '特', '慢'] },
  { number: 94, radical: '犬', variants: ['犭'], strokes: 4, pinyin: 'quǎn', hanViet: 'Khuyển', meaning: 'con chó, loài thú', sampleChars: ['狗', '猫', '猪', '猜'] },
  { number: 95, radical: '玄', strokes: 5, pinyin: 'xuán', hanViet: 'Huyền', meaning: 'màu đen huyền, huyền bí', sampleChars: ['玄', '率', '兹'] },
  { number: 96, radical: '玉', variants: ['王', '⺩'], strokes: 5, pinyin: 'yù', hanViet: 'Ngọc', meaning: 'viên ngọc, đá quý', sampleChars: ['玉', '王', '玩', '班'] },
  { number: 97, radical: '瓜', strokes: 5, pinyin: 'guā', hanViet: 'Qua', meaning: 'quả dưa', sampleChars: ['瓜', '弧', '瓣'] },
  { number: 98, radical: '瓦', strokes: 5, pinyin: 'wǎ', hanViet: 'Ngõa', meaning: 'viên ngói, đồ gốm', sampleChars: ['瓦', '瓶', '瓷'] },
  { number: 99, radical: '甘', strokes: 5, pinyin: 'gān', hanViet: 'Cam', meaning: 'ngọt ngào', sampleChars: ['甘', '甜', '甚'] },
  { number: 100, radical: '生', strokes: 5, pinyin: 'shēng', hanViet: 'Sinh', meaning: 'sinh sôi, sống', sampleChars: ['生', '姓', '星', '产'] },
  { number: 101, radical: '用', strokes: 5, pinyin: 'yòng', hanViet: 'Dụng', meaning: 'sử dụng, dùng', sampleChars: ['用', '角', '备'] },
  { number: 102, radical: '田', strokes: 5, pinyin: 'tián', hanViet: 'Điền', meaning: 'ruộng đồng', sampleChars: ['田', '男', '电', '留'] },
  { number: 103, radical: '疋', variants: ['⺪'], strokes: 5, pinyin: 'pǐ', hanViet: 'Sơ / Thất', meaning: 'tấm vải, đơn vị đo vải', sampleChars: ['蛋', '疏', '疑'] },
  { number: 104, radical: '疒', strokes: 5, pinyin: 'nè', hanViet: 'Nạch', meaning: 'bệnh tật', sampleChars: ['病', '疼', '瘦', '痛'] },
  { number: 105, radical: '癶', strokes: 5, pinyin: 'bō', hanViet: 'Bát', meaning: 'hai chân giang ra', sampleChars: ['发', '登'] },
  { number: 106, radical: '白', strokes: 5, pinyin: 'bái', hanViet: 'Bạch', meaning: 'màu trắng, rõ ràng', sampleChars: ['白', '百', '的', '皇'] },
  { number: 107, radical: '皮', strokes: 5, pinyin: 'pí', hanViet: 'Bì', meaning: 'lớp da, vỏ', sampleChars: ['皮', '破', '波'] },
  { number: 108, radical: '皿', strokes: 5, pinyin: 'mǐn', hanViet: 'Mãnh', meaning: 'bát đĩa, đồ đựng', sampleChars: ['盘', '盆', '盒', '盖'] },
  { number: 109, radical: '目', strokes: 5, pinyin: 'mù', hanViet: 'Mục', meaning: 'con mắt, nhìn ngắm', sampleChars: ['看', '眼', '睡', '着'] },
  { number: 110, radical: '矛', strokes: 5, pinyin: 'máo', hanViet: 'Mâu', meaning: 'cây giáo mâu', sampleChars: ['矛', '柔', '务'] },
  { number: 111, radical: '矢', strokes: 5, pinyin: 'shǐ', hanViet: 'Thỉ', meaning: 'mũi tên', sampleChars: ['知', '短', '矮', '医'] },
  { number: 112, radical: '石', strokes: 5, pinyin: 'shí', hanViet: 'Thạch', meaning: 'hòn đá', sampleChars: ['石', '碗', '破', '研'] },
  { number: 113, radical: '示', variants: ['礻'], strokes: 5, pinyin: 'shì', hanViet: 'Thị', meaning: 'thần linh, chỉ bảo', sampleChars: ['示', '祝', '福', '票'] },
  { number: 114, radical: '禸', strokes: 5, pinyin: 'róu', hanViet: 'Nhựu', meaning: 'vết chân thú', sampleChars: ['离', '偶', '万'] },
  { number: 115, radical: '禾', strokes: 5, pinyin: 'hé', hanViet: 'Hòa', meaning: 'cây lúa', sampleChars: ['和', '秋', '种', '租'] },
  { number: 116, radical: '穴', strokes: 5, pinyin: 'xué', hanViet: 'Huyệt', meaning: 'hang động', sampleChars: ['空', '穿', '窗', '究'] },
  { number: 117, radical: '立', strokes: 5, pinyin: 'lì', hanViet: 'Lập', meaning: 'đứng thẳng, thiết lập', sampleChars: ['立', '站', '音', '童'] },
  { number: 118, radical: '竹', variants: ['⺮'], strokes: 6, pinyin: 'zhú', hanViet: 'Trúc', meaning: 'cây tre trúc', sampleChars: ['笑', '笔', '第', '筷'] },
  { number: 119, radical: '米', strokes: 6, pinyin: 'mǐ', hanViet: 'Mễ', meaning: 'hạt gạo', sampleChars: ['米', '粉', '糖', '精'] },
  { number: 120, radical: '糸', variants: ['纟', '糹'], strokes: 6, pinyin: 'mì', hanViet: 'Mịch', meaning: 'sợi tơ, dây buộc', sampleChars: ['红', '绿', '给', '纸'] },
  { number: 121, radical: '缶', strokes: 6, pinyin: 'fǒu', hanViet: 'Phẫu', meaning: 'đồ sành gốm', sampleChars: ['缸', '缺', '罐'] },
  { number: 122, radical: '网', variants: ['罒', '⺲', '罓'], strokes: 6, pinyin: 'wǎng', hanViet: 'Võng', meaning: 'cái lưới', sampleChars: ['网', '买', '置', '罗'] },
  { number: 123, radical: '羊', variants: ['⺶', '⺷'], strokes: 6, pinyin: 'yáng', hanViet: 'Dương', meaning: 'con dê, con cừu', sampleChars: ['羊', '美', '着', '样'] },
  { number: 124, radical: '羽', strokes: 6, pinyin: 'yǔ', hanViet: 'Vũ', meaning: 'lông vũ, đôi cánh', sampleChars: ['羽', '习', '翻', '翼'] },
  { number: 125, radical: '老', variants: ['耂'], strokes: 6, pinyin: 'lǎo', hanViet: 'Lão', meaning: 'già cả, lâu năm', sampleChars: ['老', '考', '者', '孝'] },
  { number: 126, radical: '而', strokes: 6, pinyin: 'ér', hanViet: 'Nhi', meaning: 'râu, và/mà', sampleChars: ['而', '耐', '需'] },
  { number: 127, radical: '耒', strokes: 6, pinyin: 'lěi', hanViet: 'Lỗi', meaning: 'cái cày ruộng', sampleChars: ['耕', '耗', '耘'] },
  { number: 128, radical: '耳', strokes: 6, pinyin: 'ěr', hanViet: 'Nhĩ', meaning: 'cái tai, lắng nghe', sampleChars: ['耳', '聊', '聪', '职'] },
  { number: 129, radical: '聿', variants: ['肀'], strokes: 6, pinyin: 'yù', hanViet: 'Duật', meaning: 'cây bút viết', sampleChars: ['笔', '律', '建'] },
  { number: 130, radical: '肉', variants: ['月', '⺼'], strokes: 6, pinyin: 'ròu', hanViet: 'Nhục', meaning: 'thịt, cơ thể', sampleChars: ['肉', '胖', '脚', '脸'] },
  { number: 131, radical: '臣', strokes: 6, pinyin: 'chén', hanViet: 'Thần', meaning: 'bề tôi, quan thần', sampleChars: ['臣', '卧', '临'] },
  { number: 132, radical: '自', strokes: 6, pinyin: 'zì', hanViet: 'Tự', meaning: 'cái mũi, tự thân', sampleChars: ['自', '息', '鼻', '臭'] },
  { number: 133, radical: '至', strokes: 6, pinyin: 'zhì', hanViet: 'Chí', meaning: 'đến nơi, tột cùng', sampleChars: ['到', '致', '室'] },
  { number: 134, radical: '臼', strokes: 6, pinyin: 'jiù', hanViet: 'Cữu', meaning: 'cối giã gạo', sampleChars: ['旧', '儿', '兴'] },
  { number: 135, radical: '舌', strokes: 6, pinyin: 'shé', hanViet: 'Thiệt', meaning: 'cái lưỡi', sampleChars: ['舌', '话', '甜', '乱'] },
  { number: 136, radical: '舛', strokes: 6, pinyin: 'chuǎn', hanViet: 'Suyễn', meaning: 'sai lầm, trái ngược', sampleChars: ['舞', '瞬'] },
  { number: 137, radical: '舟', strokes: 6, pinyin: 'zhōu', hanViet: 'Chu', meaning: 'con thuyền', sampleChars: ['船', '航', '般'] },
  { number: 138, radical: '艮', strokes: 6, pinyin: 'gèn', hanViet: 'Cấn', meaning: 'quẻ Cấn, cứng rắn', sampleChars: ['很', '跟', '银', '眼'] },
  { number: 139, radical: '色', strokes: 6, pinyin: 'sè', hanViet: 'Sắc', meaning: 'màu sắc, sắc đẹp', sampleChars: ['色', '绝'] },
  { number: 140, radical: '艸', variants: ['艹'], strokes: 6, pinyin: 'cǎo', hanViet: 'Thảo', meaning: 'cỏ cây', sampleChars: ['草', '花', '茶', '菜'] },
  { number: 141, radical: '虍', strokes: 6, pinyin: 'hū', hanViet: 'Hô', meaning: 'vằn con hổ', sampleChars: ['虎', '虚', '处', '虑'] },
  { number: 142, radical: '虫', strokes: 6, pinyin: 'chóng', hanViet: 'Trùng', meaning: 'côn trùng, sâu bọ', sampleChars: ['虫', '蛋', '虾', '蜜'] },
  { number: 143, radical: '血', strokes: 6, pinyin: 'xiě', hanViet: 'Huyết', meaning: 'máu huyết', sampleChars: ['血', '众'] },
  { number: 144, radical: '行', strokes: 6, pinyin: 'xíng', hanViet: 'Hành', meaning: 'đi lại, nghề nghiệp', sampleChars: ['行', '街', '衡'] },
  { number: 145, radical: '衣', variants: ['衤'], strokes: 6, pinyin: 'yī', hanViet: 'Y', meaning: 'quần áo', sampleChars: ['衣', '裤', '裙', '被'] },
  { number: 146, radical: '襾', variants: ['西', '覀'], strokes: 6, pinyin: 'yà', hanViet: 'Á / Tây', meaning: 'che đậy, hướng Tây', sampleChars: ['西', '要', '票'] },
  { number: 147, radical: '見', variants: ['见'], strokes: 7, pinyin: 'jiàn', hanViet: 'Kiến', meaning: 'nhìn thấy, gặp gỡ', sampleChars: ['见', '觉', '现', '视'] },
  { number: 148, radical: '角', strokes: 7, pinyin: 'jiǎo', hanViet: 'Giác', meaning: 'cái sừng, góc cạnh', sampleChars: ['角', '解', '触'] },
  { number: 149, radical: '言', variants: ['讠'], strokes: 7, pinyin: 'yán', hanViet: 'Ngôn', meaning: 'lời nói, ngôn ngữ', sampleChars: ['说', '话', '请', '谢'] },
  { number: 150, radical: '谷', strokes: 7, pinyin: 'gǔ', hanViet: 'Cốc', meaning: 'thung lũng', sampleChars: ['谷', '浴', '欲'] },
  { number: 151, radical: '豆', strokes: 7, pinyin: 'dòu', hanViet: 'Đậu', meaning: 'hạt đậu', sampleChars: ['豆', '短', '登'] },
  { number: 152, radical: '豕', strokes: 7, pinyin: 'shǐ', hanViet: 'Thỉ', meaning: 'con lợn, heo', sampleChars: ['家', '猪', '象', '豪'] },
  { number: 153, radical: '豸', strokes: 7, pinyin: 'zhì', hanViet: 'Trãi', meaning: 'loài thú không chân', sampleChars: ['貌', '豹'] },
  { number: 154, radical: '貝', variants: ['贝'], strokes: 7, pinyin: 'bèi', hanViet: 'Bối', meaning: 'vỏ sò, tiền bạc', sampleChars: ['买', '卖', '贵', '费'] },
  { number: 155, radical: '赤', strokes: 7, pinyin: 'chì', hanViet: 'Xích', meaning: 'màu đỏ son', sampleChars: ['赤', '赫'] },
  { number: 156, radical: '走', strokes: 7, pinyin: 'zǒu', hanViet: 'Tẩu', meaning: 'đi bộ, chạy đi', sampleChars: ['走', '起', '超', '越'] },
  { number: 157, radical: '足', variants: ['⻊'], strokes: 7, pinyin: 'zú', hanViet: 'Túc', meaning: 'bàn chân, đầy đủ', sampleChars: ['足', '跑', '跳', '路'] },
  { number: 158, radical: '身', strokes: 7, pinyin: 'shēn', hanViet: 'Thân', meaning: 'thân thể', sampleChars: ['身', '躺', '射'] },
  { number: 159, radical: '車', variants: ['车'], strokes: 7, pinyin: 'chē', hanViet: 'Xa', meaning: 'xe cộ', sampleChars: ['车', '轻', '轮', '较'] },
  { number: 160, radical: '辛', strokes: 7, pinyin: 'xīn', hanViet: 'Tân', meaning: 'vị cay, vất vả', sampleChars: ['辛', '辣', '办', '辞'] },
  { number: 161, radical: '辰', strokes: 7, pinyin: 'chén', hanViet: 'Thần', meaning: 'nhật nguyệt tinh, sáng sớm', sampleChars: ['晨', '农', '震'] },
  { number: 162, radical: '辵', variants: ['辶', '⻌'], strokes: 7, pinyin: 'chuò', hanViet: 'Sước', meaning: 'chợt đi chợt dừng', sampleChars: ['这', '进', '远', '送'] },
  { number: 163, radical: '邑', variants: ['阝 (phải)'], strokes: 7, pinyin: 'yì', hanViet: 'Ấp', meaning: 'vùng đất, thành ấp', sampleChars: ['那', '都', '邮', '邻'] },
  { number: 164, radical: '酉', strokes: 7, pinyin: 'yǒu', hanViet: 'Dậu', meaning: 'bình rượu, giờ Dậu', sampleChars: ['酒', '酸', '醒', '医'] },
  { number: 165, radical: '釆', strokes: 7, pinyin: 'biàn', hanViet: 'Biện', meaning: 'phân biệt', sampleChars: ['菜', '采', '释'] },
  { number: 166, radical: '里', strokes: 7, pinyin: 'lǐ', hanViet: 'Lý', meaning: 'làng xóm, bên trong', sampleChars: ['里', '重', '野', '量'] },
  { number: 167, radical: '金', variants: ['钅'], strokes: 8, pinyin: 'jīn', hanViet: 'Kim', meaning: 'kim loại, vàng bạc', sampleChars: ['钱', '银', '钟', '错'] },
  { number: 168, radical: '長', variants: ['长'], strokes: 8, pinyin: 'cháng', hanViet: 'Trường', meaning: 'dài lâu, trưởng thành', sampleChars: ['长', '张', '账'] },
  { number: 169, radical: '門', variants: ['门'], strokes: 8, pinyin: 'mén', hanViet: 'Môn', meaning: 'cánh cửa, cổng', sampleChars: ['门', '问', '间', '开'] },
  { number: 170, radical: '阜', variants: ['阝 (trái)'], strokes: 8, pinyin: 'fù', hanViet: 'Phụ', meaning: 'gò đất cao', sampleChars: ['院', '阳', '阴', '阿'] },
  { number: 171, radical: '隶', strokes: 8, pinyin: 'lì', hanViet: 'Lệ', meaning: 'bắt kịp, lệ thuộc', sampleChars: ['隶', '康'] },
  { number: 172, radical: '隹', strokes: 8, pinyin: 'zhuī', hanViet: 'Chuy', meaning: 'chim đuôi ngắn', sampleChars: ['谁', '难', '准', '集'] },
  { number: 173, radical: '雨', strokes: 8, pinyin: 'yǔ', hanViet: 'Vũ', meaning: 'cơn mưa', sampleChars: ['雨', '雪', '零', '电'] },
  { number: 174, radical: '青', strokes: 8, pinyin: 'qīng', hanViet: 'Thanh', meaning: 'màu xanh, tuổi trẻ', sampleChars: ['青', '请', '清', '晴'] },
  { number: 175, radical: '非', strokes: 8, pinyin: 'fēi', hanViet: 'Phi', meaning: 'không phải, sai trái', sampleChars: ['非', '靠', '排'] },
  { number: 176, radical: '面', strokes: 9, pinyin: 'miàn', hanViet: 'Diện', meaning: 'khuôn mặt, bề mặt, mì sợi', sampleChars: ['面', '面条', '面包'] },
  { number: 177, radical: '革', strokes: 9, pinyin: 'gé', hanViet: 'Cách', meaning: 'da thú, cải cách', sampleChars: ['鞋', '革', '靶'] },
  { number: 178, radical: '韋', variants: ['韦'], strokes: 9, pinyin: 'wéi', hanViet: 'Vi', meaning: 'da thuộc', sampleChars: ['伟', '围', '卫'] },
  { number: 179, radical: '韭', strokes: 9, pinyin: 'jiǔ', hanViet: 'Cửu', meaning: 'rau hẹ', sampleChars: ['韭'] },
  { number: 180, radical: '音', strokes: 9, pinyin: 'yīn', hanViet: 'Âm', meaning: 'âm thanh, tiếng vang', sampleChars: ['音', '意', '响'] },
  { number: 181, radical: '頁', variants: ['页'], strokes: 9, pinyin: 'yè', hanViet: 'Hiệt', meaning: 'cái đầu, trang giấy', sampleChars: ['页', '题', '颜', '顺'] },
  { number: 182, radical: '風', variants: ['风'], strokes: 9, pinyin: 'fēng', hanViet: 'Phong', meaning: 'ngọn gió', sampleChars: ['风', '飘', '刮'] },
  { number: 183, radical: '飛', variants: ['飞'], strokes: 9, pinyin: 'fēi', hanViet: 'Phi', meaning: 'bay lượn', sampleChars: ['飞', '机'] },
  { number: 184, radical: '食', variants: ['飠', '饣'], strokes: 9, pinyin: 'shí', hanViet: 'Thực', meaning: 'ăn uống, lương thực', sampleChars: ['饭', '饮', '饿', '馆'] },
  { number: 185, radical: '首', strokes: 9, pinyin: 'shǒu', hanViet: 'Thủ', meaning: 'cái đầu, đứng đầu', sampleChars: ['首', '道'] },
  { number: 186, radical: '香', strokes: 9, pinyin: 'xiāng', hanViet: 'Hương', meaning: 'mùi thơm', sampleChars: ['香', '馨'] },
  { number: 187, radical: '馬', variants: ['马'], strokes: 10, pinyin: 'mǎ', hanViet: 'Mã', meaning: 'con ngựa', sampleChars: ['马', '吗', '妈', '骑'] },
  { number: 188, radical: '骨', strokes: 10, pinyin: 'gǔ', hanViet: 'Cốt', meaning: 'xương cốt', sampleChars: ['骨', '滑'] },
  { number: 189, radical: '高', strokes: 10, pinyin: 'gāo', hanViet: 'Cao', meaning: 'chiều cao, cao lớn', sampleChars: ['高', '亮'] },
  { number: 190, radical: '髟', strokes: 10, pinyin: 'biāo', hanViet: 'Bưu', meaning: 'tóc dài', sampleChars: ['发', '胡', '松'] },
  { number: 191, radical: '鬥', strokes: 10, pinyin: 'dòu', hanViet: 'Đấu', meaning: 'đấu tranh, giao chiến', sampleChars: ['闹', '斗'] },
  { number: 192, radical: '鬯', strokes: 10, pinyin: 'chàng', hanViet: 'Sưởng', meaning: 'rượu cúng thơm', sampleChars: ['郁'] },
  { number: 193, radical: '鬲', strokes: 10, pinyin: 'lì', hanViet: 'Cách', meaning: 'cái đỉnh ba chân', sampleChars: ['隔', '融'] },
  { number: 194, radical: '鬼', strokes: 10, pinyin: 'guǐ', hanViet: 'Quỷ', meaning: 'ma quỷ, hồn ma', sampleChars: ['鬼', '魂', '魔'] },
  { number: 195, radical: '魚', variants: ['鱼'], strokes: 11, pinyin: 'yú', hanViet: 'Ngư', meaning: 'con cá', sampleChars: ['鱼', '鲜', '鲁'] },
  { number: 196, radical: '鳥', variants: ['鸟'], strokes: 11, pinyin: 'niǎo', hanViet: 'Điểu', meaning: 'con chim', sampleChars: ['鸟', '鸡', '鸭', '鹅'] },
  { number: 197, radical: '鹵', variants: ['卤'], strokes: 11, pinyin: 'lǔ', hanViet: 'Lỗ', meaning: 'muối mặn', sampleChars: ['卤', '咸'] },
  { number: 198, radical: '鹿', strokes: 11, pinyin: 'lù', hanViet: 'Lộc', meaning: 'con hươu, nai', sampleChars: ['鹿', '丽'] },
  { number: 199, radical: '麥', variants: ['麦'], strokes: 11, pinyin: 'mài', hanViet: 'Mạch', meaning: 'lúa mì, đại mạch', sampleChars: ['麦', '面'] },
  { number: 200, radical: '麻', strokes: 11, pinyin: 'má', hanViet: 'Ma', meaning: 'cây gai, tê', sampleChars: ['麻', '磨', '魔'] },
  { number: 201, radical: '黃', variants: ['黄'], strokes: 12, pinyin: 'huáng', hanViet: 'Hoàng', meaning: 'màu vàng', sampleChars: ['黄'] },
  { number: 202, radical: '黍', strokes: 12, pinyin: 'shǔ', hanViet: 'Thử', meaning: 'cây kê nếp', sampleChars: ['黎', '黏'] },
  { number: 203, radical: '黑', variants: ['黒'], strokes: 12, pinyin: 'hēi', hanViet: 'Hắc', meaning: 'màu đen', sampleChars: ['黑', '点', '默'] },
  { number: 204, radical: '黹', strokes: 12, pinyin: 'zhǐ', hanViet: 'Chỉ', meaning: 'may vá, thêu thùa', sampleChars: ['黹'] },
  { number: 205, radical: '黽', variants: ['黾'], strokes: 13, pinyin: 'mǐn', hanViet: 'Mãnh', meaning: 'con ếch, cố gắng', sampleChars: ['蝇', '绳'] },
  { number: 206, radical: '鼎', strokes: 13, pinyin: 'dǐng', hanViet: 'Đỉnh', meaning: 'cái vạc đỉnh', sampleChars: ['鼎'] },
  { number: 207, radical: '鼓', strokes: 13, pinyin: 'gǔ', hanViet: 'Cổ', meaning: 'cái trống', sampleChars: ['鼓'] },
  { number: 208, radical: '鼠', strokes: 13, pinyin: 'shǔ', hanViet: 'Thử', meaning: 'con chuột', sampleChars: ['鼠'] },
  { number: 209, radical: '鼻', strokes: 14, pinyin: 'bí', hanViet: 'Tỵ', meaning: 'cái mũi', sampleChars: ['鼻'] },
  { number: 210, radical: '齊', variants: ['齐'], strokes: 14, pinyin: 'qí', hanViet: 'Tề', meaning: 'ngay ngắn, đều đặn', sampleChars: ['齐', '济'] },
  { number: 211, radical: '齒', variants: ['齿'], strokes: 15, pinyin: 'chǐ', hanViet: 'Xỉ', meaning: 'răng, tuổi tác', sampleChars: ['齿', '龄'] },
  { number: 212, radical: '龍', variants: ['龙'], strokes: 16, pinyin: 'lóng', hanViet: 'Long', meaning: 'con rồng', sampleChars: ['龙', '笼'] },
  { number: 213, radical: '龜', variants: ['龟'], strokes: 16, pinyin: 'guī', hanViet: 'Quy', meaning: 'con rùa', sampleChars: ['龟'] },
  { number: 214, radical: '龠', strokes: 17, pinyin: 'yuè', hanViet: 'Dược', meaning: 'ống sáo cổ', sampleChars: ['龠'] },
] as const;

export function extractCleanVariantGlyphs(variants?: readonly string[]): string[] {
  if (!variants || variants.length === 0) return [];
  const result: string[] = [];
  for (const v of variants) {
    const clean = v.replace(/\s*\([^)]*\)/g, '').trim();
    if (clean && !result.includes(clean)) {
      result.push(clean);
    }
  }
  return result;
}

const RADICAL_BY_GLYPH_MAP: Map<string, KangxiRadicalEntry> = (() => {
  const map = new Map<string, KangxiRadicalEntry>();
  for (const r of RADICALS_214) {
    map.set(r.radical, r);
    for (const clean of extractCleanVariantGlyphs(r.variants)) {
      if (!map.has(clean)) {
        map.set(clean, r);
      }
    }
  }
  return map;
})();

export function findRadicalByGlyph(glyph: string): KangxiRadicalEntry | null {
  const trimmed = glyph.trim();
  if (!trimmed) return null;
  const direct = RADICAL_BY_GLYPH_MAP.get(trimmed);
  if (direct) return direct;
  const firstChar = Array.from(trimmed)[0];
  return firstChar ? RADICAL_BY_GLYPH_MAP.get(firstChar) ?? null : null;
}

export function findRadicalsByGlyphAll(glyph: string): KangxiRadicalEntry[] {
  const trimmed = glyph.trim();
  if (!trimmed) return [];
  const firstChar = Array.from(trimmed)[0];
  return RADICALS_214.filter((r) => {
    if (r.radical === trimmed || r.radical === firstChar) return true;
    const cleanVars = extractCleanVariantGlyphs(r.variants);
    return cleanVars.some((v) => v === trimmed || v === firstChar);
  });
}
