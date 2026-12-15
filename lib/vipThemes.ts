export type VipTextContrast = 'light' | 'dark';

export interface VipBackgroundRecord {
  id: string;
  name: string;
  image_url: string;
  storage_path: string;
  text_contrast: VipTextContrast;
  is_active: boolean;
  created_at: string;
}

export type VipColorPresetId =
  | 'royal-default'
  | 'night-study'
  | 'jade-elegance'
  | 'tea-washi'
  | 'custom';

export interface VipColorPreset {
  id: Exclude<VipColorPresetId, 'custom'>;
  name: string;
  subtitle: string;
  pageBg: string;
  cardBg: string;
  textColor: string;
  accentColor: string;
  glassOpacity: number;
  isDark: boolean;
}

export interface VipStudioSettings {
  presetId: VipColorPresetId;
  pageBg: string;
  cardBg: string;
  textColor: string;
  accentColor: string;
  glassOpacity: number; // 40 to 100
  backgroundId: string; // 'none' or vip_backgrounds.id
}

export const VIP_THEME_STORAGE_KEY = 'hns_vip_theme_id_v1';
export const VIP_STUDIO_STORAGE_KEY = 'hns_vip_studio_v2';
export const SITE_BACKGROUNDS_BUCKET = 'site-backgrounds';

export const VIP_COLOR_PRESETS: readonly VipColorPreset[] = [
  {
    id: 'royal-default',
    name: 'Hoàng Gia Mặc Định',
    subtitle: 'Trắng ngà #FAF8F5 · Xanh lam #0F294A · Vàng kim #D4AF37',
    pageBg: '#FAF8F5',
    cardBg: '#FFFFFF',
    textColor: '#0F294A',
    accentColor: '#D4AF37',
    glassOpacity: 92,
    isDark: false,
  },
  {
    id: 'night-study',
    name: 'Thư Phòng Ban Đêm (Dark Mode)',
    subtitle: 'Nền đêm #0B1120 · Chữ sáng #F1F5F9 · Vàng #EAB308',
    pageBg: '#0B1120',
    cardBg: '#131C31',
    textColor: '#F1F5F9',
    accentColor: '#EAB308',
    glassOpacity: 88,
    isDark: true,
  },
  {
    id: 'jade-elegance',
    name: 'Ngọc Bích Thanh Nhã',
    subtitle: 'Nền ngọc #F0FDF4 · Chữ trầm #064E3B · Hổ phách #D97706',
    pageBg: '#F0FDF4',
    cardBg: '#FFFFFF',
    textColor: '#064E3B',
    accentColor: '#D97706',
    glassOpacity: 92,
    isDark: false,
  },
  {
    id: 'tea-washi',
    name: 'Trà Đạo Giấy Dó',
    subtitle: 'Giấy dó #FDF8F0 · Nâu trà #3E2723 · Vàng kim #D4AF37',
    pageBg: '#FDF8F0',
    cardBg: '#FFFDF9',
    textColor: '#3E2723',
    accentColor: '#D4AF37',
    glassOpacity: 92,
    isDark: false,
  },
];

export const DEFAULT_VIP_STUDIO_SETTINGS: VipStudioSettings = {
  presetId: 'royal-default',
  pageBg: '#FAF8F5',
  cardBg: '#FFFFFF',
  textColor: '#0F294A',
  accentColor: '#D4AF37',
  glassOpacity: 92,
  backgroundId: 'none',
};

export interface LockedVipPreviewPreset {
  id: string;
  name: string;
  subtitle: string;
  text_contrast: VipTextContrast;
  previewImage: string;
}

export const LOCKED_VIP_PREVIEW_PRESETS: readonly LockedVipPreviewPreset[] = [
  {
    id: 'preview-thu-phong',
    name: 'Thư Phòng Thủy Mặc',
    subtitle: 'Nền sáng – Chữ tối thanh tao',
    text_contrast: 'light',
    previewImage: '/images/chinese-study-desk.jpg',
  },
  {
    id: 'preview-co-cung',
    name: 'Cố Cung Hoàng Hôn',
    subtitle: 'Nền tối – Chữ sáng vàng kim',
    text_contrast: 'dark',
    previewImage: '/images/chinese-architecture.jpg',
  },
];

export function sanitizeHexColor(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  return fallback;
}

export function hexToRgbTuple(hex: string): [number, number, number] {
  const safe = sanitizeHexColor(hex, '#FAF8F5').slice(1);
  const r = parseInt(safe.slice(0, 2), 16);
  const g = parseInt(safe.slice(2, 4), 16);
  const b = parseInt(safe.slice(4, 6), 16);
  return [r, g, b];
}

export function hexToRgbaString(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgbTuple(hex);
  const clamped = Math.max(0, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${clamped.toFixed(2)})`;
}

export function isHexColorDark(hex: string): boolean {
  const [r, g, b] = hexToRgbTuple(hex);
  const yiq = (r * 299 + g * 587 + b * 114) / 1000;
  return yiq < 140;
}

export function normalizeGlassOpacity(raw: unknown): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return 92;
  return Math.max(40, Math.min(100, Math.round(num)));
}

export function normalizeVipStudioSettings(raw: unknown): VipStudioSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_VIP_STUDIO_SETTINGS };
  }
  const obj = raw as Record<string, unknown>;
  const presetCandidate = obj.presetId;
  const presetId: VipColorPresetId =
    presetCandidate === 'royal-default' ||
    presetCandidate === 'night-study' ||
    presetCandidate === 'jade-elegance' ||
    presetCandidate === 'tea-washi' ||
    presetCandidate === 'custom'
      ? presetCandidate
      : 'royal-default';

  return {
    presetId,
    pageBg: sanitizeHexColor(obj.pageBg, DEFAULT_VIP_STUDIO_SETTINGS.pageBg),
    cardBg: sanitizeHexColor(obj.cardBg, DEFAULT_VIP_STUDIO_SETTINGS.cardBg),
    textColor: sanitizeHexColor(obj.textColor, DEFAULT_VIP_STUDIO_SETTINGS.textColor),
    accentColor: sanitizeHexColor(
      obj.accentColor,
      DEFAULT_VIP_STUDIO_SETTINGS.accentColor
    ),
    glassOpacity: normalizeGlassOpacity(obj.glassOpacity),
    backgroundId:
      typeof obj.backgroundId === 'string' && obj.backgroundId.trim()
        ? obj.backgroundId.trim()
        : 'none',
  };
}

export function sanitizeVipBackgroundUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/images/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

export function normalizeVipTextContrast(raw: unknown): VipTextContrast {
  return raw === 'dark' ? 'dark' : 'light';
}

export function normalizeVipBackgroundRecord(
  row: Record<string, unknown> | null | undefined
): VipBackgroundRecord | null {
  if (!row) return null;
  const id = typeof row.id === 'string' ? row.id.trim() : '';
  const name = typeof row.name === 'string' ? row.name.trim() : '';
  const imageUrl = sanitizeVipBackgroundUrl(row.image_url);
  if (!id || !name || !imageUrl) return null;

  return {
    id,
    name,
    image_url: imageUrl,
    storage_path: typeof row.storage_path === 'string' ? row.storage_path : '',
    text_contrast: normalizeVipTextContrast(row.text_contrast),
    is_active: row.is_active !== false,
    created_at:
      typeof row.created_at === 'string' ? row.created_at : new Date().toISOString(),
  };
}
