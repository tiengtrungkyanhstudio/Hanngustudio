export const MAX_DEVICES = 5;
export const MAX_DEVICE_REMOVALS_30_DAYS = 2;
export const DEVICE_ID_STORAGE_KEY = 'hns_device_id';

export interface UserDeviceRecord {
  id: string;
  user_id: string;
  user_email: string;
  device_id: string;
  device_name: string;
  last_active: string;
  created_at: string;
}

export interface DeviceSyncResponse {
  ok: boolean;
  exempt?: boolean;
  allowed: boolean;
  limitReached: boolean;
  missingTable?: boolean;
  currentDeviceId?: string;
  devices: UserDeviceRecord[];
  removalsUsedLast30Days: number;
  maxDevices: number;
  maxRemovals30Days: number;
  error?: string;
}

export function sanitizeDeviceId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim();
  if (!/^[a-zA-Z0-9_-]{12,80}$/.test(cleaned)) return null;
  return cleaned;
}

export function sanitizeDeviceName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Trình duyệt Web';
  const cleaned = raw.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 80);
  return cleaned || 'Trình duyệt Web';
}

export function normalizeUserDeviceRecord(
  raw: Record<string, unknown>
): UserDeviceRecord | null {
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : String(raw.id ?? '');
  const userId = typeof raw.user_id === 'string' ? raw.user_id.trim() : '';
  const deviceId = typeof raw.device_id === 'string' ? raw.device_id.trim() : '';
  if (!id || !userId || !deviceId) return null;

  return {
    id,
    user_id: userId,
    user_email: typeof raw.user_email === 'string' ? raw.user_email.trim() : '',
    device_id: deviceId,
    device_name: sanitizeDeviceName(raw.device_name),
    last_active:
      typeof raw.last_active === 'string' && raw.last_active.trim()
        ? raw.last_active.trim()
        : new Date().toISOString(),
    created_at:
      typeof raw.created_at === 'string' && raw.created_at.trim()
        ? raw.created_at.trim()
        : new Date().toISOString(),
  };
}

export function detectFriendlyDeviceName(): string {
  if (typeof navigator === 'undefined') return 'Trình duyệt Web';

  const ua = navigator.userAgent || '';
  const platform = (navigator.platform || '').toLowerCase();
  const maxTouch = Number(navigator.maxTouchPoints || 0);

  let osLabel = 'Thiết bị';
  if (/ipad/i.test(ua) || (platform.includes('mac') && maxTouch > 1)) {
    osLabel = 'iPad';
  } else if (/iphone/i.test(ua)) {
    osLabel = 'iPhone';
  } else if (/android/i.test(ua)) {
    osLabel = 'Android';
  } else if (/win/i.test(platform) || /windows/i.test(ua)) {
    osLabel = 'Windows';
  } else if (/mac/i.test(platform) || /macintosh/i.test(ua)) {
    osLabel = 'Mac';
  } else if (/linux/i.test(platform) || /linux/i.test(ua)) {
    osLabel = 'Linux';
  }

  let browserLabel = 'Trình duyệt';
  if (/edg\/|edga\/|edgios\//i.test(ua)) {
    browserLabel = 'Edge';
  } else if (/crios\/|chrome\//i.test(ua) && !/opr\/|samsungbrowser/i.test(ua)) {
    browserLabel = 'Chrome';
  } else if (/fxios\/|firefox\//i.test(ua)) {
    browserLabel = 'Firefox';
  } else if (/samsungbrowser/i.test(ua)) {
    browserLabel = 'Samsung Internet';
  } else if (/safari\//i.test(ua) && !/chrome\/|crios\//i.test(ua)) {
    browserLabel = 'Safari';
  } else if (/zalo/i.test(ua)) {
    browserLabel = 'Zalo';
  }

  return `${osLabel} · ${browserLabel}`;
}

function generateClientDeviceId(): string {
  if (typeof window !== 'undefined' && window.crypto?.randomUUID) {
    return window.crypto.randomUUID();
  }
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let out = 'hns-';
  for (let i = 0; i < 24; i += 1) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out;
}

export function getOrCreateClientDeviceInfo(): { deviceId: string; deviceName: string } {
  const deviceName = detectFriendlyDeviceName();
  if (typeof window === 'undefined') {
    return { deviceId: '', deviceName };
  }

  try {
    const existing = sanitizeDeviceId(window.localStorage.getItem(DEVICE_ID_STORAGE_KEY));
    if (existing) {
      return { deviceId: existing, deviceName };
    }
    const created = generateClientDeviceId();
    window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, created);
    return { deviceId: created, deviceName };
  } catch {
    return { deviceId: generateClientDeviceId(), deviceName };
  }
}

export function formatDeviceLastActive(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return 'Vừa hoạt động';
  return dt.toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}
