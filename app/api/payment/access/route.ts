import { NextResponse } from 'next/server';
import { HSK1_30_PRODUCT_SLUG } from '@/lib/digitalProducts';
import { authenticateBearerUser, isMissingTableError } from '@/lib/paymentServer';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  const auth = await authenticateBearerUser(request);
  if (!auth.user || !auth.dbClient) {
    return NextResponse.json(
      { ok: false, owned: false, error: auth.errorMessage ?? 'Vui lòng đăng nhập.' },
      { status: auth.errorStatus }
    );
  }

  const { searchParams } = new URL(request.url);
  const productSlug = searchParams.get('productSlug')?.trim() || HSK1_30_PRODUCT_SLUG;

  const { data, error } = await auth.dbClient
    .from('orders')
    .select('id, order_code, status, paid_at, product_slug')
    .eq('user_id', auth.user.id)
    .eq('product_slug', productSlug)
    .eq('status', 'paid')
    .order('paid_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    if (isMissingTableError(error)) {
      return NextResponse.json({ ok: true, owned: false, missingTable: true });
    }
    return NextResponse.json({ ok: false, owned: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    owned: Boolean(data),
    orderCode: data?.order_code ?? null,
    paidAt: data?.paid_at ?? null,
  });
}
