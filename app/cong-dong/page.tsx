import type { Metadata } from 'next';
import { CommunityHub } from '@/components/CommunityHub';
import { createServerSupabaseClient } from '@/lib/supabase';
import { normalizeCommunityPost, type CommunityPost } from '@/lib/types';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Cộng đồng Học viên HSK',
  description:
    'Kết nối nhóm Zalo, Facebook Group, kênh YouTube và diễn đàn chia sẻ mẹo học chữ Hán, hỏi đáp bài tập HSK 1–9.',
};

async function loadInitialPosts(): Promise<{
  posts: CommunityPost[];
  missingTable: boolean;
}> {
  const supabase = createServerSupabaseClient();
  if (!supabase) {
    return { posts: [], missingTable: false };
  }

  const { data, error } = await supabase
    .from('community_posts')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) {
    const msg = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase();
    const isMissing =
      error.code === '42P01' ||
      error.code === 'PGRST205' ||
      msg.includes('community_posts');
    return { posts: [], missingTable: isMissing };
  }

  const posts = (data ?? [])
    .map((row) => normalizeCommunityPost(row as Record<string, unknown>))
    .filter((item): item is CommunityPost => item !== null);

  return { posts, missingTable: false };
}

export default async function CommunityPage() {
  const { posts, missingTable } = await loadInitialPosts();
  return <CommunityHub initialPosts={posts} initialMissingTable={missingTable} />;
}
