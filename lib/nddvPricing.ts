import { HSK1_30_PRODUCT_SLUG } from '@/lib/digitalProducts';

export const HSK2_30_PRODUCT_SLUG = 'tron-bo-hsk2-chuan-30';
export const HSK3_30_PRODUCT_SLUG = 'tron-bo-hsk3-chuan-30';
export const COMBO_HSK123_PRODUCT_SLUG = 'combo-hsk123-nddv-tron-doi';

export const NDDV_DAILY_AI_LIMIT = 20;

export type HskBundleLevel = 1 | 2 | 3 | 'combo';

export interface LifetimePlanSpec {
  id: 'hsk1' | 'hsk2' | 'hsk3' | 'combo';
  slug: string;
  levelLabel: string;
  title: string;
  shortDesc: string;
  priceVnd: number;
  originalPriceVnd: number;
  priceLabel: string;
  recommended?: boolean;
  highlights: string[];
}

export const LIFETIME_PRICING_HEADLINE =
  'Trả 1 lần — Dùng trọn đời (chỉ lấy công & chi phí vận hành, không thu phí tháng)';

export const LIFETIME_PLANS: readonly LifetimePlanSpec[] = [
  {
    id: 'hsk1',
    slug: HSK1_30_PRODUCT_SLUG,
    levelLabel: 'HSK 1 (3.0)',
    title: 'Gói Lẻ HSK 1 (3.0)',
    shortDesc: 'Vững nền tảng 300 từ, 25 ngữ pháp & luyện tập NDĐV cấp 1.',
    priceVnd: 149000,
    originalPriceVnd: 299000,
    priceLabel: '149.000đ',
    highlights: [
      'Cẩm nang tương tác 300 từ & 25 ngữ pháp HSK 1 (3.0)',
      'Mở toàn bộ bài tập NDĐV cấp 1 & Sổ biến tấu cá nhân',
      'Kèm video hướng dẫn & 20 lượt chấm AI chuyên sâu/ngày',
    ],
  },
  {
    id: 'hsk2',
    slug: HSK2_30_PRODUCT_SLUG,
    levelLabel: 'HSK 2 (3.0)',
    title: 'Gói Lẻ HSK 2 (3.0)',
    shortDesc: 'Nâng phản xạ giao tiếp đời sống, mua sắm, đi lại & văn phòng.',
    priceVnd: 199000,
    originalPriceVnd: 349000,
    priceLabel: '199.000đ',
    highlights: [
      'Mở trọn kho bài tập NDĐV HSK 2 (3.0) theo ngữ cảnh thật',
      'Luyện cặp từ đảo chữ dễ nhầm & dịch 2 đầu Trung ↔ Việt',
      'Kèm video hướng dẫn & 20 lượt chấm AI chuyên sâu/ngày',
    ],
  },
  {
    id: 'hsk3',
    slug: HSK3_30_PRODUCT_SLUG,
    levelLabel: 'HSK 3 (3.0)',
    title: 'Gói Lẻ HSK 3 (3.0)',
    shortDesc: 'Thành thạo công xưởng, bảo trì, thương lượng & giao tiếp công sở.',
    priceVnd: 249000,
    originalPriceVnd: 449000,
    priceLabel: '249.000đ',
    highlights: [
      'Mở trọn kho bài tập NDĐV HSK 3 (3.0) thực chiến đi làm',
      'Chấm gõ Pinyin, gõ chữ Hán & dịch câu có AI góp ý sắc thái',
      'Kèm video hướng dẫn & 20 lượt chấm AI chuyên sâu/ngày',
    ],
  },
  {
    id: 'combo',
    slug: COMBO_HSK123_PRODUCT_SLUG,
    levelLabel: 'Combo 1 + 2 + 3',
    title: 'Combo Trọn Đời HSK 1 + 2 + 3 (3.0)',
    shortDesc: 'Tiết kiệm nhất — trả 1 lần, mở khóa toàn bộ 3 cấp độ & mọi công cụ.',
    priceVnd: 329000,
    originalPriceVnd: 597000,
    priceLabel: '329.000đ',
    recommended: true,
    highlights: [
      'Mở khóa trọn đời cả 3 cấp HSK 1 (3.0), HSK 2 (3.0) & HSK 3 (3.0)',
      'Trọn bộ Cẩm nang, Phòng thi thử, Sổ cá nhân & Hệ thống NDĐV',
      'Kèm toàn bộ video hướng dẫn & 20 lượt chấm AI chuyên sâu/ngày ổn định lâu dài',
    ],
  },
];

export const ALL_VIP_PRODUCT_SLUGS = [
  HSK1_30_PRODUCT_SLUG,
  HSK2_30_PRODUCT_SLUG,
  HSK3_30_PRODUCT_SLUG,
  COMBO_HSK123_PRODUCT_SLUG,
  'hsk1-bundle',
  'vip-hsk1',
] as const;

export function getUnlockedLevelsFromSlugs(
  slugs: readonly string[],
  isAdmin: boolean
): Record<1 | 2 | 3, boolean> {
  if (isAdmin) return { 1: true, 2: true, 3: true };
  const set = new Set(slugs.map((s) => s.trim().toLowerCase()));
  const hasCombo = set.has(COMBO_HSK123_PRODUCT_SLUG);
  return {
    1: hasCombo || set.has(HSK1_30_PRODUCT_SLUG) || set.has('hsk1-bundle') || set.has('vip-hsk1'),
    2: hasCombo || set.has(HSK2_30_PRODUCT_SLUG),
    3: hasCombo || set.has(HSK3_30_PRODUCT_SLUG),
  };
}
