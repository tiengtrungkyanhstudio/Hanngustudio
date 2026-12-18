import { getBrowserSupabaseClient } from '@/lib/supabase';
import { HSK1_VOCAB_300_ITEMS, HSK1_VOCAB_300_TOPICS } from '@/lib/hsk1Vocab300Data';
import { generatePinyinToneDistractors, shuffleList } from '@/lib/hsk1SrsEngine';

export type PersonalDeckSourceType = 'hsk1_base' | 'template' | 'ai_custom' | 'manual';

export interface ContextualVocabTemplate {
  id: string;
  context_slug: string;
  context_title: string;
  context_description: string;
  hanzi: string;
  pinyin: string;
  han_viet: string;
  meaning: string;
  hsk1_anchor: string;
  context_sentence: string;
  context_pinyin: string;
  context_meaning: string;
  memory_tip: string;
  is_premium: boolean;
  sort_order: number;
}

export interface ContextualPackSummary {
  context_slug: string;
  context_title: string;
  context_description: string;
  items: ContextualVocabTemplate[];
  freeCount: number;
  totalCount: number;
}

export interface PersonalVocabDeck {
  id: string;
  user_id: string;
  title: string;
  source_type: PersonalDeckSourceType;
  context_slug: string;
  description: string;
  created_at: string;
  updated_at: string;
}

export interface PersonalVocabItem {
  id: string;
  deck_id: string;
  user_id: string;
  hanzi: string;
  pinyin: string;
  han_viet: string;
  meaning: string;
  hsk1_anchor: string;
  context_sentence: string;
  context_pinyin: string;
  context_meaning: string;
  memory_tip: string;
  personal_note: string;
  is_pinned: boolean;
  srs_stage: number; // 0..5
  next_review_at: string;
  last_reviewed_at: string | null;
  correct_count: number;
  wrong_count: number;
  created_at: string;
  updated_at: string;
}

export type PersonalSrsRating = 'forgot' | 'hard' | 'good' | 'easy';

export interface PersonalNotebookSnapshot {
  decks: PersonalVocabDeck[];
  items: PersonalVocabItem[];
  cloudSynced: boolean;
  missingTables: boolean;
}

const LOCAL_STORAGE_PREFIX = 'hanngu_personal_notebook_v1';
const GUEST_USER_ID = 'guest-demo';

function getNotebookStorageKey(userId?: string | null): string {
  return `${LOCAL_STORAGE_PREFIX}_${userId && userId.trim() ? userId.trim() : GUEST_USER_ID}`;
}

export function createClientUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // RFC-4122 compatible fallback
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function isMissingPersonalTableError(
  err: { code?: string | null; message?: string | null } | null | undefined
): boolean {
  if (!err) return false;
  const text = `${err.code ?? ''} ${err.message ?? ''}`.toLowerCase();
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    text.includes('does not exist') ||
    text.includes('schema cache')
  );
}

// =====================================================================
// 6 DEFAULT CONTEXTUAL VOCAB TEMPLATE PACKS ("Biến Tấu HSK 1+")
// 1. Đầu bếp & Nấu ăn (12 từ) — 6 mục is_premium = false, 6 mục is_premium = true
// 2. Đời sống hằng ngày (10 từ)
// 3. Phục vụ & Nhà hàng (8 từ)
// 4. Công xưởng & Bảo trì (8 từ)
// 5. Văn phòng & Công sở (8 từ)
// 6. Thương lượng & Nhập hàng (8 từ)
// Tổng: 54 mục chuẩn thực chiến gắn Neo HSK 1 -> Biến tấu HSK 1+
// =====================================================================

interface SeedTemplateInput {
  hanzi: string;
  pinyin: string;
  han_viet: string;
  meaning: string;
  hsk1_anchor: string;
  context_sentence: string;
  context_pinyin: string;
  context_meaning: string;
  memory_tip: string;
  is_premium?: boolean;
}

interface SeedPackInput {
  context_slug: string;
  context_title: string;
  context_description: string;
  items: SeedTemplateInput[];
}

const DEFAULT_PACK_DEFS: readonly SeedPackInput[] = [
  {
    context_slug: 'dau-bep-nau-an',
    context_title: 'Đầu bếp & Nấu ăn',
    context_description:
      'Biến tấu từ mẫu câu 做菜 / 吃 / 喝 của HSK 1 sang thao tác bếp, nêm nếm, lửa to/nhỏ và ra món kịp giờ.',
    items: [
      {
        hanzi: '炒菜',
        pinyin: 'chǎocài',
        han_viet: 'sao thái',
        meaning: 'xào món / xào rau',
        hsk1_anchor: '妈妈在家做菜。(Mẹ nấu món ăn ở nhà.)',
        context_sentence: '请用大火快点炒菜。',
        context_pinyin: 'Qǐng yòng dàhuǒ kuài diǎn chǎocài.',
        context_meaning: 'Vui lòng dùng lửa lớn xào món nhanh lên một chút.',
        memory_tip: 'Bộ Hỏa (火) + 少 (ít nước) → đảo nhanh tay trên chảo nóng.',
        is_premium: false,
      },
      {
        hanzi: '切菜',
        pinyin: 'qiēcài',
        han_viet: 'thiết thái',
        meaning: 'thái rau / cắt nguyên liệu',
        hsk1_anchor: '你会做中国菜吗？(Bạn biết nấu món Trung không?)',
        context_sentence: '把这些菜切小块一点。',
        context_pinyin: 'Bǎ zhèxiē cài qiē xiǎo kuài yìdiǎn.',
        context_meaning: 'Thái chỗ rau này thành miếng nhỏ hơn một chút.',
        memory_tip: '切 gồm chữ 七 (bảy) + bộ Đao (刀): dùng dao cắt 7 nhát gọn gàng.',
        is_premium: false,
      },
      {
        hanzi: '放盐',
        pinyin: 'fàng yán',
        han_viet: 'phóng diêm',
        meaning: 'cho muối / nêm muối',
        hsk1_anchor: '这个菜很好吃。(Món này rất ngon.)',
        context_sentence: '汤有点淡，再放一点盐。',
        context_pinyin: 'Tāng yǒudiǎn dàn, zài fàng yìdiǎn yán.',
        context_meaning: 'Canh hơi nhạt, cho thêm một chút muối nữa.',
        memory_tip: '放 = đặt/cho vào; 盐 nhớ giống chữ 皿 (cái đĩa đựng muối).',
        is_premium: false,
      },
      {
        hanzi: '少放油',
        pinyin: 'shǎo fàng yóu',
        han_viet: 'thiểu phóng du',
        meaning: 'cho ít dầu ăn',
        hsk1_anchor: '我少喝一点水。(Tôi uống ít nước một chút.)',
        context_sentence: '客人要求这个菜少放油。',
        context_pinyin: 'Kèrén yāoqiú zhège cài shǎo fàng yóu.',
        context_meaning: 'Khách yêu cầu món này cho ít dầu thôi.',
        memory_tip: '油 có bộ Thủy (氵) bên trái vì dầu ăn là chất lỏng.',
        is_premium: false,
      },
      {
        hanzi: '加辣',
        pinyin: 'jiā là',
        han_viet: 'gia lạt',
        meaning: 'thêm cay / cho thêm ớt',
        hsk1_anchor: '我不要太热的茶。(Tôi không lấy trà quá nóng.)',
        context_sentence: '三号桌要加辣，别忘了。',
        context_pinyin: 'Sān hào zhuō yào jiā là, bié wàng le.',
        context_meaning: 'Bàn số 3 gọi thêm cay, đừng quên nhé.',
        memory_tip: '加 = cộng/thêm vào; nhớ cặp đối lập 加辣 (thêm cay) — 不辣 (không cay).',
        is_premium: false,
      },
      {
        hanzi: '煮熟',
        pinyin: 'zhǔ shú',
        han_viet: 'chử thục',
        meaning: 'nấu chín / luộc chín kỹ',
        hsk1_anchor: '中午我吃米饭。(Trưa tôi ăn cơm.)',
        context_sentence: '鸡肉一定要煮熟再出锅。',
        context_pinyin: 'Jīròu yídìng yào zhǔ shú zài chūguō.',
        context_meaning: 'Thịt gà nhất định phải nấu chín kỹ rồi mới ra chảo.',
        memory_tip: '煮 có 4 chấm Hỏa (灬) ở dưới biểu thị lửa đun từ đáy nồi.',
        is_premium: false,
      },
      {
        hanzi: '出锅',
        pinyin: 'chūguō',
        han_viet: 'xuất oa',
        meaning: 'ra chảo / múc khỏi nồi để lên đĩa',
        hsk1_anchor: '菜来了，请吃！(Món ra rồi, mời ăn!)',
        context_sentence: '面条好了，马上出锅！',
        context_pinyin: 'Miàntiáo hǎo le, mǎshàng chūguō!',
        context_meaning: 'Mì xong rồi, bắc ra khỏi nồi ngay đây!',
        memory_tip: '出 (ra ngoài) + 锅 (cái nồi/chảo) = ra khỏi chảo để bưng lên.',
        is_premium: true,
      },
      {
        hanzi: '太咸',
        pinyin: 'tài xián',
        han_viet: 'thái hàm',
        meaning: 'mặn quá',
        hsk1_anchor: '今天太热了。(Hôm nay nóng quá.)',
        context_sentence: '今天酱油放多了，有点太咸。',
        context_pinyin: 'Jīntiān jiàngyóu fàng duō le, yǒudiǎn tài xián.',
        context_meaning: 'Hôm nay cho nhiều nước tương quá, hơi bị mặn.',
        memory_tip: 'Mẫu HSK 1 太…了 ghép thẳng vào vị giác: 太咸了 (mặn quá rồi).',
        is_premium: true,
      },
      {
        hanzi: '大火',
        pinyin: 'dàhuǒ',
        han_viet: 'đại hỏa',
        meaning: 'lửa lớn / lửa to',
        hsk1_anchor: '这个苹果很大。(Quả táo này rất to.)',
        context_sentence: '水开了以后换大火煮两分钟。',
        context_pinyin: 'Shuǐ kāi le yǐhòu huàn dàhuǒ zhǔ liǎng fēnzhōng.',
        context_meaning: 'Sau khi nước sôi thì đổi lửa to đun hai phút.',
        memory_tip: '大 (to) + 火 (lửa) — chữ ghép 100% từ mặt chữ HSK 1 cực dễ nhớ.',
        is_premium: true,
      },
      {
        hanzi: '小火',
        pinyin: 'xiǎohuǒ',
        han_viet: 'tiểu hỏa',
        meaning: 'lửa nhỏ / liu riu',
        hsk1_anchor: '我的小猫很可爱。(Mèo nhỏ nhà tôi rất đáng yêu.)',
        context_sentence: '用小火慢慢炖十分钟。',
        context_pinyin: 'Yòng xiǎohuǒ mànmàn dùn shí fēnzhōng.',
        context_meaning: 'Dùng lửa nhỏ hầm từ từ mười phút.',
        memory_tip: '小 (nhỏ) + 火 (lửa) = vặn nhỏ lửa để ninh không bị cháy.',
        is_premium: true,
      },
      {
        hanzi: '打包',
        pinyin: 'dǎbāo',
        han_viet: 'đả bao',
        meaning: 'đóng hộp mang về',
        hsk1_anchor: '我买两个包子。(Tôi mua hai cái bánh bao.)',
        context_sentence: '这个菜客人要打包带走。',
        context_pinyin: 'Zhège cài kèrén yào dǎbāo dàizǒu.',
        context_meaning: 'Món này khách muốn đóng hộp mang đi.',
        memory_tip: '打 (làm/đóng) + 包 (bọc/gói, giống 包子 bánh bao) = gói mang về.',
        is_premium: true,
      },
      {
        hanzi: '洗菜',
        pinyin: 'xǐcài',
        han_viet: 'tẩy thái',
        meaning: 'rửa rau / sơ chế sạch',
        hsk1_anchor: '我回家洗手。(Tôi về nhà rửa tay.)',
        context_sentence: '你先去洗菜，我来准备汤。',
        context_pinyin: 'Nǐ xiān qù xǐcài, wǒ lái zhǔnbèi tāng.',
        context_meaning: 'Bạn đi rửa rau trước đi, để tôi chuẩn bị nước dùng.',
        memory_tip: '洗 có 3 chấm Thủy (氵) bên trái — mở vòi nước để rửa sạch.',
        is_premium: true,
      },
    ],
  },
  {
    context_slug: 'doi-song-hang-ngay',
    context_title: 'Đời sống hằng ngày',
    context_description:
      'Mở rộng câu sinh hoạt HSK 1 thành lời nói tự nhiên khi đi siêu thị, đặt xe, hỏi đường và sinh hoạt gia đình.',
    items: [
      {
        hanzi: '扫码付款',
        pinyin: 'sǎomǎ fùkuǎn',
        han_viet: 'tảo mã phó khoản',
        meaning: 'quét mã thanh toán',
        hsk1_anchor: '这个多少钱？(Cái này bao nhiêu tiền?)',
        context_sentence: '请问，这里可以扫码付款吗？',
        context_pinyin: 'Qǐngwèn, zhèlǐ kěyǐ sǎomǎ fùkuǎn ma?',
        context_meaning: 'Xin hỏi, ở đây có thể quét mã thanh toán không ạ?',
        memory_tip: '扫 có bộ Thủ (扌) như tay cầm điện thoại quét ngang mã QR.',
        is_premium: true,
      },
      {
        hanzi: '取快递',
        pinyin: 'qǔ kuàidì',
        han_viet: 'thủ khoái đệ',
        meaning: 'lấy hàng giao nhanh / nhận bưu kiện',
        hsk1_anchor: '我去商店买东西。(Tôi đi cửa hàng mua đồ.)',
        context_sentence: '我下楼去取一下快递。',
        context_pinyin: 'Wǒ xiàlóu qù qǔ yíxià kuàidì.',
        context_meaning: 'Tôi xuống lầu lấy đơn hàng giao nhanh một lát.',
        memory_tip: '快 (nhanh) + 递 (chuyển giao) = bưu phẩm giao nhanh.',
        is_premium: true,
      },
      {
        hanzi: '打车',
        pinyin: 'dǎchē',
        han_viet: 'đả xa',
        meaning: 'bắt taxi / đặt xe công nghệ',
        hsk1_anchor: '我坐出租车去学校。(Tôi đi taxi tới trường.)',
        context_sentence: '时间来不及了，我们打车去吧。',
        context_pinyin: 'Shíjiān láibují le, wǒmen dǎchē qù ba.',
        context_meaning: 'Không kịp giờ rồi, chúng ta đặt xe đi luôn nhé.',
        memory_tip: 'Trong khẩu ngữ người Trung nói 打车 ngắn gọn hơn nhiều so với 坐出租车.',
        is_premium: true,
      },
      {
        hanzi: '充电',
        pinyin: 'chōngdiàn',
        han_viet: 'sung điện',
        meaning: 'sạc pin',
        hsk1_anchor: '我的手机在桌子上。(Điện thoại tôi ở trên bàn.)',
        context_sentence: '我的手机没电了，要充电。',
        context_pinyin: 'Wǒ de shǒujī méi diàn le, yào chōngdiàn.',
        context_meaning: 'Điện thoại của tôi hết pin rồi, cần sạc.',
        memory_tip: '充 (nạp đầy) + 电 (điện) = nạp điện vào pin.',
        is_premium: true,
      },
      {
        hanzi: '关门',
        pinyin: 'guānmén',
        han_viet: 'quan môn',
        meaning: 'đóng cửa',
        hsk1_anchor: '请开门！(Làm ơn mở cửa!)',
        context_sentence: '出去的时候记得关门。',
        context_pinyin: 'Chūqù de shíhou jìde guānmén.',
        context_meaning: 'Lúc ra ngoài nhớ đóng cửa nhé.',
        memory_tip: '门 giống hai cánh cửa mở toang; thêm thanh ngang gài lại thành 关 (đóng).',
        is_premium: true,
      },
      {
        hanzi: '忘带',
        pinyin: 'wàng dài',
        han_viet: 'vong đới',
        meaning: 'quên mang theo',
        hsk1_anchor: '今天我不去医院。(Hôm nay tôi không đi bệnh viện.)',
        context_sentence: '糟了，我忘带钥匙了！',
        context_pinyin: 'Zāo le, wǒ wàng dài yàoshi le!',
        context_meaning: 'Hỏng rồi, tôi quên mang chìa khóa rồi!',
        memory_tip: '忘 gồm 亡 (mất) + 心 (tâm): mất khỏi tâm trí là quên.',
        is_premium: true,
      },
      {
        hanzi: '换零钱',
        pinyin: 'huàn língqián',
        han_viet: 'hoán linh tiền',
        meaning: 'đổi tiền lẻ',
        hsk1_anchor: '我有十块钱。(Tôi có mười tệ.)',
        context_sentence: '不好意思，能换一下零钱吗？',
        context_pinyin: 'Bù hǎoyìsi, néng huàn yíxià língqián ma?',
        context_meaning: 'Ngại quá, có thể đổi giúp tôi ít tiền lẻ được không?',
        memory_tip: '换 có bộ Thủ (扌) trao tay từ tờ tiền lớn sang 钱 (tiền).',
        is_premium: true,
      },
      {
        hanzi: '找零',
        pinyin: 'zhǎolíng',
        han_viet: 'trảo linh',
        meaning: 'thối lại tiền thừa',
        hsk1_anchor: '给你五十块。(Gửi bạn 50 tệ.)',
        context_sentence: '这是找零的五块钱，请点一下。',
        context_pinyin: 'Zhè shì zhǎolíng de wǔ kuài qián, qǐng diǎn yíxià.',
        context_meaning: 'Đây là 5 tệ tiền thối lại, mời anh/chị kiểm tra giúp.',
        memory_tip: '找 không chỉ là tìm đồ mà khi tính tiền nghĩa là trả lại tiền thừa.',
        is_premium: true,
      },
      {
        hanzi: '排队',
        pinyin: 'páiduì',
        han_viet: 'bài đội',
        meaning: 'xếp hàng',
        hsk1_anchor: '医院里有很多人。(Trong bệnh viện có rất nhiều người.)',
        context_sentence: '买票的人很多，请排队。',
        context_pinyin: 'Mǎi piào de rén hěn duō, qǐng páiduì.',
        context_meaning: 'Người mua vé rất đông, vui lòng xếp hàng.',
        memory_tip: '排 (sắp hàng) + 队 (đội ngũ) = đứng thành hàng ngay ngắn.',
        is_premium: true,
      },
      {
        hanzi: '加微信',
        pinyin: 'jiā Wēixìn',
        han_viet: 'gia Vi Tín',
        meaning: 'kết bạn WeChat',
        hsk1_anchor: '你的电话号码是多少？(Số điện thoại của bạn là gì?)',
        context_sentence: '我们加个微信吧，联系方便。',
        context_pinyin: 'Wǒmen jiā ge Wēixìn ba, liánxì fāngbiàn.',
        context_meaning: 'Chúng ta kết bạn WeChat nhé, liên lạc cho tiện.',
        memory_tip: 'Thay vì xin số điện thoại như sách cũ, câu cửa miệng hiện đại là 加个微信.',
        is_premium: true,
      },
    ],
  },
  {
    context_slug: 'phuc-vu-nha-hang',
    context_title: 'Phục vụ & Nhà hàng',
    context_description:
      'Mẫu câu chào khách, xếp bàn, nhận order, báo hết món và tính tiền nhanh gọn trong quán ăn, trà sữa, nhà hàng.',
    items: [
      {
        hanzi: '几位',
        pinyin: 'jǐ wèi',
        han_viet: 'kỷ vị',
        meaning: 'mấy vị / đi mấy người (lịch sự)',
        hsk1_anchor: '你家有几口人？(Nhà bạn có mấy người?)',
        context_sentence: '欢迎光临！请问一共几位？',
        context_pinyin: 'Huānyíng guānglín! Qǐngwèn yígòng jǐ wèi?',
        context_meaning: 'Chào mừng quý khách! Xin hỏi tổng cộng đi mấy vị ạ?',
        memory_tip: 'Đừng dùng 几口 cho khách hàng — luôn dùng lượng từ 位 (vị) cho trang trọng.',
        is_premium: true,
      },
      {
        hanzi: '点菜',
        pinyin: 'diǎncài',
        han_viet: 'điểm thái',
        meaning: 'gọi món',
        hsk1_anchor: '你想吃什么菜？(Bạn muốn ăn món gì?)',
        context_sentence: '这是菜单，请问现在点菜吗？',
        context_pinyin: 'Zhè shì càidān, qǐngwèn xiànzài diǎncài ma?',
        context_meaning: 'Đây là thực đơn ạ, xin hỏi quý khách gọi món luôn chưa?',
        memory_tip: '点 (chấm/chọn) + 菜 (món ăn) = chỉ chọn món trên thực đơn.',
        is_premium: true,
      },
      {
        hanzi: '买单',
        pinyin: 'mǎidān',
        han_viet: 'mãi đơn',
        meaning: 'thanh toán / tính tiền bàn ăn',
        hsk1_anchor: '我买一杯茶。(Tôi mua một cốc trà.)',
        context_sentence: '服务员，麻烦三号桌买单！',
        context_pinyin: 'Fúwùyuán, máfan sān hào zhuō mǎidān!',
        context_meaning: 'Phục vụ ơi, làm phiền tính tiền giúp bàn số 3!',
        memory_tip: '买 (mua) + 单 (tờ hóa đơn) = chốt hóa đơn trả tiền.',
        is_premium: true,
      },
      {
        hanzi: '服务员',
        pinyin: 'fúwùyuán',
        han_viet: 'phục vụ viên',
        meaning: 'nhân viên phục vụ',
        hsk1_anchor: '他是我的朋友。(Anh ấy là bạn của tôi.)',
        context_sentence: '服务员，请帮我加一点热水。',
        context_pinyin: 'Fúwùyuán, qǐng bāng wǒ jiā yìdiǎn rèshuǐ.',
        context_meaning: 'Phục vụ ơi, vui lòng thêm giúp tôi chút nước nóng.',
        memory_tip: 'Âm Hán Việt giống hệt tiếng Việt: phục vụ viên.',
        is_premium: true,
      },
      {
        hanzi: '卖完了',
        pinyin: 'mài wán le',
        han_viet: 'mại hoàn liễu',
        meaning: 'bán hết rồi',
        hsk1_anchor: '我买完东西了。(Tôi mua xong đồ rồi.)',
        context_sentence: '抱歉，今天的牛肉面已经卖完了。',
        context_pinyin: 'Bàoqiàn, jīntiān de niúròumiàn yǐjīng mài wán le.',
        context_meaning: 'Xin lỗi ạ, mì bò hôm nay đã bán hết rồi.',
        memory_tip: '买 (mua) khác 卖 (bán) ở nét 十 trên đầu: bán có thêm 十 tệ mang về!',
        is_premium: true,
      },
      {
        hanzi: '等一下',
        pinyin: 'děng yíxià',
        han_viet: 'đẳng nhất hạ',
        meaning: 'chờ một lát',
        hsk1_anchor: '我在门外等你。(Tôi đợi bạn ngoài cửa.)',
        context_sentence: '菜正在炒，请您稍微等一下。',
        context_pinyin: 'Cài zhèngzài chǎo, qǐng nín shāowēi děng yíxià.',
        context_meaning: 'Món đang được xào, mời quý khách vui lòng đợi một lát.',
        memory_tip: 'Ghép 请 + 您 + 等一下 để làm dịu khách hàng khi quán đông.',
        is_premium: true,
      },
      {
        hanzi: '发票',
        pinyin: 'fāpiào',
        han_viet: 'phát phiếu',
        meaning: 'hóa đơn đỏ / hóa đơn thanh toán',
        hsk1_anchor: '我买两张电影票。(Tôi mua hai vé xem phim.)',
        context_sentence: '请问需要开发票吗？',
        context_pinyin: 'Qǐngwèn xūyào kāi fāpiào ma?',
        context_meaning: 'Xin hỏi quý khách có cần xuất hóa đơn không ạ?',
        memory_tip: 'Động từ đi cùng luôn là 开 (mở/xuất): 开发票.',
        is_premium: true,
      },
      {
        hanzi: '餐巾纸',
        pinyin: 'cānjīnzhǐ',
        han_viet: 'xan cân chỉ',
        meaning: 'khăn giấy ăn',
        hsk1_anchor: '桌子上有一张纸。(Trên bàn có một tờ giấy.)',
        context_sentence: '请再给我们拿一盒餐巾纸。',
        context_pinyin: 'Qǐng zài gěi wǒmen ná yì hé cānjīnzhǐ.',
        context_meaning: 'Vui lòng lấy thêm cho chúng tôi một hộp khăn giấy ăn.',
        memory_tip: '餐 (bữa ăn) + 巾 (khăn) + 纸 (giấy) = giấy ăn trên bàn.',
        is_premium: true,
      },
    ],
  },
  {
    context_slug: 'cong-xuong-bao-tri',
    context_title: 'Công xưởng & Bảo trì',
    context_description:
      'Từ khóa vận hành dây chuyền, kiểm hàng, báo lỗi máy, tăng ca và an toàn lao động trong nhà máy.',
    items: [
      {
        hanzi: '开机',
        pinyin: 'kāijī',
        han_viet: 'khai cơ',
        meaning: 'bật máy / khởi động thiết bị',
        hsk1_anchor: '老师会开电脑吗？(Thầy biết mở máy tính không?)',
        context_sentence: '检查好以后再按绿色按钮开机。',
        context_pinyin: 'Jiǎnchá hǎo yǐhòu zài àn lǜsè ànniǔ kāijī.',
        context_meaning: 'Kiểm tra ổn thỏa xong hãy bấm nút xanh để bật máy.',
        memory_tip: '开 (mở) + 机 (máy móc, như 飞机 máy bay, 手机 điện thoại).',
        is_premium: true,
      },
      {
        hanzi: '关机',
        pinyin: 'guānjī',
        han_viet: 'quan cơ',
        meaning: 'tắt máy / ngắt thiết bị',
        hsk1_anchor: '下班了，我们回家。(Tan làm rồi, chúng ta về nhà.)',
        context_sentence: '下班以前一定要先关机断电。',
        context_pinyin: 'Xiàbān yǐqián yídìng yào xiān guānjī duàndiàn.',
        context_meaning: 'Trước khi tan ca nhất định phải tắt máy ngắt điện trước.',
        memory_tip: 'Cặp ngược nghĩa hoàn hảo: 开机 (bật máy) ↔ 关机 (tắt máy).',
        is_premium: true,
      },
      {
        hanzi: '检查',
        pinyin: 'jiǎnchá',
        han_viet: 'kiểm tra',
        meaning: 'kiểm tra chất lượng / rà soát',
        hsk1_anchor: '我看一下你的书。(Tôi xem qua sách của bạn một chút.)',
        context_sentence: '这批货需要再检查一遍。',
        context_pinyin: 'Zhè pī huò xūyào zài jiǎnchá yí biàn.',
        context_meaning: 'Lô hàng này cần kiểm tra lại thêm một lượt.',
        memory_tip: 'Âm Hán Việt giống hệt: kiểm tra (检查).',
        is_premium: true,
      },
      {
        hanzi: '坏了',
        pinyin: 'huài le',
        han_viet: 'hoại liễu',
        meaning: 'bị hỏng rồi',
        hsk1_anchor: '这个杯子不好了。(Cái cốc này không tốt nữa rồi.)',
        context_sentence: '二号机器坏了，快叫人来修。',
        context_pinyin: 'Èr hào jīqì huài le, kuài jiào rén lái xiū.',
        context_meaning: 'Máy số 2 hỏng rồi, gọi người đến sửa nhanh lên.',
        memory_tip: '坏 bên trái có bộ Thổ (土) + bên phải chữ 不 (không): đất vỡ hỏng không dùng được.',
        is_premium: true,
      },
      {
        hanzi: '修理',
        pinyin: 'xiūlǐ',
        han_viet: 'tu lý',
        meaning: 'sửa chữa / bảo trì',
        hsk1_anchor: '我请他帮我。(Tôi nhờ anh ấy giúp tôi.)',
        context_sentence: '师傅正在修理那台旧机器。',
        context_pinyin: 'Shīfu zhèngzài xiūlǐ nà tái jiù jīqì.',
        context_meaning: 'Bác thợ cả đang sửa cái máy cũ kia.',
        memory_tip: 'Tu sửa thiết bị = 修理; gọi tắt 1 chữ trong xưởng là 修.',
        is_premium: true,
      },
      {
        hanzi: '安全帽',
        pinyin: 'ānquánmào',
        han_viet: 'an toàn mạo',
        meaning: 'mũ bảo hộ lao động',
        hsk1_anchor: '我戴着蓝色的帽子。(Tôi đang đội chiếc mũ xanh lam.)',
        context_sentence: '进车间必须戴好安全帽。',
        context_pinyin: 'Jìn chējiān bìxū dài hǎo ānquánmào.',
        context_meaning: 'Vào phân xưởng bắt buộc phải đội mũ bảo hộ gọn gàng.',
        memory_tip: '安全 (an toàn) + 帽 (mũ/nón) = mũ an toàn.',
        is_premium: true,
      },
      {
        hanzi: '加班',
        pinyin: 'jiābān',
        han_viet: 'gia ban',
        meaning: 'tăng ca / làm thêm giờ',
        hsk1_anchor: '我八点去工作。(8 giờ tôi đi làm việc.)',
        context_sentence: '今天订单多，晚上要加班两个小时。',
        context_pinyin: 'Jīntiān dìngdān duō, wǎnshang yào jiābān liǎng ge xiǎoshí.',
        context_meaning: 'Hôm nay đơn nhiều, tối nay phải tăng ca hai tiếng.',
        memory_tip: '加 (thêm) + 班 (ca làm) = làm thêm ca.',
        is_premium: true,
      },
      {
        hanzi: '合格',
        pinyin: 'hégé',
        han_viet: 'hợp cách',
        meaning: 'đạt chuẩn / đạt yêu cầu QC',
        hsk1_anchor: '这个写得很对。(Cái này viết rất đúng.)',
        context_sentence: '这批产品全部检查合格。',
        context_pinyin: 'Zhè pī chǎnpǐn quánbù jiǎnchá hégé.',
        context_meaning: 'Lô sản phẩm này kiểm tra đều đạt chuẩn hết rồi.',
        memory_tip: 'Hợp quy cách (合格) = hàng đạt QC; 不合格 = hàng lỗi loại.',
        is_premium: true,
      },
    ],
  },
  {
    context_slug: 'van-phong-cong-so',
    context_title: 'Văn phòng & Công sở',
    context_description:
      'Mẫu câu họp nhanh, gửi file, báo cáo tiến độ, xin nghỉ phép và trao đổi lịch hẹn lịch sự với đồng nghiệp/sếp.',
    items: [
      {
        hanzi: '开会',
        pinyin: 'kāihuì',
        han_viet: 'khai hội',
        meaning: 'họp / tham dự cuộc họp',
        hsk1_anchor: '我下午在公司。(Buổi chiều tôi ở công ty.)',
        context_sentence: '十点在三楼开会，别迟到。',
        context_pinyin: 'Shí diǎn zài sānlóu kāihuì, bié chídào.',
        context_meaning: '10 giờ họp ở tầng 3, đừng đến muộn nhé.',
        memory_tip: '开 (mở) + 会 (cuộc họp) = mở cuộc họp.',
        is_premium: true,
      },
      {
        hanzi: '发文件',
        pinyin: 'fā wénjiàn',
        han_viet: 'phát văn kiện',
        meaning: 'gửi tài liệu / gửi file',
        hsk1_anchor: '我给你写信。(Tôi viết thư cho bạn.)',
        context_sentence: '资料我待会儿微信发文件给你。',
        context_pinyin: 'Zīliào wǒ dāihuìr Wēixìn fā wénjiàn gěi nǐ.',
        context_meaning: 'Tài liệu lát nữa tôi gửi file qua WeChat cho bạn nhé.',
        memory_tip: '发 (gửi đi) + 文件 (tài liệu văn bản) = gửi file.',
        is_premium: true,
      },
      {
        hanzi: '打印',
        pinyin: 'dǎyìn',
        han_viet: 'đả ấn',
        meaning: 'in ấn tài liệu',
        hsk1_anchor: '请看这张纸。(Xin hãy xem tờ giấy này.)',
        context_sentence: '帮我把这个合同打印两份。',
        context_pinyin: 'Bāng wǒ bǎ zhège hétong dǎyìn liǎng fèn.',
        context_meaning: 'In giúp tôi bản hợp đồng này thành hai bản.',
        memory_tip: '打 (bấm lệnh) + 印 (đóng dấu/in) = in ra giấy.',
        is_premium: true,
      },
      {
        hanzi: '签名',
        pinyin: 'qiānmíng',
        han_viet: 'thiêm danh',
        meaning: 'ký tên',
        hsk1_anchor: '你叫什么名字？(Bạn tên là gì?)',
        context_sentence: '请您在这里签名确认。',
        context_pinyin: 'Qǐng nín zài zhèlǐ qiānmíng quèrèn.',
        context_meaning: 'Mời anh/chị ký tên xác nhận ở đây ạ.',
        memory_tip: '签 có bộ Trúc (竹) như cây bút tre ký lên 名 (tên).',
        is_premium: true,
      },
      {
        hanzi: '请假',
        pinyin: 'qǐngjià',
        han_viet: 'thỉnh giả',
        meaning: 'xin nghỉ phép',
        hsk1_anchor: '明天我不去上班。(Ngày mai tôi không đi làm.)',
        context_sentence: '家里有点事，明天我想请假一天。',
        context_pinyin: 'Jiālǐ yǒudiǎn shì, míngtiān wǒ xiǎng qǐngjià yì tiān.',
        context_meaning: 'Nhà có chút việc, ngày mai tôi muốn xin nghỉ phép một ngày.',
        memory_tip: '请 (xin) + 假 (ngày nghỉ, thanh 4 jià) — chú ý đọc thanh 4 khác với 放假!',
        is_premium: true,
      },
      {
        hanzi: '汇报',
        pinyin: 'huìbào',
        han_viet: 'hối báo',
        meaning: 'báo cáo công việc',
        hsk1_anchor: '我跟经理说一下。(Tôi nói với giám đốc một chút.)',
        context_sentence: '下午三点我向经理汇报进度。',
        context_pinyin: 'Xiàwǔ sān diǎn wǒ xiàng jīnglǐ huìbào jìndù.',
        context_meaning: '3 giờ chiều tôi báo cáo tiến độ với giám đốc.',
        memory_tip: '报 (báo tin) tổng hợp lại gửi lên cấp trên gọi là 汇报.',
        is_premium: true,
      },
      {
        hanzi: '确认',
        pinyin: 'quèrèn',
        han_viet: 'xác nhận',
        meaning: 'xác nhận lại thông tin',
        hsk1_anchor: '是这个时间吗？(Là thời gian này phải không?)',
        context_sentence: '我再跟客户确认一下时间。',
        context_pinyin: 'Wǒ zài gēn kèhù quèrèn yíxià shíjiān.',
        context_meaning: 'Tôi xác nhận lại thời gian với khách hàng một chút.',
        memory_tip: 'Khớp 100% âm Hán Việt: xác nhận (确认).',
        is_premium: true,
      },
      {
        hanzi: '安排',
        pinyin: 'ānpái',
        han_viet: 'an bài',
        meaning: 'sắp xếp / bố trí lịch',
        hsk1_anchor: '明天见面好吗？(Ngày mai gặp mặt được không?)',
        context_sentence: '好的，我马上为您安排会议室。',
        context_pinyin: 'Hǎo de, wǒ mǎshàng wèi nín ānpái huìyìshì.',
        context_meaning: 'Vâng ạ, tôi sắp xếp ngay phòng họp cho anh/chị.',
        memory_tip: '安 (ổn định) + 排 (xếp hàng) = thu xếp mọi thứ ngay ngắn.',
        is_premium: true,
      },
    ],
  },
  {
    context_slug: 'thuong-luong-nhap-hang',
    context_title: 'Thương lượng & Nhập hàng',
    context_description:
      'Biến tấu 多少钱 / 买 / 少 của HSK 1 để hỏi giá sỉ, xin chiết khấu, chốt số lượng tối thiểu và ngày giao hàng.',
    items: [
      {
        hanzi: '批发价',
        pinyin: 'pīfājià',
        han_viet: 'phê phát giá',
        meaning: 'giá bán sỉ / giá buôn',
        hsk1_anchor: '这件衣服多少钱？(Chiếc áo này bao nhiêu tiền?)',
        context_sentence: '拿五十件的话，批发价怎么算？',
        context_pinyin: 'Ná wǔshí jiàn de huà, pīfājià zěnme suàn?',
        context_meaning: 'Nếu lấy 50 chiếc thì giá sỉ tính như thế nào ạ?',
        memory_tip: '批 (cả lô) + 发 (xuất đi) + 价 (giá cả) = giá xuất sỉ.',
        is_premium: true,
      },
      {
        hanzi: '便宜点',
        pinyin: 'piányi diǎn',
        han_viet: 'tiện nghi điểm',
        meaning: 'rẻ hơn chút / bớt chút giá',
        hsk1_anchor: '这个太贵了！(Cái này đắt quá!)',
        context_sentence: '我是老客户了，便宜点可以吗？',
        context_pinyin: 'Wǒ shì lǎo kèhù le, piányi diǎn kěyǐ ma?',
        context_meaning: 'Tôi là khách quen rồi, bớt giá rẻ hơn chút được không?',
        memory_tip: 'Chữ 便 ở đây đọc là pián (không phải biàn như trong 方便).',
        is_premium: true,
      },
      {
        hanzi: '打折',
        pinyin: 'dǎzhé',
        han_viet: 'đả chiết',
        meaning: 'giảm giá / chiết khấu',
        hsk1_anchor: '今天买东西少花钱。(Hôm nay mua đồ tốn ít tiền.)',
        context_sentence: '买满一千块钱能打折吗？',
        context_pinyin: 'Mǎi mǎn yìqiān kuài qián néng dǎzhé ma?',
        context_meaning: 'Mua đủ một nghìn tệ có được giảm giá không ạ?',
        memory_tip: 'Lưu ý: 打八折 = giảm còn 80% (tức là giảm 20%), không phải giảm 80%!',
        is_premium: true,
      },
      {
        hanzi: '有现货',
        pinyin: 'yǒu xiànhuò',
        han_viet: 'hữu hiện hóa',
        meaning: 'có sẵn hàng trong kho',
        hsk1_anchor: '你们有黑色的吗？(Các bạn có màu đen không?)',
        context_sentence: '这个颜色现在有现货吗？',
        context_pinyin: 'Zhège yánsè xiànzài yǒu xiànhuò ma?',
        context_meaning: 'Màu này hiện tại có sẵn hàng không ạ?',
        memory_tip: '现 (hiện tại đang có) + 货 (hàng hóa) = hàng sẵn giao ngay.',
        is_premium: true,
      },
      {
        hanzi: '发货',
        pinyin: 'fāhuò',
        han_viet: 'phát hóa',
        meaning: 'gửi hàng / xuất hàng đi',
        hsk1_anchor: '明天能到吗？(Ngày mai có đến được không?)',
        context_sentence: '今天付款的话，什么时候发货？',
        context_pinyin: 'Jīntiān fùkuǎn de huà, shénme shíhou fāhuò?',
        context_meaning: 'Nếu hôm nay thanh toán thì bao giờ gửi hàng đi ạ?',
        memory_tip: '发 (gửi đi) + 货 (hàng hóa) = gửi hàng từ kho xưởng.',
        is_premium: true,
      },
      {
        hanzi: '样品',
        pinyin: 'yàngpǐn',
        han_viet: 'dạng phẩm',
        meaning: 'hàng mẫu (test trước khi nhập lô)',
        hsk1_anchor: '我想看一看。(Tôi muốn xem thử một chút.)',
        context_sentence: '先寄两个样品给我看看质量。',
        context_pinyin: 'Xiān jì liǎng ge yàngpǐn gěi wǒ kànkan zhìliàng.',
        context_meaning: 'Gửi trước cho tôi hai mẫu để xem thử chất lượng nhé.',
        memory_tip: '样 (mẫu mã) + 品 (sản phẩm) = sản phẩm mẫu.',
        is_premium: true,
      },
      {
        hanzi: '质量',
        pinyin: 'zhìliàng',
        han_viet: 'chất lượng',
        meaning: 'chất lượng sản phẩm',
        hsk1_anchor: '这个很好用。(Cái này dùng rất tốt.)',
        context_sentence: '这家的货质量怎么样？',
        context_pinyin: 'Zhè jiā de huò zhìliàng zěnmeyàng?',
        context_meaning: 'Chất lượng hàng của nhà cung cấp này thế nào?',
        memory_tip: 'Âm Hán Việt giống y tiếng Việt: chất lượng (质量).',
        is_premium: true,
      },
      {
        hanzi: '包邮',
        pinyin: 'bāoyóu',
        han_viet: 'bao bưu',
        meaning: 'miễn phí vận chuyển (freeship)',
        hsk1_anchor: '一共多少钱？(Tổng cộng bao nhiêu tiền?)',
        context_sentence: '发到广州仓库可以包邮吗？',
        context_pinyin: 'Fā dào Guǎngzhōu cāngkù kěyǐ bāoyóu ma?',
        context_meaning: 'Gửi tới kho Quảng Châu có được miễn phí ship không ạ?',
        memory_tip: '包 (bao trọn) + 邮 (bưu phí vận chuyển) = freeship.',
        is_premium: true,
      },
    ],
  },
];

export const DEFAULT_CONTEXTUAL_TEMPLATES: ContextualVocabTemplate[] = (() => {
  const list: ContextualVocabTemplate[] = [];
  for (const pack of DEFAULT_PACK_DEFS) {
    pack.items.forEach((item, idx) => {
      list.push({
        id: `tpl-${pack.context_slug}-${idx + 1}`,
        context_slug: pack.context_slug,
        context_title: pack.context_title,
        context_description: pack.context_description,
        hanzi: item.hanzi,
        pinyin: item.pinyin,
        han_viet: item.han_viet,
        meaning: item.meaning,
        hsk1_anchor: item.hsk1_anchor,
        context_sentence: item.context_sentence,
        context_pinyin: item.context_pinyin,
        context_meaning: item.context_meaning,
        memory_tip: item.memory_tip,
        is_premium: item.is_premium ?? true,
        sort_order: idx + 1,
      });
    });
  }
  return list;
})();

export function groupTemplatesIntoPacks(
  templates: ContextualVocabTemplate[]
): ContextualPackSummary[] {
  const map = new Map<string, ContextualPackSummary>();
  for (const tpl of templates) {
    const slug = tpl.context_slug.trim() || 'bo-sung';
    const existing = map.get(slug);
    if (!existing) {
      map.set(slug, {
        context_slug: slug,
        context_title: tpl.context_title || slug,
        context_description: tpl.context_description || '',
        items: [tpl],
        freeCount: tpl.is_premium ? 0 : 1,
        totalCount: 1,
      });
    } else {
      existing.items.push(tpl);
      existing.totalCount += 1;
      if (!tpl.is_premium) existing.freeCount += 1;
      if (!existing.context_description && tpl.context_description) {
        existing.context_description = tpl.context_description;
      }
    }
  }
  for (const pack of map.values()) {
    pack.items.sort((a, b) => a.sort_order - b.sort_order);
  }
  return Array.from(map.values());
}

export async function loadContextualTemplates(): Promise<{
  templates: ContextualVocabTemplate[];
  fromSupabase: boolean;
  missingTable: boolean;
}> {
  const supabase = getBrowserSupabaseClient();
  if (!supabase) {
    return { templates: DEFAULT_CONTEXTUAL_TEMPLATES, fromSupabase: false, missingTable: false };
  }

  try {
    const { data, error } = await supabase
      .from('contextual_vocab_templates')
      .select('*')
      .order('context_slug', { ascending: true })
      .order('sort_order', { ascending: true });

    if (error) {
      return {
        templates: DEFAULT_CONTEXTUAL_TEMPLATES,
        fromSupabase: false,
        missingTable: isMissingPersonalTableError(error),
      };
    }

    if (!Array.isArray(data) || data.length === 0) {
      return {
        templates: DEFAULT_CONTEXTUAL_TEMPLATES,
        fromSupabase: true,
        missingTable: false,
      };
    }

    const parsed: ContextualVocabTemplate[] = (data as Record<string, unknown>[])
      .map((row, idx) => ({
        id: String(row.id ?? `tpl-db-${idx}`),
        context_slug: String(row.context_slug ?? '').trim(),
        context_title: String(row.context_title ?? '').trim(),
        context_description: String(row.context_description ?? '').trim(),
        hanzi: String(row.hanzi ?? '').trim(),
        pinyin: String(row.pinyin ?? '').trim(),
        han_viet: String(row.han_viet ?? '').trim(),
        meaning: String(row.meaning ?? '').trim(),
        hsk1_anchor: String(row.hsk1_anchor ?? '').trim(),
        context_sentence: String(row.context_sentence ?? '').trim(),
        context_pinyin: String(row.context_pinyin ?? '').trim(),
        context_meaning: String(row.context_meaning ?? '').trim(),
        memory_tip: String(row.memory_tip ?? '').trim(),
        is_premium: typeof row.is_premium === 'boolean' ? row.is_premium : true,
        sort_order: Number(row.sort_order ?? idx + 1) || idx + 1,
      }))
      .filter((t) => t.hanzi && t.meaning && t.context_slug);

    return {
      templates: parsed.length > 0 ? parsed : DEFAULT_CONTEXTUAL_TEMPLATES,
      fromSupabase: true,
      missingTable: false,
    };
  } catch {
    return { templates: DEFAULT_CONTEXTUAL_TEMPLATES, fromSupabase: false, missingTable: false };
  }
}

// =====================================================================
// HSK 1 BASE CONVERTER ("Cách A: Bộ gốc HSK 1 (3.0) chuẩn")
// =====================================================================

export function buildHsk1BasePersonalItems(limit: 15 | 100 | 300): Omit<
  PersonalVocabItem,
  'id' | 'deck_id' | 'user_id' | 'created_at' | 'updated_at'
>[] {
  const topicMap = new Map(HSK1_VOCAB_300_TOPICS.map((t) => [t.id, t.title]));
  const slice = HSK1_VOCAB_300_ITEMS.slice(0, limit);
  const nowIso = new Date().toISOString();
  return slice.map((item) => ({
    hanzi: item.hanzi,
    pinyin: item.pinyin,
    han_viet: item.hanViet,
    meaning: item.meaning,
    hsk1_anchor: `${item.hanzi} (${item.pinyin}) — ${item.meaning}`,
    context_sentence: item.exampleHanzi,
    context_pinyin: item.examplePinyin,
    context_meaning: item.exampleMeaning,
    memory_tip: `Chủ đề: ${topicMap.get(item.topicId) ?? 'HSK 1 (3.0)'}`,
    personal_note: '',
    is_pinned: false,
    srs_stage: 0,
    next_review_at: nowIso,
    last_reviewed_at: null,
    correct_count: 0,
    wrong_count: 0,
  }));
}

export function buildGuestDemoSnapshot(): {
  decks: PersonalVocabDeck[];
  items: PersonalVocabItem[];
} {
  const nowIso = new Date().toISOString();
  const chefTemplates = DEFAULT_CONTEXTUAL_TEMPLATES.filter(
    (t) => t.context_slug === 'dau-bep-nau-an' && !t.is_premium
  );
  const deckId = 'demo-deck-chef-starter';
  const deck: PersonalVocabDeck = {
    id: deckId,
    user_id: GUEST_USER_ID,
    title: 'Đầu bếp & Nấu ăn (Bản dùng thử)',
    source_type: 'template',
    context_slug: 'dau-bep-nau-an',
    description:
      'Mẫu sổ cá nhân hóa Biến tấu HSK 1+: neo câu HSK 1 quen thuộc sang lời nói thực chiến trong bếp.',
    created_at: nowIso,
    updated_at: nowIso,
  };

  const items: PersonalVocabItem[] = chefTemplates.map((tpl, idx) => ({
    id: `demo-item-${idx + 1}`,
    deck_id: deckId,
    user_id: GUEST_USER_ID,
    hanzi: tpl.hanzi,
    pinyin: tpl.pinyin,
    han_viet: tpl.han_viet,
    meaning: tpl.meaning,
    hsk1_anchor: tpl.hsk1_anchor,
    context_sentence: tpl.context_sentence,
    context_pinyin: tpl.context_pinyin,
    context_meaning: tpl.context_meaning,
    memory_tip: tpl.memory_tip,
    personal_note: '',
    is_pinned: idx === 0,
    srs_stage: 0,
    next_review_at: nowIso,
    last_reviewed_at: null,
    correct_count: 0,
    wrong_count: 0,
    created_at: nowIso,
    updated_at: nowIso,
  }));

  return { decks: [deck], items };
}

function readLocalNotebook(userId?: string | null): {
  decks: PersonalVocabDeck[];
  items: PersonalVocabItem[];
} | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(getNotebookStorageKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      decks?: PersonalVocabDeck[];
      items?: PersonalVocabItem[];
    };
    if (!Array.isArray(parsed.decks) || !Array.isArray(parsed.items)) return null;
    return { decks: parsed.decks, items: parsed.items };
  } catch {
    return null;
  }
}

export function writeLocalNotebook(
  userId: string | null | undefined,
  decks: PersonalVocabDeck[],
  items: PersonalVocabItem[]
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      getNotebookStorageKey(userId),
      JSON.stringify({ decks, items })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export async function loadPersonalNotebook(
  userId?: string | null
): Promise<PersonalNotebookSnapshot> {
  const localData = readLocalNotebook(userId);
  if (!userId) {
    if (localData && localData.decks.length > 0) {
      return {
        decks: localData.decks,
        items: localData.items,
        cloudSynced: false,
        missingTables: false,
      };
    }
    const demo = buildGuestDemoSnapshot();
    writeLocalNotebook(null, demo.decks, demo.items);
    return {
      decks: demo.decks,
      items: demo.items,
      cloudSynced: false,
      missingTables: false,
    };
  }

  const supabase = getBrowserSupabaseClient();
  if (!supabase) {
    const fallback = localData ?? { decks: [], items: [] };
    return { ...fallback, cloudSynced: false, missingTables: false };
  }

  try {
    const [decksRes, itemsRes] = await Promise.all([
      supabase
        .from('user_personal_vocab_decks')
        .select('*')
        .eq('user_id', userId)
        .order('updated_at', { ascending: false }),
      supabase
        .from('user_personal_vocab_items')
        .select('*')
        .eq('user_id', userId)
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: true }),
    ]);

    if (decksRes.error || itemsRes.error) {
      const missing =
        isMissingPersonalTableError(decksRes.error) ||
        isMissingPersonalTableError(itemsRes.error);
      const fallback = localData ?? { decks: [], items: [] };
      return {
        decks: fallback.decks,
        items: fallback.items,
        cloudSynced: false,
        missingTables: missing,
      };
    }

    const decks: PersonalVocabDeck[] = ((decksRes.data ?? []) as Record<string, unknown>[]).map(
      (r) => ({
        id: String(r.id),
        user_id: String(r.user_id),
        title: String(r.title ?? 'Bộ từ vựng cá nhân'),
        source_type: (['hsk1_base', 'template', 'ai_custom', 'manual'].includes(
          String(r.source_type ?? '')
        )
          ? String(r.source_type)
          : 'manual') as PersonalDeckSourceType,
        context_slug: String(r.context_slug ?? ''),
        description: String(r.description ?? ''),
        created_at: String(r.created_at ?? new Date().toISOString()),
        updated_at: String(r.updated_at ?? new Date().toISOString()),
      })
    );

    const items: PersonalVocabItem[] = ((itemsRes.data ?? []) as Record<string, unknown>[]).map(
      (r) => ({
        id: String(r.id),
        deck_id: String(r.deck_id),
        user_id: String(r.user_id),
        hanzi: String(r.hanzi ?? '').trim(),
        pinyin: String(r.pinyin ?? '').trim(),
        han_viet: String(r.han_viet ?? '').trim(),
        meaning: String(r.meaning ?? '').trim(),
        hsk1_anchor: String(r.hsk1_anchor ?? '').trim(),
        context_sentence: String(r.context_sentence ?? '').trim(),
        context_pinyin: String(r.context_pinyin ?? '').trim(),
        context_meaning: String(r.context_meaning ?? '').trim(),
        memory_tip: String(r.memory_tip ?? '').trim(),
        personal_note: String(r.personal_note ?? '').trim(),
        is_pinned: Boolean(r.is_pinned),
        srs_stage: Math.max(0, Math.min(5, Number(r.srs_stage ?? 0) || 0)),
        next_review_at: String(r.next_review_at ?? new Date().toISOString()),
        last_reviewed_at: typeof r.last_reviewed_at === 'string' ? r.last_reviewed_at : null,
        correct_count: Math.max(0, Number(r.correct_count ?? 0) || 0),
        wrong_count: Math.max(0, Number(r.wrong_count ?? 0) || 0),
        created_at: String(r.created_at ?? new Date().toISOString()),
        updated_at: String(r.updated_at ?? new Date().toISOString()),
      })
    );

    writeLocalNotebook(userId, decks, items);
    return { decks, items, cloudSynced: true, missingTables: false };
  } catch {
    const fallback = localData ?? { decks: [], items: [] };
    return { ...fallback, cloudSynced: false, missingTables: false };
  }
}

export async function createPersonalDeckWithItems(
  userId: string | null | undefined,
  deckInput: {
    title: string;
    source_type: PersonalDeckSourceType;
    context_slug: string;
    description: string;
  },
  rawItems: {
    hanzi: string;
    pinyin: string;
    han_viet: string;
    meaning: string;
    hsk1_anchor: string;
    context_sentence: string;
    context_pinyin: string;
    context_meaning: string;
    memory_tip: string;
  }[]
): Promise<{
  deck: PersonalVocabDeck;
  items: PersonalVocabItem[];
  cloudSaved: boolean;
}> {
  const nowIso = new Date().toISOString();
  const deckId = createClientUuid();
  const effectiveUserId = userId || GUEST_USER_ID;

  const deck: PersonalVocabDeck = {
    id: deckId,
    user_id: effectiveUserId,
    title: deckInput.title.trim() || 'Bộ từ vựng cá nhân',
    source_type: deckInput.source_type,
    context_slug: deckInput.context_slug,
    description: deckInput.description.trim(),
    created_at: nowIso,
    updated_at: nowIso,
  };

  // Deduplicate hanzi inside one deck
  const seen = new Set<string>();
  const items: PersonalVocabItem[] = [];
  for (const row of rawItems) {
    const hanzi = row.hanzi.trim();
    if (!hanzi || seen.has(hanzi)) continue;
    seen.add(hanzi);
    items.push({
      id: createClientUuid(),
      deck_id: deckId,
      user_id: effectiveUserId,
      hanzi,
      pinyin: row.pinyin.trim(),
      han_viet: row.han_viet.trim(),
      meaning: row.meaning.trim(),
      hsk1_anchor: row.hsk1_anchor.trim(),
      context_sentence: row.context_sentence.trim(),
      context_pinyin: row.context_pinyin.trim(),
      context_meaning: row.context_meaning.trim(),
      memory_tip: row.memory_tip.trim(),
      personal_note: '',
      is_pinned: false,
      srs_stage: 0,
      next_review_at: nowIso,
      last_reviewed_at: null,
      correct_count: 0,
      wrong_count: 0,
      created_at: nowIso,
      updated_at: nowIso,
    });
  }

  let cloudSaved = false;
  if (userId) {
    const supabase = getBrowserSupabaseClient();
    if (supabase) {
      try {
        const { error: deckErr } = await supabase
          .from('user_personal_vocab_decks')
          .insert(deck);
        if (!deckErr) {
          if (items.length > 0) {
            const { error: itemsErr } = await supabase
              .from('user_personal_vocab_items')
              .insert(items);
            if (!itemsErr) {
              cloudSaved = true;
            }
          } else {
            cloudSaved = true;
          }
        }
      } catch {
        cloudSaved = false;
      }
    }
  }

  return { deck, items, cloudSaved };
}

export async function addPersonalItemToDeck(
  userId: string | null | undefined,
  deckId: string,
  input: {
    hanzi: string;
    pinyin: string;
    han_viet: string;
    meaning: string;
    hsk1_anchor: string;
    context_sentence: string;
    context_pinyin: string;
    context_meaning: string;
    memory_tip: string;
    personal_note?: string;
  }
): Promise<{ item: PersonalVocabItem; cloudSaved: boolean }> {
  const nowIso = new Date().toISOString();
  const item: PersonalVocabItem = {
    id: createClientUuid(),
    deck_id: deckId,
    user_id: userId || GUEST_USER_ID,
    hanzi: input.hanzi.trim(),
    pinyin: input.pinyin.trim(),
    han_viet: input.han_viet.trim(),
    meaning: input.meaning.trim(),
    hsk1_anchor: input.hsk1_anchor.trim(),
    context_sentence: input.context_sentence.trim(),
    context_pinyin: input.context_pinyin.trim(),
    context_meaning: input.context_meaning.trim(),
    memory_tip: input.memory_tip.trim(),
    personal_note: (input.personal_note ?? '').trim(),
    is_pinned: false,
    srs_stage: 0,
    next_review_at: nowIso,
    last_reviewed_at: null,
    correct_count: 0,
    wrong_count: 0,
    created_at: nowIso,
    updated_at: nowIso,
  };

  let cloudSaved = false;
  let savedItem = item;
  if (userId) {
    const supabase = getBrowserSupabaseClient();
    if (supabase) {
      try {
        // Omit id on upsert so an existing (deck_id, hanzi) row keeps its primary key in Postgres
        const { id: _ignoredId, ...upsertPayload } = item;
        const { data: dbRow, error } = await supabase
          .from('user_personal_vocab_items')
          .upsert(upsertPayload, { onConflict: 'deck_id,hanzi' })
          .select('*')
          .single();
        if (!error) {
          cloudSaved = true;
          if (dbRow && typeof dbRow === 'object') {
            const r = dbRow as Record<string, unknown>;
            savedItem = {
              ...item,
              id: String(r.id ?? item.id),
              created_at: String(r.created_at ?? item.created_at),
              updated_at: String(r.updated_at ?? item.updated_at),
            };
          }
          await supabase
            .from('user_personal_vocab_decks')
            .update({ updated_at: nowIso })
            .eq('id', deckId)
            .eq('user_id', userId);
        }
      } catch {
        cloudSaved = false;
      }
    }
  }

  return { item: savedItem, cloudSaved };
}

export async function updatePersonalVocabItemInDb(
  userId: string | null | undefined,
  item: PersonalVocabItem
): Promise<boolean> {
  if (!userId) return false;
  const supabase = getBrowserSupabaseClient();
  if (!supabase) return false;
  try {
    const { error } = await supabase
      .from('user_personal_vocab_items')
      .update({
        hanzi: item.hanzi,
        pinyin: item.pinyin,
        han_viet: item.han_viet,
        meaning: item.meaning,
        hsk1_anchor: item.hsk1_anchor,
        context_sentence: item.context_sentence,
        context_pinyin: item.context_pinyin,
        context_meaning: item.context_meaning,
        memory_tip: item.memory_tip,
        personal_note: item.personal_note,
        is_pinned: item.is_pinned,
        srs_stage: item.srs_stage,
        next_review_at: item.next_review_at,
        last_reviewed_at: item.last_reviewed_at,
        correct_count: item.correct_count,
        wrong_count: item.wrong_count,
        updated_at: item.updated_at,
      })
      .eq('id', item.id)
      .eq('user_id', userId);
    return !error;
  } catch {
    return false;
  }
}

export async function deletePersonalItemInDb(
  userId: string | null | undefined,
  itemId: string
): Promise<boolean> {
  if (!userId) return false;
  const supabase = getBrowserSupabaseClient();
  if (!supabase) return false;
  try {
    const { error } = await supabase
      .from('user_personal_vocab_items')
      .delete()
      .eq('id', itemId)
      .eq('user_id', userId);
    return !error;
  } catch {
    return false;
  }
}

export async function deletePersonalDeckInDb(
  userId: string | null | undefined,
  deckId: string
): Promise<boolean> {
  if (!userId) return false;
  const supabase = getBrowserSupabaseClient();
  if (!supabase) return false;
  try {
    const { error } = await supabase
      .from('user_personal_vocab_decks')
      .delete()
      .eq('id', deckId)
      .eq('user_id', userId);
    return !error;
  } catch {
    return false;
  }
}

// =====================================================================
// SRS & DECK-SCOPED REVIEW BUILDERS
// =====================================================================

const PERSONAL_STAGE_DAYS: Record<number, number> = {
  0: 0,
  1: 1,
  2: 3,
  3: 7,
  4: 14,
  5: 30,
};

export function applyPersonalSrsRating(
  item: PersonalVocabItem,
  rating: PersonalSrsRating,
  nowMs = Date.now()
): PersonalVocabItem {
  let nextStage = item.srs_stage;
  let nextReviewMs = nowMs;

  if (rating === 'forgot') {
    nextStage = 0;
    nextReviewMs = nowMs + 10 * 60 * 1000;
  } else if (rating === 'hard') {
    nextStage = 1;
    nextReviewMs = nowMs + 1 * 24 * 60 * 60 * 1000;
  } else if (rating === 'good') {
    // Never downgrade a mastered word when answering correctly in a drill
    nextStage = Math.max(item.srs_stage, 2);
    const days = PERSONAL_STAGE_DAYS[nextStage] ?? 3;
    nextReviewMs = nowMs + Math.max(1, days) * 24 * 60 * 60 * 1000;
  } else {
    // "Rất thuộc (7–30 ngày)": jump straight to stage 3 (7d), then 4 (14d), then 5 (30d)
    nextStage = item.srs_stage < 3 ? 3 : Math.min(item.srs_stage + 1, 5);
    const days = PERSONAL_STAGE_DAYS[nextStage] ?? 7;
    nextReviewMs = nowMs + Math.max(1, days) * 24 * 60 * 60 * 1000;
  }

  const nowIso = new Date(nowMs).toISOString();
  return {
    ...item,
    srs_stage: nextStage,
    next_review_at: new Date(nextReviewMs).toISOString(),
    last_reviewed_at: nowIso,
    correct_count: rating === 'forgot' ? item.correct_count : item.correct_count + 1,
    wrong_count: rating === 'forgot' ? item.wrong_count + 1 : item.wrong_count,
    updated_at: nowIso,
  };
}

export function isPersonalItemDue(item: PersonalVocabItem, nowMs = Date.now()): boolean {
  const ts = Date.parse(item.next_review_at);
  if (Number.isNaN(ts)) return true;
  return ts <= nowMs;
}

export type PersonalDrillKind = 'listen_meaning' | 'hanzi_pinyin_trap' | 'context_fill';

export interface PersonalReflexQuestion {
  id: string;
  itemId: string;
  kind: PersonalDrillKind;
  prompt: string;
  hanziTarget: string;
  audioText: string;
  sentenceWithBlank?: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

export function buildDeckReflexQuestions(
  deckItems: PersonalVocabItem[],
  maxQuestions = 10
): PersonalReflexQuestion[] {
  if (deckItems.length === 0) return [];
  const shuffled = shuffleList(deckItems).slice(0, maxQuestions);
  const questions: PersonalReflexQuestion[] = [];

  shuffled.forEach((item, idx) => {
    const cleanPinyin = item.pinyin.trim();
    const toneTraps = cleanPinyin
      ? generatePinyinToneDistractors(cleanPinyin).filter((t) => t && t !== cleanPinyin)
      : [];
    const modeCycle: PersonalDrillKind[] = ['listen_meaning'];
    if (cleanPinyin && toneTraps.length > 0) modeCycle.push('hanzi_pinyin_trap');
    if (item.context_sentence.includes(item.hanzi)) modeCycle.push('context_fill');
    const kind = modeCycle[idx % modeCycle.length];

    if (kind === 'listen_meaning') {
      const otherMeanings = Array.from(
        new Set(
          shuffleList(
            deckItems
              .filter((x) => x.id !== item.id && x.meaning.trim() && x.meaning !== item.meaning)
              .map((x) => x.meaning)
          )
        )
      ).slice(0, 3);
      const fallbackPool = [
        'chào buổi sáng',
        'uống trà nóng',
        'xác nhận đơn hàng',
        'cảm ơn rất nhiều',
      ];
      for (const fb of fallbackPool) {
        if (otherMeanings.length >= 3) break;
        if (fb !== item.meaning && !otherMeanings.includes(fb)) otherMeanings.push(fb);
      }
      const options = shuffleList([item.meaning, ...otherMeanings.slice(0, 3)]);
      questions.push({
        id: `prx-${item.id}-lm`,
        itemId: item.id,
        kind,
        prompt: 'Nghe giọng Bắc Kinh và chọn nghĩa đúng nhất:',
        hanziTarget: item.hanzi,
        audioText: item.hanzi,
        options,
        correctAnswer: item.meaning,
        explanation: `${item.hanzi} (${item.pinyin}${item.han_viet ? ` · ${item.han_viet}` : ''}): ${item.meaning}.`,
      });
    } else if (kind === 'hanzi_pinyin_trap') {
      const distractorSet = new Set<string>(toneTraps);
      const otherDeckPinyins = shuffleList(
        deckItems
          .filter((x) => x.id !== item.id && x.pinyin.trim() && x.pinyin !== cleanPinyin)
          .map((x) => x.pinyin.trim())
      );
      for (const py of otherDeckPinyins) {
        if (distractorSet.size >= 3) break;
        distractorSet.add(py);
      }
      const options = shuffleList([cleanPinyin, ...Array.from(distractorSet).slice(0, 3)]);
      questions.push({
        id: `prx-${item.id}-hp`,
        itemId: item.id,
        kind,
        prompt: 'Chọn Pinyin đúng thanh điệu của từ sau:',
        hanziTarget: item.hanzi,
        audioText: item.hanzi,
        options,
        correctAnswer: cleanPinyin,
        explanation: `Đọc chuẩn Bắc Kinh: ${cleanPinyin} (${item.meaning}). ${item.memory_tip}`,
      });
    } else {
      const blankSentence = item.context_sentence.replace(item.hanzi, '____');
      const otherHanzi = Array.from(
        new Set(
          shuffleList(
            deckItems
              .filter((x) => x.id !== item.id && x.hanzi.trim() && x.hanzi !== item.hanzi)
              .map((x) => x.hanzi)
          )
        )
      ).slice(0, 3);
      const fallbackHanzi = ['请问', '谢谢', '今天', '现在'];
      for (const fh of fallbackHanzi) {
        if (otherHanzi.length >= 3) break;
        if (fh !== item.hanzi && !otherHanzi.includes(fh)) otherHanzi.push(fh);
      }
      const options = shuffleList([item.hanzi, ...otherHanzi.slice(0, 3)]);
      questions.push({
        id: `prx-${item.id}-cf`,
        itemId: item.id,
        kind,
        prompt: `Chọn từ điền vào chỗ trống (${item.context_meaning}):`,
        hanziTarget: item.hanzi,
        audioText: item.context_sentence,
        sentenceWithBlank: blankSentence,
        options,
        correctAnswer: item.hanzi,
        explanation: `Câu hoàn chỉnh: ${item.context_sentence} (${item.context_pinyin}).`,
      });
    }
  });

  return questions;
}
