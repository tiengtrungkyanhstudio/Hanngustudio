import { createServerSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import type { Lesson } from '@/lib/types';
import { LessonExplorer } from '@/components/LessonExplorer';

export const dynamic = 'force-dynamic';

const BASE_LESSON_COLUMNS =
  'id, slug, title, hsk_level, summary, content_markdown, vocab_list, is_published';
const FULL_LESSON_COLUMNS = `${BASE_LESSON_COLUMNS}, youtube_url`;

function isMissingYoutubeColError(
  err: { code?: string | null; message?: string | null; details?: string | null } | null | undefined
): boolean {
  if (!err) return false;
  const text = `${err.message ?? ''} ${err.details ?? ''}`.toLowerCase();
  if (err.code === '42703' || err.code === 'PGRST204') {
    return !text || text.includes('youtube_url');
  }
  return text.includes('youtube_url');
}

export default async function HomePage() {
  const configured = isSupabaseConfigured();
  let lessons: Lesson[] = [];
  let loadError: string | null = null;

  if (configured) {
    const supabase = createServerSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase
        .from('lessons')
        .select(FULL_LESSON_COLUMNS)
        .eq('is_published', true)
        .order('hsk_level', { ascending: true })
        .order('title', { ascending: true });

      if (error && isMissingYoutubeColError(error)) {
        const fallbackRes = await supabase
          .from('lessons')
          .select(BASE_LESSON_COLUMNS)
          .eq('is_published', true)
          .order('hsk_level', { ascending: true })
          .order('title', { ascending: true });
        if (fallbackRes.error) {
          loadError = fallbackRes.error.message;
        } else if (fallbackRes.data) {
          lessons = fallbackRes.data as Lesson[];
        }
      } else if (error) {
        loadError = error.message;
      } else if (data) {
        lessons = data as Lesson[];
      }
    }
  }

  return (
    <LessonExplorer
      initialLessons={lessons}
      supabaseConfigured={configured}
      loadError={loadError}
    />
  );
}
