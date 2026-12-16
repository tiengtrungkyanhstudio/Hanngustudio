import { HSK1_EBOOK_ROUTE } from '@/lib/digitalProducts';

export type FoundationLevelId = 'zero' | 'basic_pinyin' | 'hsk1_prep';

export interface FoundationLevelOption {
  id: FoundationLevelId;
  title: string;
  badge: string;
  description: string;
  recommendedFocus: string;
  ebookHref: string;
  ebookButtonLabel: string;
  recommendedPracticeTopicId: 'vocab-pinyin' | 'listening' | 'grammar-builder' | 'mock-exams';
}

export const FOUNDATION_LEVEL_OPTIONS: readonly FoundationLevelOption[] = [
  {
    id: 'zero',
    title: 'Mới bắt đầu từ số 0',
    badge: 'Nền tảng sơ khai',
    description:
      'Ưu tiên làm quen Bảng Pinyin, quy tắc biến điệu, 36 Bộ thủ minh họa tượng hình (4 chương) và 100 từ vựng sinh tồn thiết yếu.',
    recommendedFocus:
      'Lộ trình gợi ý: Chương 1 (4 thanh điệu & biến điệu) → 36 Bộ thủ Minh họa → 100 từ sinh tồn đầu tiên.',
    ebookHref: `${HSK1_EBOOK_ROUTE}?chuong=radicals`,
    ebookButtonLabel: 'Học ngay 36 Bộ thủ & Bảng Pinyin',
    recommendedPracticeTopicId: 'vocab-pinyin',
  },
  {
    id: 'basic_pinyin',
    title: 'Đã biết Pinyin cơ bản',
    badge: 'Tăng tốc câu trúc',
    description:
      'Ưu tiên làm chủ 25 cấu trúc ngữ pháp 4 lớp (tránh bẫy dịch ngược tiếng Việt) và 300 từ vựng HSK 1 (3.0) theo 8 chủ đề.',
    recommendedFocus:
      'Lộ trình gợi ý: Chương 3 (25 Ngữ pháp 4 Lớp) → Chương 2 (300 từ vựng kèm chế độ Ẩn Pinyin) → Ghép câu.',
    ebookHref: `${HSK1_EBOOK_ROUTE}?chuong=ch3`,
    ebookButtonLabel: 'Mở 25 Ngữ pháp 4 Lớp & 300 từ',
    recommendedPracticeTopicId: 'grammar-builder',
  },
  {
    id: 'hsk1_prep',
    title: 'Ôn thi & Củng cố HSK 1 (3.0)',
    badge: 'Luyện đề nước rút',
    description:
      'Ưu tiên luyện 4 chuyên đề đề thi thử tính giờ, rà soát Sổ tay lỗi sai và thực hành phản xạ nghe nói Bắc Kinh.',
    recommendedFocus:
      'Lộ trình gợi ý: Chuyên đề 4 (Đề thi thử tính giờ) → Sổ tay lỗi sai → Nhận xét Gia sư AI.',
    ebookHref: `${HSK1_EBOOK_ROUTE}?chuong=ch2`,
    ebookButtonLabel: 'Tổng ôn nhanh 300 từ (Ẩn Pinyin)',
    recommendedPracticeTopicId: 'mock-exams',
  },
] as const;

export const FOUNDATION_LEVEL_MAP: Record<FoundationLevelId, FoundationLevelOption> = {
  zero: FOUNDATION_LEVEL_OPTIONS[0],
  basic_pinyin: FOUNDATION_LEVEL_OPTIONS[1],
  hsk1_prep: FOUNDATION_LEVEL_OPTIONS[2],
};

export function normalizeFoundationLevel(raw: unknown): FoundationLevelId {
  if (raw === 'basic_pinyin' || raw === 'hsk1_prep' || raw === 'zero') {
    return raw;
  }
  return 'zero';
}

export type PresetVipContextKey =
  | 'daily'
  | 'office'
  | 'factory'
  | 'maintenance'
  | 'chef'
  | 'service'
  | 'labor_export'
  | 'negotiation';

export type VipContextIconName =
  | 'MessageCircle'
  | 'Briefcase'
  | 'Factory'
  | 'Wrench'
  | 'ChefHat'
  | 'UtensilsCrossed'
  | 'Plane'
  | 'Handshake';

export interface VipContextSamplePhrase {
  hanzi: string;
  pinyin: string;
  meaning: string;
  situation: string;
}

export interface VipContextCatalogItem {
  key: PresetVipContextKey;
  title: string;
  shortTitle: string;
  iconName: VipContextIconName;
  description: string;
  roleplayPersona: string;
  previewPhrases: readonly [VipContextSamplePhrase, VipContextSamplePhrase];
}

export const VIP_CONTEXT_CATALOG: readonly VipContextCatalogItem[] = [
  {
    key: 'daily',
    title: 'Giao tiếp hằng ngày & Đời sống',
    shortTitle: 'Đời sống hằng ngày',
    iconName: 'MessageCircle',
    description:
      'Chào hỏi tự nhiên, hỏi đường, mua sắm, đặt đồ ăn, thuê nhà và xử lý tình huống sinh hoạt hằng ngày.',
    roleplayPersona: 'Người bạn Trung Quốc thân thiện ở Bắc Kinh',
    previewPhrases: [
      {
        hanzi: '不好意思，请问地铁站怎么走？',
        pinyin: 'Bù hǎoyìsi, qǐngwèn dìtiězhàn zěnme zǒu?',
        meaning: 'Xin lỗi, cho hỏi ga tàu điện ngầm đi đường nào ạ?',
        situation: 'Hỏi đường lịch sự',
      },
      {
        hanzi: '这个可以便宜一点儿吗？',
        pinyin: 'Zhège kěyǐ piányi yìdiǎnr ma?',
        meaning: 'Cái này có thể bớt một chút không ạ?',
        situation: 'Mua sắm ngoài chợ / cửa hàng',
      },
    ],
  },
  {
    key: 'office',
    title: 'Văn phòng & Công sở',
    shortTitle: 'Văn phòng & Công sở',
    iconName: 'Briefcase',
    description:
      'Báo cáo tiến độ với sếp Trung, gửi file tài liệu, hẹn lịch họp, xin nghỉ phép và giao tiếp đồng nghiệp.',
    roleplayPersona: 'Trưởng phòng người Trung Quốc tại văn phòng',
    previewPhrases: [
      {
        hanzi: '经理，今天的报表我已经发到您邮箱了。',
        pinyin: 'Jīnglǐ, jīntiān de bàobiǎo wǒ yǐjīng fā dào nín yóuxiāng le.',
        meaning: 'Giám đốc, báo cáo hôm nay tôi đã gửi vào email của ngài rồi ạ.',
        situation: 'Báo cáo công việc với quản lý',
      },
      {
        hanzi: '下午两点我们开个短会，好吗？',
        pinyin: 'Xiàwǔ liǎng diǎn wǒmen kāi gè duǎnhuì, hǎo ma?',
        meaning: '2 giờ chiều nay chúng ta họp nhanh một chút nhé?',
        situation: 'Trao đổi lịch họp nội bộ',
      },
    ],
  },
  {
    key: 'factory',
    title: 'Công xưởng & Sản xuất',
    shortTitle: 'Công xưởng & Sản xuất',
    iconName: 'Factory',
    description:
      'Giao nhận chuyền, kiểm tra chất lượng QC, báo lỗi sản phẩm, quy định an toàn và tăng ca tại xưởng.',
    roleplayPersona: 'Tổ trưởng chuyền sản xuất trong nhà máy',
    previewPhrases: [
      {
        hanzi: '这批货的数量和质量我都检查好了。',
        pinyin: 'Zhè pī huò de shùliàng hé zhìliàng wǒ dōu jiǎnchá hǎo le.',
        meaning: 'Số lượng và chất lượng lô hàng này tôi đều đã kiểm tra xong.',
        situation: 'Báo cáo kiểm hàng QC',
      },
      {
        hanzi: '请注意安全，进车间一定要戴安全帽。',
        pinyin: 'Qǐng zhùyì ānquán, jìn chējiān yídìng yào dài ānquánmào.',
        meaning: 'Xin chú ý an toàn, vào phân xưởng nhất định phải đội mũ bảo hộ.',
        situation: 'Nhắc nhở an toàn lao động',
      },
    ],
  },
  {
    key: 'maintenance',
    title: 'Bảo trì & Kỹ thuật máy móc',
    shortTitle: 'Bảo trì & Máy móc',
    iconName: 'Wrench',
    description:
      'Báo máy hỏng, kiểm tra nguồn điện, thay linh kiện, chạy thử thiết bị và bàn giao ca kỹ thuật.',
    roleplayPersona: 'Kỹ sư trưởng phụ trách bảo trì dây chuyền',
    previewPhrases: [
      {
        hanzi: '这台机器突然停了，麻烦您过来看看。',
        pinyin: 'Zhè tái jīqì tūrán tíng le, máfan nín guòlái kànkan.',
        meaning: 'Cái máy này đột nhiên dừng rồi, phiền anh qua xem giúp.',
        situation: 'Báo sự cố thiết bị gấp',
      },
      {
        hanzi: '零件已经换好了，现在可以开机测试。',
        pinyin: 'Língjiàn yǐjīng huànhǎo le, xiànzài kěyǐ kāijī cèshì.',
        meaning: 'Linh kiện đã thay xong rồi, giờ có thể bật máy chạy thử.',
        situation: 'Nghiệm thu sau sửa chữa',
      },
    ],
  },
  {
    key: 'chef',
    title: 'Đầu bếp & Nhà bếp',
    shortTitle: 'Đầu bếp & Nhà bếp',
    iconName: 'ChefHat',
    description:
      'Đọc order món, điều chỉnh gia vị (ít cay, không hành), kiểm kho nguyên liệu và ra món đúng giờ.',
    roleplayPersona: 'Bếp trưởng nhà hàng Hoa đang điều phối ra món',
    previewPhrases: [
      {
        hanzi: '三号桌的菜少放辣椒，不要放香菜。',
        pinyin: 'Sān hào zhuō de cài shǎo fàng làjiāo, búyào fàng xiāngcài.',
        meaning: 'Món của bàn số 3 cho ít ớt thôi, đừng bỏ rau mùi.',
        situation: 'Dặn dò khẩu vị khách hàng',
      },
      {
        hanzi: '菜马上做好了，请服务员准备端走。',
        pinyin: 'Cài mǎshàng zuòhǎo le, qǐng fúwùyuán zhǔnbèi duānzǒu.',
        meaning: 'Món ăn sắp làm xong rồi, mời phục vụ chuẩn bị bưng ra.',
        situation: 'Phối hợp ra món tại quầy bếp',
      },
    ],
  },
  {
    key: 'service',
    title: 'Phục vụ & Nhà hàng / Khách sạn',
    shortTitle: 'Phục vụ & Nhà hàng',
    iconName: 'UtensilsCrossed',
    description:
      'Đón khách, nhận phòng khách sạn, tư vấn thực đơn, xử lý khiếu nại và thanh toán hóa đơn.',
    roleplayPersona: 'Khách hàng người Trung Quốc tới dùng bữa / nhận phòng',
    previewPhrases: [
      {
        hanzi: '您好，欢迎光临！请问一共几位？',
        pinyin: 'Nínhǎo, huānyíng guānglín! Qǐngwèn yígòng jǐ wèi?',
        meaning: 'Xin chào quý khách! Xin hỏi đoàn mình đi mấy người ạ?',
        situation: 'Đón tiếp khách tại cửa',
      },
      {
        hanzi: '请您稍等一下，我马上为您处理。',
        pinyin: 'Qǐng nín shāoděng yíxià, wǒ mǎshàng wèi nín chǔlǐ.',
        meaning: 'Xin quý khách vui lòng đợi một chút, tôi xử lý cho ngài ngay ạ.',
        situation: 'Hỗ trợ yêu cầu của khách',
      },
    ],
  },
  {
    key: 'labor_export',
    title: 'Xuất khẩu lao động (Đài Loan / Trung Quốc)',
    shortTitle: 'Xuất khẩu lao động',
    iconName: 'Plane',
    description:
      'Giao tiếp ký túc xá, chấm công, hỏi lương thưởng, xin phép đi khám bệnh và trao đổi với chủ quản.',
    roleplayPersona: 'Quản lý ký túc xá và nhân sự xưởng tại Đài Loan/Trung Quốc',
    previewPhrases: [
      {
        hanzi: '主管，我今天身体不舒服，想请一天假。',
        pinyin: 'Zhǔguǎn, wǒ jīntiān shēntǐ bù shūfu, xiǎng qǐng yì tiān jià.',
        meaning: 'Chủ quản, hôm nay người tôi không khỏe, muốn xin nghỉ phép 1 ngày ạ.',
        situation: 'Xin phép nghỉ ốm với chủ quản',
      },
      {
        hanzi: '请问这个月的加班费怎么算？',
        pinyin: 'Qǐngwèn zhège yuè de jiābānfèi zěnme suàn?',
        meaning: 'Xin hỏi tiền tăng ca tháng này tính như thế nào ạ?',
        situation: 'Hỏi rõ chế độ lương thưởng',
      },
    ],
  },
  {
    key: 'negotiation',
    title: 'Thương lượng & Nhập hàng / Kinh doanh',
    shortTitle: 'Thương lượng & Nhập hàng',
    iconName: 'Handshake',
    description:
      'Hỏi giá sỉ, chốt số lượng tối thiểu MOQ, kiểm tra ngày giao hàng, vận chuyển và thanh toán.',
    roleplayPersona: 'Chủ xưởng / Nhà cung cấp sỉ tại Quảng Châu',
    previewPhrases: [
      {
        hanzi: '如果我订五百件，最低能给什么价格？',
        pinyin: 'Rúguǒ wǒ dìng wǔbǎi jiàn, zuìdī néng gěi shénme jiàgé?',
        meaning: 'Nếu tôi đặt 500 chiếc, giá thấp nhất bên anh có thể để là bao nhiêu?',
        situation: 'Đàm phán giá sỉ theo số lượng',
      },
      {
        hanzi: '最快什么时候可以发货？运费怎么算？',
        pinyin: 'Zuìkuài shénme shíhou kěyǐ fāhuò? Yùnfèi zěnme suàn?',
        meaning: 'Nhanh nhất khi nào có thể xuất hàng? Phí vận chuyển tính thế nào?',
        situation: 'Chốt tiến độ giao hàng & vận chuyển',
      },
    ],
  },
] as const;

export const VIP_CONTEXT_MAP: Record<PresetVipContextKey, VipContextCatalogItem> = {
  daily: VIP_CONTEXT_CATALOG[0],
  office: VIP_CONTEXT_CATALOG[1],
  factory: VIP_CONTEXT_CATALOG[2],
  maintenance: VIP_CONTEXT_CATALOG[3],
  chef: VIP_CONTEXT_CATALOG[4],
  service: VIP_CONTEXT_CATALOG[5],
  labor_export: VIP_CONTEXT_CATALOG[6],
  negotiation: VIP_CONTEXT_CATALOG[7],
};

export function isPresetVipContextKey(raw: unknown): raw is PresetVipContextKey {
  return typeof raw === 'string' && raw in VIP_CONTEXT_MAP;
}

export function normalizeSelectedContexts(raw: unknown): PresetVipContextKey[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<PresetVipContextKey>();
  const out: PresetVipContextKey[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (isPresetVipContextKey(trimmed) && !seen.has(trimmed)) {
      seen.add(trimmed);
      out.push(trimmed);
    }
  }
  return out;
}

export function buildCustomContextKey(customGoal: string): string {
  const slug = customGoal
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return slug ? `custom:${slug}` : '';
}

export interface VipScenarioVocabItem {
  id: string;
  hanzi: string;
  pinyin: string;
  meaning: string;
  usageNote: string;
  categoryTag: string;
}

export interface VipScenarioExercise {
  id: string;
  kind: 'multiple_choice' | 'sentence_order';
  prompt: string;
  audioText: string;
  audioPinyin: string;
  options: string[];
  wordTiles: string[];
  correctAnswer: string;
  correctPinyin: string;
  explanation: string;
}

export interface VipRoleplayScript {
  setting: string;
  aiRoleTitle: string;
  userRoleTitle: string;
  starterHanzi: string;
  starterPinyin: string;
  starterMeaning: string;
  suggestedReplyHanzi: string;
  suggestedReplyPinyin: string;
  suggestedReplyMeaning: string;
  turnsGoal: number;
  missionTip: string;
}

export interface VipContextScenarioRecord {
  context_key: string;
  title: string;
  is_custom: boolean;
  vocab_items: VipScenarioVocabItem[];
  exercises: VipScenarioExercise[];
  roleplay_script: VipRoleplayScript;
  updated_at?: string | null;
}

export interface ContextProgressEntry {
  completed: number;
  total: number;
  bestScore: number;
  roleplayTurns: number;
  updatedAt: string | null;
}

export type ContextProgressMap = Record<string, ContextProgressEntry>;

export function normalizeContextProgress(raw: unknown): ContextProgressMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const obj = raw as Record<string, unknown>;
  const out: ContextProgressMap = {};
  for (const [key, val] of Object.entries(obj)) {
    if (!key.trim() || !val || typeof val !== 'object') continue;
    const rec = val as Record<string, unknown>;
    const total = Math.max(0, Math.min(200, Math.floor(Number(rec.total) || 0)));
    const completed = Math.max(0, Math.min(total || 200, Math.floor(Number(rec.completed) || 0)));
    const bestScore = Math.max(0, Math.min(100, Math.round(Number(rec.bestScore) || 0)));
    const roleplayTurns = Math.max(0, Math.min(500, Math.floor(Number(rec.roleplayTurns) || 0)));
    const updatedAt = typeof rec.updatedAt === 'string' ? rec.updatedAt : null;
    out[key.trim()] = {
      completed,
      total,
      bestScore,
      roleplayTurns,
      updatedAt,
    };
  }
  return out;
}
