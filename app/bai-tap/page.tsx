import type { Metadata } from 'next';
import { createServerSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import type { Lesson } from '@/lib/types';
import { PracticeHub } from '@/components/PracticeHub';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Bài Tập Tương Tác HSK 3.0',
  description:
    'Luyện tập tiếng Trung HSK 1–9 với Flashcard, Trắc nghiệm Fisher-Yates, Ghép từ, Nghe câu điền chỗ trống và Ghi nhớ quy tắc phát âm, ngữ pháp, bút thuận.',
};

const BASE_LESSON_COLUMNS =
  'id, slug, title, hsk_level, summary, content_markdown, vocab_list, is_published';

export default async function PracticePage() {
  const configured = isSupabaseConfigured();
  let lessons: Lesson[] = [];
  let loadError: string | null = null;

  if (configured) {
    const supabase = createServerSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase
        .from('lessons')
        .select(BASE_LESSON_COLUMNS)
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
    <PracticeHub
      initialLessons={lessons}
      supabaseConfigured={configured}
      loadError={loadError}
    />
  );
}
