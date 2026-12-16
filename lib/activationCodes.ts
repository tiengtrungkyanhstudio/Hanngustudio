import { HSK1_30_PRODUCT_SLUG } from '@/lib/digitalProducts';

export interface ActivationCodeRecord {
  id: string;
  code: string;
  product_slug: string;
  max_uses: number;
  used_count: number;
  note: string;
  is_active: boolean;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CodeRedemptionRecord {
  id: string;
  code_id: string;
  code_text: string;
  user_id: string;
  user_email: string;
  product_slug: string;
  redeemed_at: string;
}

export interface GroupPricingTier {
  id: 'solo' | 'duo' | 'trio';
  name: string;
  priceVnd: number;
  maxUses: number;
  priceLabel: string;
  savingsNote: string | null;
}

export const GROUP_PRICING_TIERS: readonly GroupPricingTier[] = [
  {
    id: 'solo',
    name: 'Gói Cá Nhân (1 người)',
    priceVnd: 149000,
    maxUses: 1,
    priceLabel: '149.000đ',
    savingsNote: null,
  },
  {
    id: 'duo',
    name: 'Gói Học Đôi (2 người)',
    priceVnd: 239000,
    maxUses: 2,
    priceLabel: '239.000đ',
    savingsNote: 'Tiết kiệm 59.000đ — cấp mã kích hoạt riêng cho 2 tài khoản',
  },
  {
    id: 'trio',
    name: 'Gói Nhóm Bạn Thân (3 người)',
    priceVnd: 329000,
    maxUses: 3,
    priceLabel: '329.000đ',
    savingsNote: 'Tiết kiệm 118.000đ — cấp mã kích hoạt riêng cho 3 tài khoản',
  },
];

export function sanitizeActivationCodeText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '-')
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 40);
}

export function generateRandomActivationCode(maxUses = 1): string {
  const prefix =
    maxUses === 2 ? 'HNS-DOI' : maxUses === 3 ? 'HNS-NHOM3' : maxUses > 3 ? 'HNS-NHOM' : 'HNS-1N';
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i += 1) {
    suffix += alphabet.charAt(Math.floor(Math.random() * alphabet.length));
  }
  return `${prefix}-${suffix}`;
}

export function normalizeActivationCodeRecord(
  raw: Record<string, unknown>
): ActivationCodeRecord | null {
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : String(raw.id ?? '');
  const code = sanitizeActivationCodeText(raw.code);
  if (!id || !code) return null;

  const maxUsesRaw = Number(raw.max_uses);
  const usedCountRaw = Number(raw.used_count);

  return {
    id,
    code,
    product_slug:
      typeof raw.product_slug === 'string' && raw.product_slug.trim()
        ? raw.product_slug.trim()
        : HSK1_30_PRODUCT_SLUG,
    max_uses: Number.isFinite(maxUsesRaw) && maxUsesRaw >= 1 ? Math.round(maxUsesRaw) : 1,
    used_count: Number.isFinite(usedCountRaw) && usedCountRaw >= 0 ? Math.round(usedCountRaw) : 0,
    note: typeof raw.note === 'string' ? raw.note.trim() : '',
    is_active: typeof raw.is_active === 'boolean' ? raw.is_active : true,
    expires_at:
      typeof raw.expires_at === 'string' && raw.expires_at.trim() ? raw.expires_at.trim() : null,
    created_at:
      typeof raw.created_at === 'string' && raw.created_at.trim()
        ? raw.created_at.trim()
        : new Date().toISOString(),
    updated_at:
      typeof raw.updated_at === 'string' && raw.updated_at.trim()
        ? raw.updated_at.trim()
        : new Date().toISOString(),
  };
}

export function normalizeCodeRedemptionRecord(
  raw: Record<string, unknown>
): CodeRedemptionRecord | null {
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : String(raw.id ?? '');
  const codeId = typeof raw.code_id === 'string' ? raw.code_id.trim() : '';
  const userId = typeof raw.user_id === 'string' ? raw.user_id.trim() : '';
  if (!id || !codeId || !userId) return null;

  return {
    id,
    code_id: codeId,
    code_text: sanitizeActivationCodeText(raw.code_text),
    user_id: userId,
    user_email: typeof raw.user_email === 'string' ? raw.user_email.trim() : '',
    product_slug:
      typeof raw.product_slug === 'string' && raw.product_slug.trim()
        ? raw.product_slug.trim()
        : HSK1_30_PRODUCT_SLUG,
    redeemed_at:
      typeof raw.redeemed_at === 'string' && raw.redeemed_at.trim()
        ? raw.redeemed_at.trim()
        : new Date().toISOString(),
  };
}

export function parseRedeemRpcResult(data: unknown): {
  ok: boolean;
  message: string;
} {
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const obj = data as Record<string, unknown>;
    const ok = Boolean(obj.ok);
    const msg =
      typeof obj.message === 'string' && obj.message.trim()
        ? obj.message.trim()
        : ok
        ? 'Chúc mừng! Kích hoạt thành công Trọn Bộ HSK 1 (Chuẩn HSK 3.0).'
        : 'Không thể kích hoạt mã này.';
    return { ok, message: msg };
  }
  if (typeof data === 'boolean') {
    return {
      ok: data,
      message: data
        ? 'Chúc mừng! Kích hoạt thành công Trọn Bộ HSK 1 (Chuẩn HSK 3.0).'
        : 'Mã kích hoạt không hợp lệ hoặc đã hết lượt.',
    };
  }
  if (typeof data === 'string' && data.trim()) {
    return { ok: false, message: data.trim() };
  }
  return {
    ok: false,
    message: 'Không nhận được phản hồi hợp lệ từ hệ thống kích hoạt mã.',
  };
}
