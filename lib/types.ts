export interface VocabItem {
  hanzi: string;
  pinyin: string;
  meaning: string;
  image_url?: string;
  audio_url?: string;
}

export interface Lesson {
  id: string;
  slug: string;
  title: string;
  hsk_level: number | string;
  summary: string | null;
  content_markdown: string | null;
  vocab_list: VocabItem[] | null;
  is_published: boolean;
  youtube_url?: string | null;
}

export type UserRole = 'student' | 'admin';

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  cover_id?: string | null;
  role: UserRole;
}

export interface StudyDocument {
  id: string;
  title: string;
  description: string | null;
  hsk_level: number | string | null;
  file_path: string;
  file_type: string;
  requires_login: boolean;
}

export interface SiteReview {
  id: string;
  user_id: string | null;
  reviewer_name: string;
  rating: number;
  comment: string;
  is_featured: boolean;
  created_at: string;
}

export function normalizeSiteReview(raw: Record<string, unknown>): SiteReview | null {
  const id = typeof raw.id === 'string' ? raw.id : String(raw.id ?? '');
  if (!id) return null;
  const reviewerName =
    typeof raw.reviewer_name === 'string'
      ? raw.reviewer_name
      : typeof raw.author_name === 'string'
      ? raw.author_name
      : typeof raw.name === 'string'
      ? raw.name
      : 'Học viên';
  const commentText =
    typeof raw.comment === 'string'
      ? raw.comment
      : typeof raw.content === 'string'
      ? raw.content
      : '';
  const rawRating = Number(raw.rating);
  const rating = Number.isFinite(rawRating)
    ? Math.min(5, Math.max(1, Math.round(rawRating)))
    : 5;

  return {
    id,
    user_id: typeof raw.user_id === 'string' && raw.user_id.trim() ? raw.user_id.trim() : null,
    reviewer_name: reviewerName.trim() || 'Học viên',
    rating,
    comment: commentText.trim(),
    is_featured: Boolean(raw.is_featured),
    created_at: typeof raw.created_at === 'string' ? raw.created_at : new Date().toISOString(),
  };
}

export type CommunityTopic = 'Thảo luận' | 'Mẹo nhớ chữ Hán' | 'Hỏi đáp bài tập';

export const COMMUNITY_TOPICS: readonly CommunityTopic[] = [
  'Thảo luận',
  'Mẹo nhớ chữ Hán',
  'Hỏi đáp bài tập',
];

export interface ChatMessage {
  id: string;
  user_id: string | null;
  sender_name: string;
  message: string;
  is_admin: boolean;
  is_pinned: boolean;
  created_at: string;
}

export function normalizeChatMessage(raw: Record<string, unknown>): ChatMessage | null {
  const id = typeof raw.id === 'string' ? raw.id : String(raw.id ?? '');
  if (!id) return null;
  const sender =
    typeof raw.sender_name === 'string' && raw.sender_name.trim()
      ? raw.sender_name.trim()
      : 'Học viên';
  const msg = typeof raw.message === 'string' ? raw.message.trim() : '';
  if (!msg) return null;
  return {
    id,
    user_id: typeof raw.user_id === 'string' && raw.user_id.trim() ? raw.user_id.trim() : null,
    sender_name: sender,
    message: msg,
    is_admin: Boolean(raw.is_admin),
    is_pinned: Boolean(raw.is_pinned),
    created_at: typeof raw.created_at === 'string' ? raw.created_at : new Date().toISOString(),
  };
}

export interface CommunityPost {
  id: string;
  user_id: string | null;
  author_name: string;
  topic: CommunityTopic;
  title: string;
  content: string;
  likes_count: number;
  is_admin: boolean;
  created_at: string;
}

export function normalizeCommunityTopic(raw: unknown): CommunityTopic {
  if (raw === 'Mẹo nhớ chữ Hán') return 'Mẹo nhớ chữ Hán';
  if (raw === 'Hỏi đáp bài tập') return 'Hỏi đáp bài tập';
  return 'Thảo luận';
}

export function normalizeCommunityPost(raw: Record<string, unknown>): CommunityPost | null {
  const id = typeof raw.id === 'string' ? raw.id : String(raw.id ?? '');
  if (!id) return null;
  const author =
    typeof raw.author_name === 'string' && raw.author_name.trim()
      ? raw.author_name.trim()
      : 'Học viên';
  const content = typeof raw.content === 'string' ? raw.content.trim() : '';
  if (!content) return null;
  const likesNum = Number(raw.likes_count);
  return {
    id,
    user_id: typeof raw.user_id === 'string' && raw.user_id.trim() ? raw.user_id.trim() : null,
    author_name: author,
    topic: normalizeCommunityTopic(raw.topic),
    title: typeof raw.title === 'string' ? raw.title.trim() : '',
    content,
    likes_count: Number.isFinite(likesNum) && likesNum >= 0 ? Math.floor(likesNum) : 0,
    is_admin: Boolean(raw.is_admin),
    created_at: typeof raw.created_at === 'string' ? raw.created_at : new Date().toISOString(),
  };
}

export type ThemeMode = 'light' | 'dark';

export const DEFAULT_HERO_IMAGES: readonly string[] = [
  '/images/chinese-study-desk.jpg',
  '/images/hero-calligraphy-brush.jpg',
  '/images/hero-hanzi-scroll.jpg',
  '/images/hero-scholar-library.jpg',
] as const;

export interface SiteSettings {
  id: string;
  site_name: string;
  logo_url: string | null;
  banner_url: string | null;
  hero_images: string[];
  hero_slogan: string;
  announcement_enabled: boolean;
  announcement_text: string;
  theme_mode: ThemeMode;
  primary_color: string;
  footer_text: string;
  zalo_url: string | null;
  facebook_url: string | null;
  youtube_channel_url: string | null;
  auth_enable_apple: boolean;
  auth_enable_phone: boolean;
  auth_enable_zalo: boolean;
  author_note_title: string;
  author_note_content: string;
  author_note_visible: boolean;
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  id: 'default',
  site_name: 'Hán Ngữ Studio',
  logo_url: null,
  banner_url: '/images/chinese-study-desk.jpg',
  hero_images: [],
  hero_slogan: 'Lộ Trình Tiếng Trung Thực Chiến Từ Số 0 → Vững HSK 1 (3.0)',
  announcement_enabled: false,
  announcement_text: '',
  theme_mode: 'light',
  primary_color: '#0F294A',
  footer_text: 'Trang web được tạo bởi Trương Đức Kỳ Anh (张德棋英)',
  zalo_url: null,
  facebook_url: null,
  youtube_channel_url: null,
  auth_enable_apple: false,
  auth_enable_phone: false,
  auth_enable_zalo: false,
  author_note_title: 'Lời nói của tác giả',
  author_note_content: '',
  author_note_visible: false,
};

export type VoiceGender = 'female' | 'male';

export const VOICE_GENDER_OPTIONS: ReadonlyArray<{
  value: VoiceGender;
  label: string;
  shortLabel: string;
  neuralVoice: string;
}> = [
  {
    value: 'female',
    label: 'Nữ Bắc Kinh',
    shortLabel: 'Nữ',
    neuralVoice: 'zh-CN-XiaoxiaoNeural',
  },
  {
    value: 'male',
    label: 'Nam Bắc Kinh',
    shortLabel: 'Nam',
    neuralVoice: 'zh-CN-YunxiNeural',
  },
];

export function normalizeVoiceGender(raw: unknown): VoiceGender {
  return raw === 'male' ? 'male' : 'female';
}

export type PlaybackSpeed = 0.5 | 0.75 | 1.0 | 1.25;

export const PLAYBACK_SPEED_OPTIONS: ReadonlyArray<{
  value: PlaybackSpeed;
  shortLabel: string;
  label: string;
}> = [
  { value: 0.5, shortLabel: '0.5x', label: 'Chậm' },
  { value: 0.75, shortLabel: '0.75x', label: 'Vừa' },
  { value: 1.0, shortLabel: '1.0x', label: 'Chuẩn' },
  { value: 1.25, shortLabel: '1.25x', label: 'Nhanh' },
];

export function normalizePlaybackSpeed(raw: unknown): PlaybackSpeed {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (num === 0.5) return 0.5;
  if (num === 0.75 || num === 0.7) return 0.75;
  if (num === 1.25 || num === 1.2) return 1.25;
  return 1.0;
}

export function normalizeHskLevel(level: number | string | null | undefined): number | null {
  if (level === null || level === undefined) return null;
  if (typeof level === 'number' && Number.isFinite(level)) {
    return level;
  }
  const match = String(level).match(/\d+/);
  if (!match) return null;
  const parsed = Number.parseInt(match[0], 10);
  return Number.isFinite(parsed) ? parsed : null;
}

export const HSK_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

export function formatHskLabel(level: number | string | null | undefined): string {
  const num = normalizeHskLevel(level);
  return num ? `HSK ${num}` : 'Tổng hợp';
}

export function formatHskOptionLabel(level: number): string {
  return level >= 7 ? `HSK ${level} (Cao cấp)` : `HSK ${level}`;
}

export function sanitizeMediaUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function sanitizeAvatarUrl(raw: unknown): string | undefined {
  const std = sanitizeMediaUrl(raw);
  if (std) return std;
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (/^data:image\/(webp|jpeg|jpg|png);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

export function sanitizeHeroImageUrl(raw: unknown): string | undefined {
  return sanitizeAvatarUrl(raw);
}

export function parseHeroImages(raw: unknown): string[] {
  let list: unknown[] = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (Array.isArray(parsed)) {
        list = parsed;
      }
    } catch {
      return [];
    }
  } else {
    return [];
  }

  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of list) {
    const clean = sanitizeHeroImageUrl(item);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    result.push(clean);
    if (result.length >= 24) break;
  }
  return result;
}

export function resolveActiveHeroImages(customImages: string[] | null | undefined): string[] {
  const cleaned = parseHeroImages(customImages ?? []);
  return cleaned.length > 0 ? cleaned : [...DEFAULT_HERO_IMAGES];
}

export function extractYouTubeVideoId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(withProtocol);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  let candidateId: string | null = null;

  if (host === 'youtu.be') {
    const seg = parsed.pathname.split('/').filter(Boolean)[0] ?? '';
    candidateId = seg;
  } else if (
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'music.youtube.com' ||
    host === 'youtube-nocookie.com'
  ) {
    const segments = parsed.pathname.split('/').filter(Boolean);
    if (segments[0] === 'shorts' || segments[0] === 'embed' || segments[0] === 'live' || segments[0] === 'v') {
      candidateId = segments[1] ?? '';
    } else if (parsed.searchParams.get('v')) {
      candidateId = parsed.searchParams.get('v');
    }
  } else {
    return null;
  }

  if (!candidateId) return null;
  const cleanId = candidateId.trim();
  return /^[A-Za-z0-9_-]{11}$/.test(cleanId) ? cleanId : null;
}

export function getYouTubeEmbedUrl(raw: unknown): string | null {
  const videoId = extractYouTubeVideoId(raw);
  if (!videoId) return null;
  return `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&playsinline=1`;
}

export interface FlashcardRecord {
  id: string;
  hanzi: string;
  pinyin: string;
  han_viet: string;
  meaning: string;
  example_sentence: string;
  example_pinyin: string;
  example_meaning: string;
  hsk_level: number;
  source?: 'default' | 'supabase';
  created_at?: string;
}

export type HskQuestionType = 'listening' | 'vocab' | 'grammar';

export interface HskQuestionRecord {
  id: string;
  hsk_level: number;
  question_type: HskQuestionType;
  question_text: string;
  audio_text: string | null;
  audio_pinyin?: string | null;
  audio_meaning?: string | null;
  options: string[];
  correct_answer: string;
  explanation: string;
  source?: 'default' | 'supabase';
  created_at?: string;
}

export interface YouTubeLessonRecord {
  id: string;
  title: string;
  youtube_url: string;
  hsk_level: number;
  description: string;
  source?: 'default' | 'supabase';
  created_at?: string;
}

export function normalizeFlashcardRecord(raw: Record<string, unknown>): FlashcardRecord | null {
  const hanziRaw =
    typeof raw.hanzi === 'string'
      ? raw.hanzi
      : typeof raw.word === 'string'
      ? raw.word
      : '';
  const hanzi = hanziRaw.trim();
  const meaningRaw =
    typeof raw.meaning === 'string'
      ? raw.meaning
      : typeof raw.vietnamese === 'string'
      ? raw.vietnamese
      : typeof raw.definition === 'string'
      ? raw.definition
      : '';
  const meaning = meaningRaw.trim();
  const rawId =
    typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim()
      : raw.id !== null && raw.id !== undefined
      ? String(raw.id).trim()
      : '';
  const id = rawId || (hanzi ? `sb-fc-${hanzi}` : '');
  if (!id || !hanzi) return null;

  const lvl = normalizeHskLevel(raw.hsk_level as number | string | null | undefined) ?? 1;
  return {
    id,
    hanzi,
    pinyin: typeof raw.pinyin === 'string' ? raw.pinyin.trim() : '',
    han_viet: typeof raw.han_viet === 'string' ? raw.han_viet.trim() : '',
    meaning: meaning || (typeof raw.pinyin === 'string' ? raw.pinyin.trim() : hanzi),
    example_sentence:
      typeof raw.example_sentence === 'string' ? raw.example_sentence.trim() : '',
    example_pinyin:
      typeof raw.example_pinyin === 'string' ? raw.example_pinyin.trim() : '',
    example_meaning:
      typeof raw.example_meaning === 'string' ? raw.example_meaning.trim() : '',
    hsk_level: Math.max(1, Math.min(9, lvl)),
    source: 'supabase',
    created_at: typeof raw.created_at === 'string' ? raw.created_at : undefined,
  };
}

export function normalizeHskQuestionType(raw: unknown): HskQuestionType {
  const normalized = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (normalized === 'listening' || normalized.includes('nghe')) return 'listening';
  if (
    normalized === 'grammar' ||
    normalized.includes('ngữ pháp') ||
    normalized.includes('ngu phap') ||
    normalized.includes('sắp xếp')
  ) {
    return 'grammar';
  }
  return 'vocab';
}

export function normalizeHskQuestionRecord(
  raw: Record<string, unknown>
): HskQuestionRecord | null {
  const questionTextRaw =
    typeof raw.question_text === 'string'
      ? raw.question_text
      : typeof raw.question === 'string'
      ? raw.question
      : '';
  const questionText = questionTextRaw.trim();
  const rawId =
    typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim()
      : raw.id !== null && raw.id !== undefined
      ? String(raw.id).trim()
      : '';
  const id = rawId || (questionText ? `sb-hq-${questionText.slice(0, 32)}` : '');

  let rawOptions: unknown[] = [];
  if (Array.isArray(raw.options)) {
    rawOptions = raw.options;
  } else if (typeof raw.options === 'string') {
    const trimmedOpts = raw.options.trim();
    if (trimmedOpts) {
      try {
        const parsed = JSON.parse(trimmedOpts) as unknown;
        if (Array.isArray(parsed)) {
          rawOptions = parsed;
        } else {
          rawOptions = trimmedOpts.split(/\r?\n|\|/).map((s) => s.trim());
        }
      } catch {
        rawOptions = trimmedOpts.split(/\r?\n|\|/).map((s) => s.trim());
      }
    }
  }

  const cleanOptions = rawOptions
    .map((opt) => (typeof opt === 'string' ? opt.trim() : String(opt ?? '').trim()))
    .filter(Boolean);

  if (!id || !questionText || cleanOptions.length < 2) return null;

  const normalizedOptions =
    cleanOptions.length >= 4 ? cleanOptions.slice(0, 4) : cleanOptions;

  let resolvedCorrect = '';
  const rawCorrectAnswer =
    typeof raw.correct_answer === 'string' ? raw.correct_answer.trim() : '';

  if (rawCorrectAnswer && normalizedOptions.includes(rawCorrectAnswer)) {
    resolvedCorrect = rawCorrectAnswer;
  } else if (
    raw.correct_index !== undefined &&
    raw.correct_index !== null &&
    String(raw.correct_index).trim() !== ''
  ) {
    const idx =
      typeof raw.correct_index === 'number'
        ? raw.correct_index
        : Number.parseInt(String(raw.correct_index).trim(), 10);
    if (Number.isFinite(idx) && idx >= 0 && idx < normalizedOptions.length) {
      resolvedCorrect = normalizedOptions[idx];
    }
  } else if (rawCorrectAnswer) {
    const letterIdx = ['A', 'B', 'C', 'D'].indexOf(rawCorrectAnswer.toUpperCase());
    if (letterIdx >= 0 && letterIdx < normalizedOptions.length) {
      resolvedCorrect = normalizedOptions[letterIdx];
    } else {
      resolvedCorrect = rawCorrectAnswer;
    }
  }

  if (!resolvedCorrect) {
    resolvedCorrect = normalizedOptions[0];
  }

  const lvl = normalizeHskLevel(raw.hsk_level as number | string | null | undefined) ?? 1;

  return {
    id,
    hsk_level: Math.max(1, Math.min(9, lvl)),
    question_type: normalizeHskQuestionType(raw.question_type),
    question_text: questionText,
    audio_text:
      typeof raw.audio_text === 'string' && raw.audio_text.trim()
        ? raw.audio_text.trim()
        : null,
    audio_pinyin:
      typeof raw.audio_pinyin === 'string' && raw.audio_pinyin.trim()
        ? raw.audio_pinyin.trim()
        : null,
    audio_meaning:
      typeof raw.audio_meaning === 'string' && raw.audio_meaning.trim()
        ? raw.audio_meaning.trim()
        : null,
    options: normalizedOptions,
    correct_answer: resolvedCorrect,
    explanation: typeof raw.explanation === 'string' ? raw.explanation.trim() : '',
    source: 'supabase',
    created_at: typeof raw.created_at === 'string' ? raw.created_at : undefined,
  };
}

export function normalizeYouTubeLessonRecord(
  raw: Record<string, unknown>
): YouTubeLessonRecord | null {
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : String(raw.id ?? '');
  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  const youtubeUrl = typeof raw.youtube_url === 'string' ? raw.youtube_url.trim() : '';
  if (!id || !title || !extractYouTubeVideoId(youtubeUrl)) return null;
  const lvl = normalizeHskLevel(raw.hsk_level as number | string | null | undefined) ?? 0;

  return {
    id,
    title,
    youtube_url: youtubeUrl,
    hsk_level: Math.max(0, Math.min(9, lvl)),
    description: typeof raw.description === 'string' ? raw.description.trim() : '',
    source: 'supabase',
    created_at: typeof raw.created_at === 'string' ? raw.created_at : undefined,
  };
}

export function normalizeVocabList(raw: unknown): VocabItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    .map((item) => {
      const hanziRaw = typeof item.hanzi === 'string' ? item.hanzi : typeof item.word === 'string' ? item.word : '';
      const image_url = sanitizeMediaUrl(item.image_url);
      const audio_url = sanitizeMediaUrl(item.audio_url);
      const entry: VocabItem = {
        hanzi: hanziRaw.trim(),
        pinyin: typeof item.pinyin === 'string' ? item.pinyin.trim() : '',
        meaning: typeof item.meaning === 'string' ? item.meaning.trim() : '',
      };
      if (image_url) entry.image_url = image_url;
      if (audio_url) entry.audio_url = audio_url;
      return entry;
    })
    .filter((item) => item.hanzi.length > 0 || item.pinyin.length > 0 || item.meaning.length > 0);
}

export function slugifyVietnamese(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function getSiteUrl(): string {
  const candidates = [
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.APP_URL,
  ];

  for (const candidate of candidates) {
    const trimmed = candidate?.trim();
    if (!trimmed) continue;
    const withProtocol = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : trimmed.includes('.') && !/\s/.test(trimmed)
      ? `https://${trimmed}`
      : '';
    if (!withProtocol) continue;
    try {
      const parsed = new URL(withProtocol);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.origin;
      }
    } catch {
      // Ignore malformed candidate and try next fallback
    }
  }

  return 'http://localhost:3000';
}

export type UserFlashcardStatus = 'mastered' | 'review';

export interface UserFlashcardProgressRecord {
  user_id: string;
  hanzi: string;
  status: UserFlashcardStatus;
  updated_at?: string;
}

export function normalizeUserFlashcardProgress(
  raw: Record<string, unknown>
): UserFlashcardProgressRecord | null {
  const userId = typeof raw.user_id === 'string' ? raw.user_id.trim() : '';
  const hanzi = typeof raw.hanzi === 'string' ? raw.hanzi.trim() : '';
  const status = raw.status === 'mastered' ? 'mastered' : raw.status === 'review' ? 'review' : null;
  if (!hanzi || !status) return null;
  return {
    user_id: userId,
    hanzi,
    status,
    updated_at: typeof raw.updated_at === 'string' ? raw.updated_at : undefined,
  };
}

export type StudyHistoryActivityType = 'hsk_mock' | 'pronunciation';

export interface StudyHistoryDetails {
  correctCount?: number;
  totalQuestions?: number;
  nearCount?: number;
  wrongCount?: number;
  totalCharacters?: number;
  passed?: boolean;
  percent?: number;
}

export interface UserStudyHistoryRecord {
  id: string;
  user_id: string;
  activity_type: StudyHistoryActivityType;
  level_or_topic: string;
  score: number;
  total_score: number;
  details: StudyHistoryDetails | null;
  created_at: string;
}

export function normalizeUserStudyHistoryRecord(
  raw: Record<string, unknown>
): UserStudyHistoryRecord | null {
  const rawId =
    typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim()
      : raw.id !== null && raw.id !== undefined
      ? String(raw.id).trim()
      : '';
  const activityRaw =
    typeof raw.activity_type === 'string' ? raw.activity_type.trim().toLowerCase() : '';
  const activity_type: StudyHistoryActivityType =
    activityRaw === 'pronunciation' ? 'pronunciation' : 'hsk_mock';
  const levelOrTopic =
    typeof raw.level_or_topic === 'string' && raw.level_or_topic.trim()
      ? raw.level_or_topic.trim()
      : activity_type === 'hsk_mock'
      ? 'Thi thử HSK'
      : 'Luyện phát âm AI';

  const scoreNum = Number(raw.score);
  const totalScoreNum = Number(raw.total_score);
  const score = Number.isFinite(scoreNum) ? Math.max(0, scoreNum) : 0;
  const total_score =
    Number.isFinite(totalScoreNum) && totalScoreNum > 0
      ? totalScoreNum
      : activity_type === 'hsk_mock'
      ? 300
      : 100;

  let details: StudyHistoryDetails | null = null;
  let rawDetailsObj: Record<string, unknown> | null = null;
  if (raw.details && typeof raw.details === 'object' && !Array.isArray(raw.details)) {
    rawDetailsObj = raw.details as Record<string, unknown>;
  } else if (typeof raw.details === 'string' && raw.details.trim()) {
    try {
      const parsed = JSON.parse(raw.details) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        rawDetailsObj = parsed as Record<string, unknown>;
      }
    } catch {
      rawDetailsObj = null;
    }
  }

  if (rawDetailsObj) {
    details = {
      correctCount: Number.isFinite(Number(rawDetailsObj.correctCount))
        ? Number(rawDetailsObj.correctCount)
        : undefined,
      totalQuestions: Number.isFinite(Number(rawDetailsObj.totalQuestions))
        ? Number(rawDetailsObj.totalQuestions)
        : undefined,
      nearCount: Number.isFinite(Number(rawDetailsObj.nearCount))
        ? Number(rawDetailsObj.nearCount)
        : undefined,
      wrongCount: Number.isFinite(Number(rawDetailsObj.wrongCount))
        ? Number(rawDetailsObj.wrongCount)
        : undefined,
      totalCharacters: Number.isFinite(Number(rawDetailsObj.totalCharacters))
        ? Number(rawDetailsObj.totalCharacters)
        : undefined,
      passed:
        typeof rawDetailsObj.passed === 'boolean' ? rawDetailsObj.passed : undefined,
      percent: Number.isFinite(Number(rawDetailsObj.percent))
        ? Number(rawDetailsObj.percent)
        : undefined,
    };
  }

  return {
    id: rawId || `${activity_type}-${String(raw.created_at ?? Date.now())}`,
    user_id: typeof raw.user_id === 'string' ? raw.user_id.trim() : '',
    activity_type,
    level_or_topic: levelOrTopic,
    score,
    total_score,
    details,
    created_at:
      typeof raw.created_at === 'string' && raw.created_at.trim()
        ? raw.created_at
        : new Date().toISOString(),
  };
}

export type StudyMaterialCategory =
  | 'Giáo trình PDF'
  | 'File nghe MP3'
  | 'Đề thi & Tài liệu HSK';

export const STUDY_MATERIAL_CATEGORIES: readonly StudyMaterialCategory[] = [
  'Giáo trình PDF',
  'File nghe MP3',
  'Đề thi & Tài liệu HSK',
];

export type StudyMaterialFormat = 'pdf' | 'mp3' | 'link';

export interface StudyMaterialRecord {
  id: string;
  title: string;
  description: string;
  category: StudyMaterialCategory;
  file_format: StudyMaterialFormat;
  hsk_level: number;
  file_url: string;
  require_login: boolean;
  download_count: number;
  created_at: string;
}

export function normalizeStudyMaterialCategory(
  raw: unknown,
  formatFallback?: StudyMaterialFormat
): StudyMaterialCategory {
  const s = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (s.includes('mp3') || s.includes('nghe') || s.includes('audio')) {
    return 'File nghe MP3';
  }
  if (s.includes('đề') || s.includes('de thi') || s.includes('hsk') || s.includes('exam')) {
    return 'Đề thi & Tài liệu HSK';
  }
  if (s.includes('giáo trình') || s.includes('giao trinh') || s.includes('pdf')) {
    return 'Giáo trình PDF';
  }
  if (formatFallback === 'mp3') return 'File nghe MP3';
  if (formatFallback === 'link') return 'Đề thi & Tài liệu HSK';
  return 'Giáo trình PDF';
}

export function normalizeStudyMaterialFormat(
  raw: unknown,
  urlHint?: string
): StudyMaterialFormat {
  const s = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (s === 'mp3' || s.includes('audio')) return 'mp3';
  if (s === 'link' || s.includes('drive') || s.includes('url')) return 'link';
  if (s === 'pdf') return 'pdf';
  const u = (urlHint || '').toLowerCase();
  if (u.endsWith('.mp3') || u.includes('.mp3?')) return 'mp3';
  if (u.includes('drive.google.com') || (u && !u.endsWith('.pdf'))) return 'link';
  return 'pdf';
}

export function normalizeStudyMaterialRecord(
  raw: Record<string, unknown>
): StudyMaterialRecord | null {
  const rawId =
    typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim()
      : raw.id !== null && raw.id !== undefined
      ? String(raw.id).trim()
      : '';
  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  const rawUrl =
    typeof raw.file_url === 'string'
      ? raw.file_url.trim()
      : typeof raw.url === 'string'
      ? raw.url.trim()
      : typeof raw.file_path === 'string'
      ? raw.file_path.trim()
      : '';
  const safeUrl = sanitizeMediaUrl(rawUrl) ?? '';

  if (!rawId || !title || !safeUrl) return null;

  const format = normalizeStudyMaterialFormat(
    raw.file_format ?? raw.format ?? raw.file_type,
    safeUrl
  );
  const category = normalizeStudyMaterialCategory(
    raw.category ?? raw.material_type ?? raw.type,
    format
  );
  const lvl = normalizeHskLevel(raw.hsk_level as number | string | null | undefined) ?? 1;
  const rawDownloads = Number(
    raw.download_count ?? raw.downloads_count ?? raw.downloads ?? 0
  );
  const downloadCount =
    Number.isFinite(rawDownloads) && rawDownloads >= 0 ? Math.floor(rawDownloads) : 0;

  const requireLogin =
    typeof raw.require_login === 'boolean'
      ? raw.require_login
      : typeof raw.requires_login === 'boolean'
      ? raw.requires_login
      : false;

  return {
    id: rawId,
    title,
    description: typeof raw.description === 'string' ? raw.description.trim() : '',
    category,
    file_format: format,
    hsk_level: Math.max(1, Math.min(6, lvl)),
    file_url: safeUrl,
    require_login: requireLogin,
    download_count: downloadCount,
    created_at:
      typeof raw.created_at === 'string' && raw.created_at.trim()
        ? raw.created_at
        : new Date().toISOString(),
  };
}

export type PracticalDialogueTopic =
  | 'Sân bay & Hải quan'
  | 'Nhà hàng & Ẩm thực'
  | 'Mua sắm & Mặc cả'
  | 'Công sở & Công việc'
  | 'Du lịch & Khách sạn';

export const PRACTICAL_DIALOGUE_TOPICS: readonly PracticalDialogueTopic[] = [
  'Sân bay & Hải quan',
  'Nhà hàng & Ẩm thực',
  'Mua sắm & Mặc cả',
  'Công sở & Công việc',
  'Du lịch & Khách sạn',
];

export interface PracticalDialogueRecord {
  id: string;
  topic: PracticalDialogueTopic;
  hanzi: string;
  pinyin: string;
  han_viet: string;
  meaning: string;
  context_note: string;
  source?: 'default' | 'supabase';
  created_at?: string;
}

export function normalizePracticalDialogueTopic(raw: unknown): PracticalDialogueTopic {
  const s = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (s.includes('sân bay') || s.includes('san bay') || s.includes('hải quan')) {
    return 'Sân bay & Hải quan';
  }
  if (s.includes('nhà hàng') || s.includes('nha hang') || s.includes('ẩm thực')) {
    return 'Nhà hàng & Ẩm thực';
  }
  if (s.includes('mua sắm') || s.includes('mua sam') || s.includes('mặc cả')) {
    return 'Mua sắm & Mặc cả';
  }
  if (s.includes('công sở') || s.includes('cong so') || s.includes('công việc')) {
    return 'Công sở & Công việc';
  }
  if (s.includes('du lịch') || s.includes('du lich') || s.includes('khách sạn')) {
    return 'Du lịch & Khách sạn';
  }
  return 'Sân bay & Hải quan';
}

export function normalizePracticalDialogueRecord(
  raw: Record<string, unknown>
): PracticalDialogueRecord | null {
  const rawId =
    typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim()
      : raw.id !== null && raw.id !== undefined
      ? String(raw.id).trim()
      : '';
  const hanzi = typeof raw.hanzi === 'string' ? raw.hanzi.trim() : '';
  const meaningRaw =
    typeof raw.meaning === 'string'
      ? raw.meaning
      : typeof raw.vietnamese === 'string'
      ? raw.vietnamese
      : '';
  const meaning = meaningRaw.trim();
  if (!rawId || !hanzi || !meaning) return null;

  const contextRaw =
    typeof raw.context_note === 'string'
      ? raw.context_note
      : typeof raw.note === 'string'
      ? raw.note
      : typeof raw.context === 'string'
      ? raw.context
      : '';

  return {
    id: rawId,
    topic: normalizePracticalDialogueTopic(raw.topic ?? raw.category),
    hanzi,
    pinyin: typeof raw.pinyin === 'string' ? raw.pinyin.trim() : '',
    han_viet: typeof raw.han_viet === 'string' ? raw.han_viet.trim() : '',
    meaning,
    context_note: contextRaw.trim(),
    source: 'supabase',
    created_at: typeof raw.created_at === 'string' ? raw.created_at : undefined,
  };
}


