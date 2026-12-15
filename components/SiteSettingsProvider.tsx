'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { usePathname } from 'next/navigation';
import { getBrowserSupabaseClient } from '@/lib/supabase';
import {
  DEFAULT_SITE_SETTINGS,
  normalizePlaybackSpeed,
  normalizeVoiceGender,
  parseHeroImages,
  type PlaybackSpeed,
  type SiteSettings,
  type VoiceGender,
} from '@/lib/types';
import {
  SITE_SETTINGS_STORAGE_KEY,
  darkenHexColor,
  extractAuthorNoteFromRows,
  normalizeSiteSettings,
} from '@/lib/siteSettings';
import {
  setActiveBeijingTtsPreferences,
  warmUpMandarinVoices,
} from '@/lib/vocabAudio';

const PLAYBACK_SPEED_STORAGE_KEY = 'han_ngu_playback_speed_v1';
const VOICE_GENDER_STORAGE_KEY = 'han_ngu_voice_gender_v1';

export const SITE_SETTINGS_SQL = `CREATE TABLE IF NOT EXISTS public.site_settings (
  id text PRIMARY KEY DEFAULT 'default',
  site_name text NOT NULL DEFAULT 'Hán Ngữ Studio',
  key text UNIQUE,
  value text,
  logo_url text,
  banner_url text DEFAULT '/images/chinese-study-desk.jpg',
  hero_slogan text NOT NULL DEFAULT 'Học tiếng Trung bài bản với bài giảng chuẩn mực và từ vựng Hán tự',
  announcement_enabled boolean NOT NULL DEFAULT false,
  announcement_text text NOT NULL DEFAULT '',
  theme_mode text NOT NULL DEFAULT 'light',
  primary_color text NOT NULL DEFAULT '#0F294A',
  footer_text text NOT NULL DEFAULT 'Trang web được tạo bởi Trương Đức Kỳ Anh (张德棋英)',
  zalo_url text,
  facebook_url text,
  youtube_channel_url text,
  auth_enable_apple boolean NOT NULL DEFAULT false,
  auth_enable_phone boolean NOT NULL DEFAULT false,
  auth_enable_zalo boolean NOT NULL DEFAULT false,
  author_note_title text DEFAULT 'Lời nói của tác giả',
  author_note_content text DEFAULT '',
  author_note_visible boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS key text;
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS value text;
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS zalo_url text;
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS facebook_url text;
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS youtube_channel_url text;
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS auth_enable_apple boolean NOT NULL DEFAULT false;
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS auth_enable_phone boolean NOT NULL DEFAULT false;
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS auth_enable_zalo boolean NOT NULL DEFAULT false;
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS author_note_title text DEFAULT 'Lời nói của tác giả';
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS author_note_content text DEFAULT '';
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS author_note_visible boolean NOT NULL DEFAULT false;

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read site settings" ON public.site_settings;
CREATE POLICY "Public can read site settings"
  ON public.site_settings FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admins can manage site settings" ON public.site_settings;
CREATE POLICY "Admins can manage site settings"
  ON public.site_settings FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );`;

export interface SaveSiteSettingsResult {
  ok: boolean;
  usedLocalFallback: boolean;
  missingTable: boolean;
  supabaseError: string | null;
}

export interface AuthorNoteInput {
  author_note_title: string;
  author_note_content: string;
  author_note_visible: boolean;
}

interface SiteSettingsContextValue {
  settings: SiteSettings;
  hydrated: boolean;
  playbackSpeed: PlaybackSpeed;
  setPlaybackSpeed: (speed: PlaybackSpeed) => void;
  voiceGender: VoiceGender;
  setVoiceGender: (voice: VoiceGender) => void;
  saveSettings: (next: SiteSettings) => Promise<SaveSiteSettingsResult>;
  saveBrandName: (brandName: string) => Promise<SaveSiteSettingsResult>;
  saveHeroImages: (urls: string[]) => Promise<SaveSiteSettingsResult>;
  saveAuthorNote: (note: AuthorNoteInput) => Promise<SaveSiteSettingsResult>;
  resetSettings: () => Promise<SaveSiteSettingsResult>;
}

const SiteSettingsContext = createContext<SiteSettingsContextValue>({
  settings: DEFAULT_SITE_SETTINGS,
  hydrated: false,
  playbackSpeed: 1.0,
  setPlaybackSpeed: () => {},
  voiceGender: 'female',
  setVoiceGender: () => {},
  saveSettings: async () => ({
    ok: true,
    usedLocalFallback: true,
    missingTable: false,
    supabaseError: null,
  }),
  saveBrandName: async () => ({
    ok: true,
    usedLocalFallback: true,
    missingTable: false,
    supabaseError: null,
  }),
  saveHeroImages: async () => ({
    ok: true,
    usedLocalFallback: true,
    missingTable: false,
    supabaseError: null,
  }),
  saveAuthorNote: async () => ({
    ok: true,
    usedLocalFallback: true,
    missingTable: false,
    supabaseError: null,
  }),
  resetSettings: async () => ({
    ok: true,
    usedLocalFallback: true,
    missingTable: false,
    supabaseError: null,
  }),
});

function readLocalSettings(): SiteSettings | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SITE_SETTINGS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    return normalizeSiteSettings(parsed);
  } catch {
    return null;
  }
}

function writeLocalSettings(settings: SiteSettings) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SITE_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors in restricted iframe modes
  }
}

function readLocalPlaybackSpeed(): PlaybackSpeed {
  if (typeof window === 'undefined') return 1.0;
  try {
    const raw = window.localStorage.getItem(PLAYBACK_SPEED_STORAGE_KEY);
    if (!raw) return 1.0;
    return normalizePlaybackSpeed(raw);
  } catch {
    return 1.0;
  }
}

function writeLocalPlaybackSpeed(speed: PlaybackSpeed) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PLAYBACK_SPEED_STORAGE_KEY, String(speed));
  } catch {
    // Ignore storage errors in restricted iframe modes
  }
}

function readLocalVoiceGender(): VoiceGender {
  if (typeof window === 'undefined') return 'female';
  try {
    const raw = window.localStorage.getItem(VOICE_GENDER_STORAGE_KEY);
    return normalizeVoiceGender(raw);
  } catch {
    return 'female';
  }
}

function writeLocalVoiceGender(voice: VoiceGender) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(VOICE_GENDER_STORAGE_KEY, voice);
  } catch {
    // Ignore storage errors in restricted iframe modes
  }
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const code = error.code ?? '';
  const msg = (error.message ?? '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('could not find the table') ||
    msg.includes('does not exist') ||
    msg.includes('schema cache')
  );
}

interface SiteSettingsProviderProps {
  initialSettings: SiteSettings;
  children: React.ReactNode;
}

export function SiteSettingsProvider({
  initialSettings,
  children,
}: SiteSettingsProviderProps) {
  const pathname = usePathname();
  const [settings, setSettings] = useState<SiteSettings>(() =>
    normalizeSiteSettings(initialSettings)
  );
  const [playbackSpeed, setPlaybackSpeedState] = useState<PlaybackSpeed>(1.0);
  const [voiceGender, setVoiceGenderState] = useState<VoiceGender>('female');
  const [hydrated, setHydrated] = useState(false);
  const prevBrandNameRef = useRef<string>(initialSettings.site_name);

  useEffect(() => {
    let active = true;
    warmUpMandarinVoices();
    const savedSpeed = readLocalPlaybackSpeed();
    const savedVoice = readLocalVoiceGender();
    setPlaybackSpeedState(savedSpeed);
    setVoiceGenderState(savedVoice);
    setActiveBeijingTtsPreferences({
      playbackSpeed: savedSpeed,
      voiceGender: savedVoice,
    });

    const syncSettings = async () => {
      const local = readLocalSettings();
      const supabase = getBrowserSupabaseClient();

      if (supabase) {
        try {
          const { data, error } = await supabase
            .from('site_settings')
            .select('*')
            .limit(20);

          if (!active) return;

          if (!error && data && data.length > 0) {
            const rows = data as Array<Record<string, unknown>>;
            const rawRec =
              rows.find((r) => r.id === 'default') ??
              rows.find((r) => typeof r.site_name === 'string' && r.site_name.trim()) ??
              rows[0];
            const remote = normalizeSiteSettings(rawRec);
            const brandRow = rows.find(
              (r) => r.key === 'brand_name' && typeof r.value === 'string' && r.value.trim()
            );
            if (brandRow && typeof brandRow.value === 'string' && brandRow.value.trim()) {
              remote.site_name = brandRow.value.trim();
            }
            const heroImagesRow = rows.find((r) => r.key === 'hero_images');
            const resolvedHeroImages = heroImagesRow
              ? parseHeroImages(heroImagesRow.value)
              : 'hero_images' in rawRec
              ? remote.hero_images
              : local?.hero_images ?? remote.hero_images;
            const authorNote = extractAuthorNoteFromRows(rows);
            const merged: SiteSettings = {
              ...remote,
              hero_images: resolvedHeroImages,
              zalo_url:
                'zalo_url' in rawRec ? remote.zalo_url : local?.zalo_url ?? remote.zalo_url,
              facebook_url:
                'facebook_url' in rawRec
                  ? remote.facebook_url
                  : local?.facebook_url ?? remote.facebook_url,
              youtube_channel_url:
                'youtube_channel_url' in rawRec
                  ? remote.youtube_channel_url
                  : local?.youtube_channel_url ?? remote.youtube_channel_url,
              auth_enable_apple:
                'auth_enable_apple' in rawRec
                  ? remote.auth_enable_apple
                  : local?.auth_enable_apple ?? remote.auth_enable_apple,
              auth_enable_phone:
                'auth_enable_phone' in rawRec
                  ? remote.auth_enable_phone
                  : local?.auth_enable_phone ?? remote.auth_enable_phone,
              auth_enable_zalo:
                'auth_enable_zalo' in rawRec
                  ? remote.auth_enable_zalo
                  : local?.auth_enable_zalo ?? remote.auth_enable_zalo,
              author_note_title: authorNote.hasTitle
                ? authorNote.author_note_title
                : local?.author_note_title ?? remote.author_note_title,
              author_note_content: authorNote.hasContent
                ? authorNote.author_note_content
                : local?.author_note_content ?? remote.author_note_content,
              author_note_visible: authorNote.hasVisible
                ? authorNote.author_note_visible
                : local?.author_note_visible ?? remote.author_note_visible,
            };
            setSettings(merged);
            writeLocalSettings(merged);
            setHydrated(true);
            return;
          }
        } catch {
          // Fall through to localStorage fallback
        }
      }

      if (!active) return;
      if (local) {
        setSettings(local);
      }
      setHydrated(true);
    };

    void syncSettings();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (!root.dataset.vipTheme && !root.dataset.vipStudio) {
      root.classList.toggle('dark', settings.theme_mode === 'dark');
    }
    root.style.setProperty('--accent-seal', settings.primary_color);
    root.style.setProperty(
      '--accent-seal-hover',
      darkenHexColor(settings.primary_color, 0.16)
    );
  }, [settings.theme_mode, settings.primary_color]);

  useEffect(() => {
    const prevName = prevBrandNameRef.current || DEFAULT_SITE_SETTINGS.site_name;
    const nextName = settings.site_name || DEFAULT_SITE_SETTINGS.site_name;
    const currentTitle = document.title;

    if (currentTitle) {
      if (prevName !== nextName && currentTitle.includes(prevName)) {
        document.title = currentTitle.split(prevName).join(nextName);
      } else if (
        nextName !== DEFAULT_SITE_SETTINGS.site_name &&
        currentTitle.includes(DEFAULT_SITE_SETTINGS.site_name)
      ) {
        document.title = currentTitle
          .split(DEFAULT_SITE_SETTINGS.site_name)
          .join(nextName);
      } else if (pathname === '/' && !currentTitle.includes(nextName)) {
        document.title = `${nextName} – Học Tiếng Trung Chuẩn HSK & Tài Liệu`;
      }
    }

    prevBrandNameRef.current = nextName;
  }, [settings.site_name, pathname]);

  const setPlaybackSpeed = useCallback((speed: PlaybackSpeed) => {
    const normalized = normalizePlaybackSpeed(speed);
    setPlaybackSpeedState(normalized);
    writeLocalPlaybackSpeed(normalized);
    setActiveBeijingTtsPreferences({ playbackSpeed: normalized });
  }, []);

  const setVoiceGender = useCallback((voice: VoiceGender) => {
    const normalized = normalizeVoiceGender(voice);
    setVoiceGenderState(normalized);
    writeLocalVoiceGender(normalized);
    setActiveBeijingTtsPreferences({ voiceGender: normalized });
  }, []);

  const saveSettings = useCallback(
    async (nextInput: SiteSettings): Promise<SaveSiteSettingsResult> => {
      const normalized = normalizeSiteSettings(nextInput);
      setSettings(normalized);
      writeLocalSettings(normalized);

      const supabase = getBrowserSupabaseClient();
      if (!supabase) {
        return {
          ok: true,
          usedLocalFallback: true,
          missingTable: false,
          supabaseError: 'Chưa cấu hình kết nối Supabase.',
        };
      }

      try {
        const basePayload = {
          id: normalized.id || 'default',
          site_name: normalized.site_name,
          logo_url: normalized.logo_url,
          banner_url: normalized.banner_url,
          hero_slogan: normalized.hero_slogan,
          announcement_enabled: normalized.announcement_enabled,
          announcement_text: normalized.announcement_text,
          theme_mode: normalized.theme_mode,
          primary_color: normalized.primary_color,
          footer_text: normalized.footer_text,
        };
        const fullPayload = {
          ...basePayload,
          zalo_url: normalized.zalo_url,
          facebook_url: normalized.facebook_url,
          youtube_channel_url: normalized.youtube_channel_url,
          auth_enable_apple: normalized.auth_enable_apple,
          auth_enable_phone: normalized.auth_enable_phone,
          auth_enable_zalo: normalized.auth_enable_zalo,
        };

        const { error } = await supabase
          .from('site_settings')
          .upsert(fullPayload, { onConflict: 'id' });

        const syncBrandKeyRow = async () => {
          try {
            await supabase.from('site_settings').upsert(
              {
                id: 'brand_name',
                key: 'brand_name',
                value: normalized.site_name,
                site_name: normalized.site_name,
              },
              { onConflict: 'id' }
            );
          } catch {
            // Ignore if key/value columns do not exist yet; site_name on default row is saved
          }
        };

        if (error) {
          const msgLower = (error.message ?? '').toLowerCase();
          const missingOptionalCols =
            (error.code === '42703' || error.code === 'PGRST204') &&
            (msgLower.includes('zalo_url') ||
              msgLower.includes('facebook_url') ||
              msgLower.includes('youtube_channel_url') ||
              msgLower.includes('auth_enable_apple') ||
              msgLower.includes('auth_enable_phone') ||
              msgLower.includes('auth_enable_zalo'));

          if (missingOptionalCols) {
            const fallbackRes = await supabase
              .from('site_settings')
              .upsert(basePayload, { onConflict: 'id' });

            if (!fallbackRes.error) {
              await syncBrandKeyRow();
              return {
                ok: true,
                usedLocalFallback: false,
                missingTable: false,
                supabaseError: null,
              };
            }
          }

          return {
            ok: true,
            usedLocalFallback: true,
            missingTable: isMissingTableError(error),
            supabaseError: error.message,
          };
        }

        await syncBrandKeyRow();

        return {
          ok: true,
          usedLocalFallback: false,
          missingTable: false,
          supabaseError: null,
        };
      } catch (err) {
        return {
          ok: true,
          usedLocalFallback: true,
          missingTable: false,
          supabaseError: err instanceof Error ? err.message : 'Lỗi kết nối Supabase.',
        };
      }
    },
    []
  );

  const saveBrandName = useCallback(
    async (brandName: string): Promise<SaveSiteSettingsResult> => {
      const cleaned = brandName.trim() || DEFAULT_SITE_SETTINGS.site_name;
      return saveSettings({
        ...settings,
        site_name: cleaned,
      });
    },
    [saveSettings, settings]
  );

  const saveHeroImages = useCallback(
    async (urls: string[]): Promise<SaveSiteSettingsResult> => {
      const cleanUrls = parseHeroImages(urls);
      const nextSettings: SiteSettings = {
        ...settings,
        hero_images: cleanUrls,
      };
      setSettings(nextSettings);
      writeLocalSettings(nextSettings);

      const supabase = getBrowserSupabaseClient();
      if (!supabase) {
        return {
          ok: true,
          usedLocalFallback: true,
          missingTable: false,
          supabaseError: 'Chưa cấu hình kết nối Supabase.',
        };
      }

      try {
        const { error } = await supabase.from('site_settings').upsert(
          {
            id: 'hero_images',
            key: 'hero_images',
            value: JSON.stringify(cleanUrls),
            site_name: nextSettings.site_name || DEFAULT_SITE_SETTINGS.site_name,
          },
          { onConflict: 'id' }
        );

        if (error) {
          return {
            ok: true,
            usedLocalFallback: true,
            missingTable: isMissingTableError(error),
            supabaseError: error.message,
          };
        }

        return {
          ok: true,
          usedLocalFallback: false,
          missingTable: false,
          supabaseError: null,
        };
      } catch (err) {
        return {
          ok: true,
          usedLocalFallback: true,
          missingTable: false,
          supabaseError: err instanceof Error ? err.message : 'Lỗi kết nối Supabase.',
        };
      }
    },
    [settings]
  );

  const saveAuthorNote = useCallback(
    async (note: AuthorNoteInput): Promise<SaveSiteSettingsResult> => {
      const cleanTitle =
        note.author_note_title.trim() || DEFAULT_SITE_SETTINGS.author_note_title;
      const cleanContent = note.author_note_content.replace(/\r\n/g, '\n');
      const visible = Boolean(note.author_note_visible);

      const nextSettings: SiteSettings = {
        ...settings,
        author_note_title: cleanTitle,
        author_note_content: cleanContent,
        author_note_visible: visible,
      };
      setSettings(nextSettings);
      writeLocalSettings(nextSettings);

      const supabase = getBrowserSupabaseClient();
      if (!supabase) {
        return {
          ok: true,
          usedLocalFallback: true,
          missingTable: false,
          supabaseError: 'Chưa cấu hình kết nối Supabase.',
        };
      }

      try {
        const baseAuthorPayload = {
          id: 1,
          author_note_title: cleanTitle,
          author_note_content: cleanContent,
          author_note_visible: visible,
        };

        let { error } = await supabase
          .from('site_settings')
          .upsert(baseAuthorPayload, { onConflict: 'id' });

        if (error) {
          const msgLower = (error.message ?? '').toLowerCase();
          if (
            error.code === '23502' ||
            msgLower.includes('null value') ||
            msgLower.includes('site_name')
          ) {
            const retryRes = await supabase.from('site_settings').upsert(
              {
                ...baseAuthorPayload,
                site_name: nextSettings.site_name || DEFAULT_SITE_SETTINGS.site_name,
              },
              { onConflict: 'id' }
            );
            error = retryRes.error;
          }
        }

        if (error) {
          return {
            ok: true,
            usedLocalFallback: true,
            missingTable: isMissingTableError(error),
            supabaseError: error.message,
          };
        }

        return {
          ok: true,
          usedLocalFallback: false,
          missingTable: false,
          supabaseError: null,
        };
      } catch (err) {
        return {
          ok: true,
          usedLocalFallback: true,
          missingTable: false,
          supabaseError: err instanceof Error ? err.message : 'Lỗi kết nối Supabase.',
        };
      }
    },
    [settings]
  );

  const resetSettings = useCallback(async () => {
    return saveSettings({ ...DEFAULT_SITE_SETTINGS });
  }, [saveSettings]);

  return (
    <SiteSettingsContext.Provider
      value={{
        settings,
        hydrated,
        playbackSpeed,
        setPlaybackSpeed,
        voiceGender,
        setVoiceGender,
        saveSettings,
        saveBrandName,
        saveHeroImages,
        saveAuthorNote,
        resetSettings,
      }}
    >
      {children}
    </SiteSettingsContext.Provider>
  );
}

export function useSiteSettings() {
  return useContext(SiteSettingsContext);
}
