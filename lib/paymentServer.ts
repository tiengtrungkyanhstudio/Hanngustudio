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

  const { data: orderRow, error: orderErr } = await dbClient
    .from('orders')
    .select('id')
    .eq('user_id', userId)
    .eq('product_slug', productSlug)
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
    .eq('product_slug', productSlug)
    .limit(1)
    .maybeSingle();

  if (redemptionErr && !isMissingTableError(redemptionErr)) {
    return { owned: false, unlockSource: null, error: redemptionErr.message };
  }

  if (redemptionRow) {
    return { owned: true, unlockSource: 'activation_code', error: null };
  }

  return { owned: false, unlockSource: null, error: null };
}

