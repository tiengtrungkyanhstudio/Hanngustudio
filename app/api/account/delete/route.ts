import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getSupabaseConfig, isSupabaseConfigured } from '@/lib/supabase';

function getBearerToken(request: Request): string | null {
  const authHeader = request.headers.get('authorization') ?? '';
  if (!authHeader.toLowerCase().startsWith('bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return token.length > 0 ? token : null;
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { ok: false, error: 'Chưa cấu hình kết nối Supabase.' },
      { status: 503 }
    );
  }

  const token = getBearerToken(request);
  if (!token) {
    return NextResponse.json(
      { ok: false, error: 'Thiếu token xác thực người dùng.' },
      { status: 401 }
    );
  }

  const { url, anonKey } = getSupabaseConfig();
  const userClient = createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  });

  const { data: userData, error: userErr } = await userClient.auth.getUser(token);
  const authenticatedUser = userData?.user;
  if (userErr || !authenticatedUser) {
    return NextResponse.json(
      { ok: false, error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' },
      { status: 401 }
    );
  }

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const adminClient = serviceRoleKey
    ? createClient(url, serviceRoleKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      })
    : null;

  const dbClient = adminClient ?? userClient;
  const userId = authenticatedUser.id;

  // Delete caller-owned records safely (tolerates missing tables/columns)
  for (const table of [
    'chat_messages',
    'community_posts',
    'site_reviews',
    'user_flashcard_progress',
    'user_study_history',
  ] as const) {
    try {
      await dbClient.from(table).delete().eq('user_id', userId);
    } catch {
      // Ignore if table or user_id column does not exist yet
    }
  }

  // Delete or scrub user profile row
  try {
    const { error: delProfileErr } = await dbClient.from('profiles').delete().eq('id', userId);
    if (delProfileErr) {
      await dbClient
        .from('profiles')
        .update({ full_name: null })
        .eq('id', userId);
    }
  } catch {
    // Ignore profile table absence
  }

  let deletedAuthUser = false;
  if (adminClient) {
    const { error: adminDeleteErr } = await adminClient.auth.admin.deleteUser(userId);
    if (!adminDeleteErr) {
      deletedAuthUser = true;
    }
  } else {
    try {
      const { error: rpcErr } = await userClient.rpc('delete_own_account');
      if (!rpcErr) {
        deletedAuthUser = true;
      }
    } catch {
      // Fallback: user will be signed out and local/owned data cleared
    }
  }

  return NextResponse.json({
    ok: true,
    deletedRecords: true,
    deletedAuthUser,
  });
}
