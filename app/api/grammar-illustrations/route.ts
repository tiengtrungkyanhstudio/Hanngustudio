import { NextResponse } from 'next/server';
import { normalizeGrammarIllustrationRecord } from '@/lib/grammarIllustrations';
import { createAdminSupabaseClient, isMissingTableError } from '@/lib/paymentServer';
import { createServerSupabaseClient } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const dbClient = createAdminSupabaseClient() ?? createServerSupabaseClient();
  if (!dbClient) {
    return NextResponse.json({ ok: true, items: [], missingTable: false });
  }

  const { data, error } = await dbClient
    .from('grammar_illustrations')
    .select('*')
    .eq('is_active', true)
    .order('grammar_key', { ascending: true });

  if (error) {
    if (isMissingTableError(error)) {
      return NextResponse.json({ ok: true, items: [], missingTable: true });
    }
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  const items = (data ?? [])
    .map((row) => normalizeGrammarIllustrationRecord(row as Record<string, unknown>))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  return NextResponse.json({ ok: true, items, missingTable: false });
}
