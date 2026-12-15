import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getSupabaseConfig, isSupabaseConfigured } from '@/lib/supabase';
import { isMissingTableError } from '@/lib/paymentServer';
import { normalizeVipBackgroundRecord } from '@/lib/vipThemes';

export const runtime = 'nodejs';

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ ok: true, items: [], missingTable: false });
  }

  const { url, anonKey } = getSupabaseConfig();
  const supabase = createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  const { data, error } = await supabase
    .from('vip_backgrounds')
    .select('id, name, image_url, storage_path, text_contrast, is_active, created_at')
    .eq('is_active', true)
    .order('created_at', { ascending: false })
    .limit(40);

  if (error) {
    if (isMissingTableError(error)) {
      return NextResponse.json({ ok: true, items: [], missingTable: true });
    }
    return NextResponse.json(
      { ok: false, items: [], error: error.message },
      { status: 500 }
    );
  }

  const items = (data ?? [])
    .map((row) => normalizeVipBackgroundRecord(row as Record<string, unknown>))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  return NextResponse.json({
    ok: true,
    items,
    missingTable: false,
  });
}
