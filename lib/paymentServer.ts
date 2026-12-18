import crypto from 'node:crypto';
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import QRCode from 'qrcode';
import { getSupabaseConfig, isSupabaseConfigured } from '@/lib/supabase';

export const ADMIN_EMAIL = 'truongduckyanh@gmail.com';

export function getBearerToken(request: Request): string | null {
  const authHeader = request.headers.get('authorization') ?? '';
  if (!authHeader.toLowerCase().startsWith('bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return token.length > 0 ? token : null;
}

export function createAdminSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  const { url } = getSupabaseConfig();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? '';
  if (!serviceRoleKey) return null;

  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export async function authenticateBearerUser(request: Request): Promise<{
  user: User | null;
  isAdmin: boolean;
  userClient: SupabaseClient | null;
  adminClient: SupabaseClient | null;
  dbClient: SupabaseClient | null;
  errorStatus: number;
  errorMessage: string | null;
}> {
  if (!isSupabaseConfigured()) {
    return {
      user: null,
      isAdmin: false,
      userClient: null,
      adminClient: null,
      dbClient: null,
      errorStatus: 503,
      errorMessage: 'Chưa cấu hình kết nối Supabase.',
    };
  }

  const token = getBearerToken(request);
  if (!token) {
    return {
      user: null,
      isAdmin: false,
      userClient: null,
      adminClient: null,
      dbClient: null,
      errorStatus: 401,
      errorMessage: 'Vui lòng đăng nhập để tiếp tục.',
    };
  }

  const { url, anonKey } = getSupabaseConfig();
  const userClient = createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  });

  const { data: userData, error: userErr } = await userClient.auth.getUser(token);
  const authenticatedUser = userData?.user ?? null;
  if (userErr || !authenticatedUser) {
    return {
      user: null,
      isAdmin: false,
      userClient: null,
      adminClient: null,
      dbClient: null,
      errorStatus: 401,
      errorMessage: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.',
    };
  }

  const adminClient = createAdminSupabaseClient();
  const email = authenticatedUser.email?.trim().toLowerCase() ?? '';
  const isAdmin = email === ADMIN_EMAIL;

  return {
    user: authenticatedUser,
    isAdmin,
    userClient,
    adminClient,
    dbClient: adminClient ?? userClient,
    errorStatus: 200,
    errorMessage: null,
  };
}

export function getPayosConfig() {
  const clientId = process.env.PAYOS_CLIENT_ID?.trim() ?? '';
  const apiKey = process.env.PAYOS_API_KEY?.trim() ?? '';
  const checksumKey = process.env.PAYOS_CHECKSUM_KEY?.trim() ?? '';
  return {
    configured: Boolean(clientId && apiKey && checksumKey),
    clientId,
    apiKey,
    checksumKey,
  };
}

export function getSepayConfig() {
  const apiKey =
    process.env.SEPAY_WEBHOOK_TOKEN?.trim() ||
    process.env.SEPAY_API_KEY?.trim() ||
    '';
  const bankCode = process.env.SEPAY_BANK_CODE?.trim() ?? '';
  const accountNumber = process.env.SEPAY_ACCOUNT_NUMBER?.trim() ?? '';
  const accountName =
    process.env.SEPAY_ACCOUNT_NAME?.trim() || 'TRUONG DUC KY ANH';

  return {
    webhookConfigured: Boolean(apiKey),
    qrConfigured: Boolean(bankCode && accountNumber),
    apiKey,
    bankCode,
    accountNumber,
    accountName,
  };
}

export function isAnyGatewayConfigured(): boolean {
  const payos = getPayosConfig();
  const sepay = getSepayConfig();
  return payos.configured || sepay.qrConfigured || sepay.webhookConfigured;
}

function serializePayosValue(value: unknown): string {
  if (value === null || value === undefined || value === 'null' || value === 'undefined') {
    return '';
  }
  if (Array.isArray(value)) {
    return JSON.stringify(
      value.map((item) =>
        item && typeof item === 'object' && !Array.isArray(item)
          ? sortObjectKeys(item as Record<string, unknown>)
          : item
      )
    );
  }
  if (typeof value === 'object') {
    return JSON.stringify(sortObjectKeys(value as Record<string, unknown>));
  }
  return String(value);
}

function sortObjectKeys(obj: Record<string, unknown>): Record<string, unknown> {
  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(obj).sort()) {
    sorted[key] = obj[key];
  }
  return sorted;
}

export function signPayosData(
  data: Record<string, unknown>,
  checksumKey: string
): string {
  const sortedKeys = Object.keys(data).sort();
  const queryString = sortedKeys
    .map((key) => `${key}=${serializePayosValue(data[key])}`)
    .join('&');
  return crypto.createHmac('sha256', checksumKey).update(queryString).digest('hex');
}

export function safeCompareHexOrSecret(a: string, b: string): boolean {
  const bufA = Buffer.from(a.trim());
  const bufB = Buffer.from(b.trim());
  if (bufA.length === 0 || bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyPayosWebhookSignature(
  data: Record<string, unknown>,
  signature: string,
  checksumKey: string
): boolean {
  if (!signature || !checksumKey) return false;
  const expected = signPayosData(data, checksumKey);
  return safeCompareHexOrSecret(expected.toLowerCase(), signature.toLowerCase());
}

export function verifySepayWebhookToken(request: Request, configuredSecret: string): boolean {
  if (!configuredSecret) return false;
  const authHeader = request.headers.get('authorization')?.trim() ?? '';
  if (!authHeader) return false;

  const lower = authHeader.toLowerCase();
  let providedToken = authHeader;
  if (lower.startsWith('apikey ')) {
    providedToken = authHeader.slice(7).trim();
  } else if (lower.startsWith('bearer ')) {
    providedToken = authHeader.slice(7).trim();
  }
  return safeCompareHexOrSecret(providedToken, configuredSecret);
}

export async function renderQrCodeDataUrl(payloadText: string): Promise<string> {
  return QRCode.toDataURL(payloadText, {
    width: 320,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0F294A',
      light: '#FFFFFF',
    },
  });
}

export function generateRandomOrderCode(): number {
  // 9-digit random numeric order code (100,000,000 - 999,999,999)
  return crypto.randomInt(100000000, 999999999);
}

export function isMissingTableError(err: { code?: string | null; message?: string | null } | null | undefined): boolean {
  if (!err) return false;
  const msg = `${err.code ?? ''} ${err.message ?? ''}`.toLowerCase();
  return err.code === '42P01' || err.code === 'PGRST205' || msg.includes('does not exist') || msg.includes('schema cache');
}

export async function verifyUserHasHsk1BundleAccess(
  dbClient: SupabaseClient,
  userId: string,
  isAdmin: boolean,
  productSlug = 'tron-bo-hsk1-chuan-30'
): Promise<{
  owned: boolean;
  unlockSource: 'admin' | 'order' | 'activation_code' | null;
  error: string | null;
}> {
  if (isAdmin) {
    return { owned: true, unlockSource: 'admin', error: null };
  }

  const eligibleSlugs = Array.from(
    new Set([productSlug, 'combo-hsk123-nddv-tron-doi'])
  );

  const { data: orderRow, error: orderErr } = await dbClient
    .from('orders')
    .select('id')
    .eq('user_id', userId)
    .in('product_slug', eligibleSlugs)
    .eq('status', 'paid')
    .limit(1)
    .maybeSingle();

  if (orderErr && !isMissingTableError(orderErr)) {
    return { owned: false, unlockSource: null, error: orderErr.message };
  }

  if (orderRow) {
    return { owned: true, unlockSource: 'order', error: null };
  }

  const { data: redemptionRow, error: redemptionErr } = await dbClient
    .from('code_redemptions')
    .select('id')
    .eq('user_id', userId)
    .in('product_slug', eligibleSlugs)
    .limit(1)
    .maybeSingle();

  if (redemptionErr && !isMissingTableError(redemptionErr)) {
    return { owned: false, unlockSource: null, error: redemptionErr.message };
  }

  if (redemptionRow) {
    return { owned: true, unlockSource: 'activation_code', error: null };
  }

  const { data: unlockedRow, error: unlockedErr } = await dbClient
    .from('user_unlocked_packages')
    .select('id')
    .eq('user_id', userId)
    .in('package_slug', [...eligibleSlugs, 'hsk1-bundle', 'vip-hsk1'])
    .limit(1)
    .maybeSingle();

  if (unlockedErr && !isMissingTableError(unlockedErr)) {
    return { owned: false, unlockSource: null, error: unlockedErr.message };
  }

  if (unlockedRow) {
    return { owned: true, unlockSource: 'order', error: null };
  }

  return { owned: false, unlockSource: null, error: null };
}

export async function verifyUserUnlockedNddvLevels(
  dbClient: SupabaseClient,
  userId: string,
  isAdmin: boolean
): Promise<{
  levels: Record<1 | 2 | 3, boolean>;
  hasAnyVip: boolean;
  ownedSlugs: string[];
}> {
  if (isAdmin) {
    return {
      levels: { 1: true, 2: true, 3: true },
      hasAnyVip: true,
      ownedSlugs: ['combo-hsk123-nddv-tron-doi'],
    };
  }

  const ownedSet = new Set<string>();
  const [ordersRes, redemptionsRes, unlockedRes] = await Promise.all([
    dbClient
      .from('orders')
      .select('product_slug')
      .eq('user_id', userId)
      .eq('status', 'paid'),
    dbClient
      .from('code_redemptions')
      .select('product_slug')
      .eq('user_id', userId),
    dbClient
      .from('user_unlocked_packages')
      .select('package_slug')
      .eq('user_id', userId),
  ]);

  if (!ordersRes.error && Array.isArray(ordersRes.data)) {
    for (const r of ordersRes.data as { product_slug?: string }[]) {
      if (r.product_slug) ownedSet.add(r.product_slug.trim().toLowerCase());
    }
  }
  if (!redemptionsRes.error && Array.isArray(redemptionsRes.data)) {
    for (const r of redemptionsRes.data as { product_slug?: string }[]) {
      if (r.product_slug) ownedSet.add(r.product_slug.trim().toLowerCase());
    }
  }
  if (!unlockedRes.error && Array.isArray(unlockedRes.data)) {
    for (const r of unlockedRes.data as { package_slug?: string }[]) {
      if (r.package_slug) ownedSet.add(r.package_slug.trim().toLowerCase());
    }
  }

  const hasCombo = ownedSet.has('combo-hsk123-nddv-tron-doi');
  const levels: Record<1 | 2 | 3, boolean> = {
    1: hasCombo || ownedSet.has('tron-bo-hsk1-chuan-30') || ownedSet.has('hsk1-bundle') || ownedSet.has('vip-hsk1'),
    2: hasCombo || ownedSet.has('tron-bo-hsk2-chuan-30'),
    3: hasCombo || ownedSet.has('tron-bo-hsk3-chuan-30'),
  };

  return {
    levels,
    hasAnyVip: levels[1] || levels[2] || levels[3],
    ownedSlugs: Array.from(ownedSet),
  };
}

export async function issueVipCodeForOrder(
  dbClient: SupabaseClient,
  orderCode: number,
  options?: { provider?: string; paymentReference?: string | null }
): Promise<{
  ok: boolean;
  code: string;
  maxUses: number;
  packageTier: string;
  error?: string;
}> {
  const cleanOrderCode = Math.round(orderCode);

  // 1. Prefer atomic SECURITY DEFINER RPC when available
  try {
    const { data: rpcData, error: rpcErr } = await dbClient.rpc(
      'complete_order_and_issue_vip_code',
      { p_order_code: cleanOrderCode }
    );
    if (!rpcErr && rpcData && typeof rpcData === 'object' && !Array.isArray(rpcData)) {
      const obj = rpcData as Record<string, unknown>;
      if (obj.ok && typeof obj.code === 'string' && obj.code.trim()) {
        if (options?.provider || options?.paymentReference) {
          await dbClient
            .from('orders')
            .update({
              ...(options.provider ? { payment_provider: options.provider } : {}),
              ...(options.paymentReference !== undefined
                ? { payment_reference: options.paymentReference }
                : {}),
            })
            .eq('order_code', cleanOrderCode);
        }
        return {
          ok: true,
          code: obj.code.trim().toUpperCase(),
          maxUses: Math.max(1, Number(obj.max_uses ?? 1) || 1),
          packageTier:
            typeof obj.package_tier === 'string' && obj.package_tier.trim()
              ? obj.package_tier.trim()
              : 'solo',
        };
      }
    }
  } catch {
    // Fall back to direct update below
  }

  // 2. Fallback for service_role / Admin dbClient if RPC hasn't been created yet
  const { data: orderRow, error: fetchErr } = await dbClient
    .from('orders')
    .select('id, order_code, product_slug, buyer_contact, user_email, max_uses, package_tier, status, issued_code')
    .eq('order_code', cleanOrderCode)
    .maybeSingle();

  if (fetchErr || !orderRow) {
    return {
      ok: false,
      code: '',
      maxUses: 1,
      packageTier: 'solo',
      error: fetchErr?.message ?? 'Không tìm thấy đơn hàng.',
    };
  }

  const maxUses = Math.max(1, Number(orderRow.max_uses ?? 1) || 1);
  const packageTier =
    typeof orderRow.package_tier === 'string' && orderRow.package_tier.trim()
      ? orderRow.package_tier.trim()
      : 'solo';

  if (
    orderRow.status === 'paid' &&
    typeof orderRow.issued_code === 'string' &&
    orderRow.issued_code.trim()
  ) {
    return {
      ok: true,
      code: orderRow.issued_code.trim().toUpperCase(),
      maxUses,
      packageTier,
    };
  }

  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let generatedCode = '';
  for (let attempt = 0; attempt < 6; attempt += 1) {
    let suffix = '';
    for (let i = 0; i < 6; i += 1) {
      suffix += alphabet.charAt(crypto.randomInt(0, alphabet.length));
    }
    const candidate = `HNS-${suffix}`;
    const { data: existing } = await dbClient
      .from('activation_codes')
      .select('id')
      .eq('code', candidate)
      .maybeSingle();
    if (!existing) {
      generatedCode = candidate;
      break;
    }
  }

  if (!generatedCode) {
    return {
      ok: false,
      code: '',
      maxUses,
      packageTier,
      error: 'Không thể sinh mã kích hoạt duy nhất.',
    };
  }

  const contactLabel =
    (typeof orderRow.buyer_contact === 'string' && orderRow.buyer_contact.trim()) ||
    (typeof orderRow.user_email === 'string' && orderRow.user_email.trim()) ||
    'Khách VIP';

  const { error: codeErr } = await dbClient.from('activation_codes').insert({
    code: generatedCode,
    product_slug:
      typeof orderRow.product_slug === 'string' && orderRow.product_slug.trim()
        ? orderRow.product_slug.trim()
        : 'tron-bo-hsk1-chuan-30',
    max_uses: maxUses,
    used_count: 0,
    note: `Đơn #${cleanOrderCode} · ${contactLabel} · Gói ${maxUses} người`,
    is_active: true,
  });

  if (codeErr) {
    return {
      ok: false,
      code: '',
      maxUses,
      packageTier,
      error: codeErr.message,
    };
  }

  await dbClient
    .from('orders')
    .update({
      status: 'paid',
      paid_at: new Date().toISOString(),
      issued_code: generatedCode,
      ...(options?.provider ? { payment_provider: options.provider } : {}),
      ...(options?.paymentReference !== undefined
        ? { payment_reference: options.paymentReference }
        : {}),
    })
    .eq('order_code', cleanOrderCode);

  return {
    ok: true,
    code: generatedCode,
    maxUses,
    packageTier,
  };
}


