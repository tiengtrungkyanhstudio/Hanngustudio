export const HSK1_30_PRODUCT_SLUG = 'tron-bo-hsk1-chuan-30';
export const HSK1_EBOOK_ROUTE = '/tai-lieu/cam-nang-hsk1';
export const PREMIUM_MATERIALS_BUCKET = 'premium-materials';

export const HSK1_EBOOK_FIRST_FEATURE =
  'Đọc trọn bộ Cẩm nang Tương tác 300 từ vựng & 25 cấu trúc ngữ pháp HSK 1 (3.0) ngay trên web, tích hợp giọng đọc Bắc Kinh chuẩn cho từng từ và câu ví dụ';

export interface DigitalProductRecord {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  price_vnd: number;
  original_price_vnd: number;
  features: string[];
  pdf_storage_path: string;
  practice_route: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type OrderStatus = 'pending' | 'paid' | 'cancelled' | 'expired';

export interface DigitalOrderRecord {
  id: string;
  order_code: number;
  user_id: string;
  user_email: string;
  buyer_contact: string;
  package_tier: string;
  max_uses: number;
  issued_code: string;
  product_id: string;
  product_slug: string;
  product_title: string;
  amount_vnd: number;
  status: OrderStatus;
  payment_provider: string;
  payment_reference: string | null;
  qr_code: string | null;
  checkout_url: string | null;
  paid_at: string | null;
  created_at: string;
}

export const DEFAULT_HSK1_PRODUCT: DigitalProductRecord = {
  id: 'default-hsk1-30-bundle',
  slug: HSK1_30_PRODUCT_SLUG,
  title: 'Trọn Bộ HSK 1 (Chuẩn HSK 3.0): Cẩm Nang Tương Tác & Phòng Luyện Tập Thực Chiến',
  subtitle:
    'Sách điện tử tương tác 3 chương (300 từ vựng · 25 ngữ pháp) & Phòng Luyện Tập 4 chuyên đề',
  description:
    'Bộ học liệu số độc quyền được biên soạn theo chuẩn khung năng lực HSK 3.0 mới nhất: kết hợp Sách Điện Tử Tương Tác ngay trên web (nghe phát âm Bắc Kinh 1.0x / 0.75x, tìm kiếm nhanh, chế độ che Pinyin/Nghĩa ôn tập & in đóng dấu cá nhân) cùng Phòng Luyện Tập Thực Chiến 4 chuyên đề.',
  price_vnd: 149000,
  original_price_vnd: 299000,
  features: [
    HSK1_EBOOK_FIRST_FEATURE,
    'Mở khóa vĩnh viễn Phòng Luyện Tập Thực Chiến 4 chuyên đề chuyên sâu ngay trên web (máy tính, iPad, điện thoại)',
    'Luyện Nghe hiểu tích hợp giọng đọc chuẩn Bắc Kinh Nam/Nữ ở hai tốc độ 0.75x và 1.0x cho từng câu hỏi',
    'Ghép từ thành câu tương tác, bộ đề thi thử tính giờ, chấm điểm tự động và đồng bộ lịch sử học tập cá nhân',
  ],
  pdf_storage_path: 'hsk1-cam-nang-30.pdf',
  practice_route: '/tai-lieu/luyen-tap-hsk1',
  is_active: true,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
};

export function formatVndCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `${safe.toLocaleString('vi-VN')}đ`;
}

export function calculateDiscountPercent(price: number, originalPrice: number): number {
  if (!Number.isFinite(price) || !Number.isFinite(originalPrice) || originalPrice <= price || originalPrice <= 0) {
    return 0;
  }
  return Math.round(((originalPrice - price) / originalPrice) * 100);
}

export function sanitizeStoragePath(raw: unknown): string {
  if (typeof raw !== 'string') return DEFAULT_HSK1_PRODUCT.pdf_storage_path;
  const cleaned = raw
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .split('/')
    .filter((segment) => segment && segment !== '.' && segment !== '..')
    .join('/');
  return cleaned || DEFAULT_HSK1_PRODUCT.pdf_storage_path;
}

export function normalizeDigitalProductRecord(
  raw: Record<string, unknown>
): DigitalProductRecord | null {
  const slug = typeof raw.slug === 'string' && raw.slug.trim() ? raw.slug.trim() : '';
  const rawTitle = typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : '';
  if (!slug || !rawTitle) return null;

  const title =
    slug === HSK1_30_PRODUCT_SLUG && rawTitle.includes('Cẩm Nang PDF')
      ? rawTitle.replace('Cẩm Nang PDF', 'Cẩm Nang Tương Tác')
      : rawTitle;

  const rawPrice = Number(raw.price_vnd);
  const rawOriginal = Number(raw.original_price_vnd);
  const price_vnd =
    Number.isFinite(rawPrice) && rawPrice >= 1000 ? Math.round(rawPrice) : DEFAULT_HSK1_PRODUCT.price_vnd;
  const original_price_vnd =
    Number.isFinite(rawOriginal) && rawOriginal >= price_vnd
      ? Math.round(rawOriginal)
      : Math.max(price_vnd, DEFAULT_HSK1_PRODUCT.original_price_vnd);

  let features: string[] = [];
  if (Array.isArray(raw.features)) {
    features = raw.features
      .map((item) => (typeof item === 'string' ? item.trim() : ''))
      .filter(Boolean);
  } else if (typeof raw.features === 'string' && raw.features.trim()) {
    try {
      const parsed = JSON.parse(raw.features) as unknown;
      if (Array.isArray(parsed)) {
        features = parsed
          .map((item) => (typeof item === 'string' ? item.trim() : ''))
          .filter(Boolean);
      }
    } catch {
      features = raw.features
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
    }
  }
  if (features.length === 0) {
    features = [...DEFAULT_HSK1_PRODUCT.features];
  } else if (slug === HSK1_30_PRODUCT_SLUG) {
    // Always keep the first benefit aligned with the Interactive Web E-book model
    features = [HSK1_EBOOK_FIRST_FEATURE, ...features.slice(1)];
  }

  return {
    id:
      typeof raw.id === 'string' && raw.id.trim()
        ? raw.id.trim()
        : String(raw.id ?? DEFAULT_HSK1_PRODUCT.id),
    slug,
    title,
    subtitle:
      typeof raw.subtitle === 'string' && raw.subtitle.trim()
        ? raw.subtitle.trim()
        : DEFAULT_HSK1_PRODUCT.subtitle,
    description:
      typeof raw.description === 'string' &&
      raw.description.trim() &&
      !(slug === HSK1_30_PRODUCT_SLUG && raw.description.includes('Cẩm nang PDF'))
        ? raw.description.trim()
        : DEFAULT_HSK1_PRODUCT.description,
    price_vnd,
    original_price_vnd,
    features,
    pdf_storage_path: sanitizeStoragePath(raw.pdf_storage_path),
    practice_route:
      typeof raw.practice_route === 'string' && raw.practice_route.startsWith('/')
        ? raw.practice_route.trim()
        : DEFAULT_HSK1_PRODUCT.practice_route,
    is_active: typeof raw.is_active === 'boolean' ? raw.is_active : true,
    created_at:
      typeof raw.created_at === 'string' && raw.created_at.trim()
        ? raw.created_at
        : new Date().toISOString(),
    updated_at:
      typeof raw.updated_at === 'string' && raw.updated_at.trim()
        ? raw.updated_at
        : new Date().toISOString(),
  };
}

export function normalizeOrderStatus(raw: unknown): OrderStatus {
  const s = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (s === 'paid') return 'paid';
  if (s === 'cancelled') return 'cancelled';
  if (s === 'expired') return 'expired';
  return 'pending';
}

export function normalizeDigitalOrderRecord(
  raw: Record<string, unknown>
): DigitalOrderRecord | null {
  const id =
    typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim()
      : raw.id !== null && raw.id !== undefined
      ? String(raw.id).trim()
      : '';
  const orderCodeNum = Number(raw.order_code);
  if (!id || !Number.isFinite(orderCodeNum) || orderCodeNum <= 0) return null;

  const amountNum = Number(raw.amount_vnd);
  const maxUsesNum = Number(raw.max_uses);
  return {
    id,
    order_code: Math.round(orderCodeNum),
    user_id: typeof raw.user_id === 'string' ? raw.user_id.trim() : '',
    user_email: typeof raw.user_email === 'string' ? raw.user_email.trim() : '',
    buyer_contact: typeof raw.buyer_contact === 'string' ? raw.buyer_contact.trim() : '',
    package_tier:
      typeof raw.package_tier === 'string' && raw.package_tier.trim()
        ? raw.package_tier.trim().toLowerCase()
        : 'solo',
    max_uses: Number.isFinite(maxUsesNum) && maxUsesNum >= 1 ? Math.round(maxUsesNum) : 1,
    issued_code: typeof raw.issued_code === 'string' ? raw.issued_code.trim().toUpperCase() : '',
    product_id: typeof raw.product_id === 'string' ? raw.product_id.trim() : '',
    product_slug:
      typeof raw.product_slug === 'string' && raw.product_slug.trim()
        ? raw.product_slug.trim()
        : HSK1_30_PRODUCT_SLUG,
    product_title:
      typeof raw.product_title === 'string' && raw.product_title.trim()
        ? raw.product_title.trim()
        : DEFAULT_HSK1_PRODUCT.title,
    amount_vnd: Number.isFinite(amountNum) && amountNum >= 0 ? Math.round(amountNum) : 0,
    status: normalizeOrderStatus(raw.status),
    payment_provider:
      typeof raw.payment_provider === 'string' && raw.payment_provider.trim()
        ? raw.payment_provider.trim()
        : 'payos',
    payment_reference:
      typeof raw.payment_reference === 'string' && raw.payment_reference.trim()
        ? raw.payment_reference.trim()
        : null,
    qr_code:
      typeof raw.qr_code === 'string' && raw.qr_code.trim() ? raw.qr_code.trim() : null,
    checkout_url:
      typeof raw.checkout_url === 'string' && raw.checkout_url.trim()
        ? raw.checkout_url.trim()
        : null,
    paid_at:
      typeof raw.paid_at === 'string' && raw.paid_at.trim() ? raw.paid_at.trim() : null,
    created_at:
      typeof raw.created_at === 'string' && raw.created_at.trim()
        ? raw.created_at.trim()
        : new Date().toISOString(),
  };
}
