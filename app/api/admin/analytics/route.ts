import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { fetchTodayAnalyticsReport } from '@/lib/analyticsStore';
import { getSupabaseConfig, isSupabaseConfigured } from '@/lib/supabase';

const ADMIN_EMAIL = 'truongduckyanh@gmail.com';

function getBearerToken(request: Request): string | null {
  const authHeader = request.headers.get('authorization') ?? '';
  if (!authHeader.toLowerCase().startsWith('bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return token.length > 0 ? token : null;
}

export async function GET(request: Request) {
  const token = getBearerToken(request);
  if (!token) {
    return NextResponse.json(
      { ok: false, error: 'Yêu cầu xác thực Quản trị viên.' },
      { status: 401 }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { ok: false, error: 'Chưa cấu hình kết nối Supabase.' },
      { status: 503 }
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
  const email = userData?.user?.email?.trim().toLowerCase() ?? '';
  if (userErr || !userData?.user) {
    return NextResponse.json(
      { ok: false, error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' },
      { status: 401 }
    );
  }

  if (email !== ADMIN_EMAIL) {
    return NextResponse.json(
      { ok: false, error: 'Chỉ tài khoản Quản trị viên (truongduckyanh@gmail.com) mới có quyền xem thống kê.' },
      { status: 403 }
    );
  }

  const report = await fetchTodayAnalyticsReport(token);
  return NextResponse.json({
    ok: true,
    report,
  });
}
