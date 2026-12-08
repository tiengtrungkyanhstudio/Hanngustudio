import { createServerSupabaseClient } from '@/lib/supabase';
import {
  DEFAULT_SITE_SETTINGS,
  parseHeroImages,
  sanitizeMediaUrl,
  type SiteSettings,
} from '@/lib/types';

export const SITE_SETTINGS_STORAGE_KEY = 'han_ngu_site_settings_v1';

export function sanitizeHexColor(raw: unknown): string {
  if (typeof raw !== 'string') return DEFAULT_SITE_SETTINGS.primary_color;
  const trimmed = raw.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    if (trimmed.toLowerCase() === '#b91c1c') {
      return DEFAULT_SITE_SETTINGS.primary_color;
    }
    return trimmed;
  }
  return DEFAULT_SITE_SETTINGS.primary_color;
}

export function darkenHexColor(hex: string, amount = 0.16): string {
  const valid = sanitizeHexColor(hex);
  if (valid.toLowerCase() === '#0f294a') {
    return '#1E3A8A';
  }
  const num = Number.parseInt(valid.slice(1), 16);
  const r = Math.max(0, Math.round(((num >> 16) & 0xff) * (1 - amount)));
  const g = Math.max(0, Math.round(((num >> 8) & 0xff) * (1 - amount)));
  const b = Math.max(0, Math.round((num & 0xff) * (1 - amount)));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

export function normalizeSiteSettings(raw: unknown): SiteSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SITE_SETTINGS };
  }
  const obj = raw as Record<string, unknown>;
  const siteName =
    typeof obj.site_name === 'string' && obj.site_name.trim()
      ? obj.site_name.trim()
      : obj.key === 'brand_name' && typeof obj.value === 'string' && obj.value.trim()
      ? obj.value.trim()
      : DEFAULT_SITE_SETTINGS.site_name;

  const heroSlogan =
    typeof obj.hero_slogan === 'string' && obj.hero_slogan.trim()
      ? obj.hero_slogan.trim()
      : DEFAULT_SITE_SETTINGS.hero_slogan;

  const footerText =
    typeof obj.footer_text === 'string' && obj.footer_text.trim()
      ? obj.footer_text.trim()
      : DEFAULT_SITE_SETTINGS.footer_text;

  const logoUrl = sanitizeMediaUrl(obj.logo_url) ?? null;
  const bannerUrl =
    obj.banner_url === ''
      ? null
      : sanitizeMediaUrl(obj.banner_url) ?? DEFAULT_SITE_SETTINGS.banner_url;

  const authorNoteTitle =
    typeof obj.author_note_title === 'string' && obj.author_note_title.trim()
      ? obj.author_note_title.trim()
      : DEFAULT_SITE_SETTINGS.author_note_title;
  const authorNoteContent =
    typeof obj.author_note_content === 'string'
      ? obj.author_note_content.replace(/\r\n/g, '\n')
      : DEFAULT_SITE_SETTINGS.author_note_content;

  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : 'default',
    site_name: siteName,
    logo_url: logoUrl,
    banner_url: bannerUrl,
    hero_images: parseHeroImages(obj.hero_images),
    hero_slogan: heroSlogan,
    announcement_enabled: Boolean(obj.announcement_enabled),
    announcement_text:
      typeof obj.announcement_text === 'string' ? obj.announcement_text.trim() : '',
    theme_mode: obj.theme_mode === 'dark' ? 'dark' : 'light',
    primary_color: sanitizeHexColor(obj.primary_color),
    footer_text: footerText,
    zalo_url: sanitizeMediaUrl(obj.zalo_url) ?? null,
    facebook_url: sanitizeMediaUrl(obj.facebook_url) ?? null,
    youtube_channel_url: sanitizeMediaUrl(obj.youtube_channel_url) ?? null,
    auth_enable_apple: Boolean(obj.auth_enable_apple),
    auth_enable_phone: Boolean(obj.auth_enable_phone),
    auth_enable_zalo: Boolean(obj.auth_enable_zalo),
    author_note_title: authorNoteTitle,
    author_note_content: authorNoteContent,
    author_note_visible: Boolean(obj.author_note_visible),
  };
}

export function extractAuthorNoteFromRows(rows: Array<Record<string, unknown>>): {
  row: Record<string, unknown> | null;
  hasTitle: boolean;
  hasContent: boolean;
  hasVisible: boolean;
  author_note_title: string;
  author_note_content: string;
  author_note_visible: boolean;
} {
  const row =
    rows.find((r) => String(r.id) === '1') ??
    rows.find(
      (r) =>
        (typeof r.author_note_content === 'string' && r.author_note_content.trim() !== '') ||
        r.author_note_visible === true
    ) ??
    rows.find(
      (r) =>
        'author_note_content' in r || 'author_note_visible' in r || 'author_note_title' in r
    ) ??
    null;

  if (!row) {
    return {
      row: null,
      hasTitle: false,
      hasContent: false,
      hasVisible: false,
      author_note_title: DEFAULT_SITE_SETTINGS.author_note_title,
      author_note_content: DEFAULT_SITE_SETTINGS.author_note_content,
      author_note_visible: DEFAULT_SITE_SETTINGS.author_note_visible,
    };
  }

  const hasTitle = 'author_note_title' in row;
  const hasContent = 'author_note_content' in row;
  const hasVisible = 'author_note_visible' in row;

  return {
    row,
    hasTitle,
    hasContent,
    hasVisible,
    author_note_title:
      typeof row.author_note_title === 'string' && row.author_note_title.trim()
        ? row.author_note_title.trim()
        : DEFAULT_SITE_SETTINGS.author_note_title,
    author_note_content:
      typeof row.author_note_content === 'string'
        ? row.author_note_content.replace(/\r\n/g, '\n')
        : DEFAULT_SITE_SETTINGS.author_note_content,
    author_note_visible: Boolean(row.author_note_visible),
  };
}

export async function fetchServerSiteSettings(): Promise<SiteSettings> {
  const supabase = createServerSupabaseClient();
  if (!supabase) return { ...DEFAULT_SITE_SETTINGS };

  try {
    const { data, error } = await supabase
      .from('site_settings')
      .select('*')
      .limit(20);

    if (error || !data || data.length === 0) {
      return { ...DEFAULT_SITE_SETTINGS };
    }

    const rows = data as Array<Record<string, unknown>>;
    const defaultRow =
      rows.find((r) => r.id === 'default') ??
      rows.find((r) => typeof r.site_name === 'string' && r.site_name.trim()) ??
      rows[0];

    const normalized = normalizeSiteSettings(defaultRow);
    const brandRow = rows.find(
      (r) => r.key === 'brand_name' && typeof r.value === 'string' && r.value.trim()
    );
    if (brandRow && typeof brandRow.value === 'string' && brandRow.value.trim()) {
      normalized.site_name = brandRow.value.trim();
    }
    const heroImagesRow = rows.find((r) => r.key === 'hero_images');
    if (heroImagesRow) {
      normalized.hero_images = parseHeroImages(heroImagesRow.value);
    }

    const authorNote = extractAuthorNoteFromRows(rows);
    if (authorNote.row) {
      if (authorNote.hasTitle) {
        normalized.author_note_title = authorNote.author_note_title;
      }
      if (authorNote.hasContent) {
        normalized.author_note_content = authorNote.author_note_content;
      }
      if (authorNote.hasVisible) {
        normalized.author_note_visible = authorNote.author_note_visible;
      }
    }

    return normalized;
  } catch {
    return { ...DEFAULT_SITE_SETTINGS };
  }
}
