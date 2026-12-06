import { createServerSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import { normalizeSiteReview, type Lesson, type SiteReview } from '@/lib/types';
import { LessonExplorer } from '@/components/LessonExplorer';
import { ReviewsSection } from '@/components/ReviewsSection';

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
  let featuredReviews: SiteReview[] = [];
  let loadError: string | null = null;

  if (configured) {
    const supabase = createServerSupabaseClient();
    if (supabase) {
      const [lessonsRes, reviewsRes] = await Promise.all([
        supabase
          .from('lessons')
          .select(FULL_LESSON_COLUMNS)
          .eq('is_published', true)
          .order('hsk_level', { ascending: true })
          .order('title', { ascending: true }),
        supabase
          .from('site_reviews')
          .select('*')
          .eq('is_featured', true)
          .order('created_at', { ascending: false })
          .limit(9),
      ]);

      if (lessonsRes.error && isMissingYoutubeColError(lessonsRes.error)) {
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
      } else if (lessonsRes.error) {
        loadError = lessonsRes.error.message;
      } else if (lessonsRes.data) {
        lessons = lessonsRes.data as Lesson[];
      }

      if (!reviewsRes.error && Array.isArray(reviewsRes.data)) {
        featuredReviews = reviewsRes.data
          .map((row) => normalizeSiteReview(row as Record<string, unknown>))
          .filter((item): item is SiteReview => item !== null);
      }
    }
  }

  return (
    <>
      <LessonExplorer
        initialLessons={lessons}
        supabaseConfigured={configured}
        loadError={loadError}
      />
      <ReviewsSection initialReviews={featuredReviews} />
    </>
  );
}
