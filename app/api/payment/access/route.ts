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

  if (auth.isAdmin) {
    return NextResponse.json({
      ok: true,
      owned: true,
      isAdmin: true,
      orderCode: null,
      paidAt: null,
      unlockSource: 'admin',
    });
  }

  const { data, error } = await auth.dbClient
    .from('orders')
    .select('id, order_code, status, paid_at, product_slug')
    .eq('user_id', auth.user.id)
    .eq('product_slug', productSlug)
    .eq('status', 'paid')
    .order('paid_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error && !isMissingTableError(error)) {
    return NextResponse.json({ ok: false, owned: false, error: error.message }, { status: 500 });
  }

  if (data) {
    return NextResponse.json({
      ok: true,
      owned: true,
      orderCode: data.order_code ?? null,
      paidAt: data.paid_at ?? null,
      unlockSource: 'order',
    });
  }

  // Also check code_redemptions (group / activation codes)
  const { data: redemptionRow, error: redemptionErr } = await auth.dbClient
    .from('code_redemptions')
    .select('id, code_text, redeemed_at, product_slug')
    .eq('user_id', auth.user.id)
    .eq('product_slug', productSlug)
    .order('redeemed_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (redemptionErr && !isMissingTableError(redemptionErr)) {
    return NextResponse.json(
      { ok: false, owned: false, error: redemptionErr.message },
      { status: 500 }
    );
  }

  if (redemptionRow) {
    return NextResponse.json({
      ok: true,
      owned: true,
      orderCode: null,
      paidAt: redemptionRow.redeemed_at ?? null,
      activationCode: redemptionRow.code_text ?? null,
      unlockSource: 'activation_code',
    });
  }

  const { data: unlockedRow, error: unlockedErr } = await auth.dbClient
    .from('user_unlocked_packages')
    .select('id, unlocked_at, package_slug')
    .eq('user_id', auth.user.id)
    .in('package_slug', [productSlug, 'hsk1-bundle', 'vip-hsk1'])
    .limit(1)
    .maybeSingle();

  if (unlockedErr && !isMissingTableError(unlockedErr)) {
    return NextResponse.json(
      { ok: false, owned: false, error: unlockedErr.message },
      { status: 500 }
    );
  }

  if (unlockedRow) {
    return NextResponse.json({
      ok: true,
      owned: true,
      orderCode: null,
      paidAt: unlockedRow.unlocked_at ?? null,
      unlockSource: 'unlocked_package',
    });
  }

  return NextResponse.json({
    ok: true,
    owned: false,
    missingTable: Boolean(error && isMissingTableError(error)),
    orderCode: null,
    paidAt: null,
  });
}
