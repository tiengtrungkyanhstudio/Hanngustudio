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

export const VIP_THEME_STORAGE_KEY = 'hns_vip_theme_id_v1';
export const SITE_BACKGROUNDS_BUCKET = 'site-backgrounds';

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
