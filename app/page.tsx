import { createServerSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import type { Lesson } from '@/lib/types';
import { LessonExplorer } from '@/components/LessonExplorer';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const configured = isSupabaseConfigured();
  let lessons: Lesson[] = [];
  let loadError: string | null = null;

  if (configured) {
    const supabase = createServerSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase
        .from('lessons')
        .select('id, slug, title, hsk_level, summary, content_markdown, vocab_list, is_published')
        .eq('is_published', true)
        .order('hsk_level', { ascending: true })
        .order('title', { ascending: true });

      if (error) {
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
