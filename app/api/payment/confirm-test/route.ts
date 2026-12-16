import { NextResponse } from 'next/server';
import {
  authenticateBearerUser,
  isAnyGatewayConfigured,
  isMissingTableError,
  issueVipCodeForOrder,
} from '@/lib/paymentServer';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const auth = await authenticateBearerUser(request);
  if (!auth.user || !auth.dbClient) {
    return NextResponse.json(
      { ok: false, error: auth.errorMessage ?? 'Yêu cầu đăng nhập.' },
      { status: auth.errorStatus }
    );
  }

  let orderCode = 0;
  try {
    const body = (await request.json()) as { orderCode?: unknown };
    orderCode = Number(body?.orderCode);
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Dữ liệu đơn hàng không hợp lệ.' },
      { status: 400 }
    );
  }

  if (!Number.isFinite(orderCode) || orderCode <= 0) {
    return NextResponse.json(
      { ok: false, error: 'Mã đơn hàng không hợp lệ.' },
      { status: 400 }
    );
  }

  const gatewayConfigured = isAnyGatewayConfigured();
  if (gatewayConfigured && !auth.isAdmin) {
    return NextResponse.json(
      {
        ok: false,
        error: 'Chế độ xác nhận thử chỉ dành cho tài khoản Quản trị viên khi cổng thanh toán đang hoạt động.',
      },
      { status: 403 }
    );
  }

  let orderQuery = auth.dbClient
    .from('orders')
    .select('id, order_code, user_id, status')
    .eq('order_code', Math.round(orderCode));

  if (!auth.isAdmin) {
    orderQuery = orderQuery.eq('user_id', auth.user.id);
  }

  const { data: orderRow, error: fetchErr } = await orderQuery.maybeSingle();

  if (fetchErr) {
    if (isMissingTableError(fetchErr)) {
      return NextResponse.json(
        { ok: false, error: 'Chưa khởi tạo bảng orders trên Supabase.' },
        { status: 503 }
      );
    }
    return NextResponse.json({ ok: false, error: fetchErr.message }, { status: 500 });
  }

  if (!orderRow) {
    return NextResponse.json(
      { ok: false, error: 'Không tìm thấy đơn hàng cần xác nhận.' },
      { status: 404 }
    );
  }

  const roundedOrderCode = Math.round(orderCode);
  const paidAt = new Date().toISOString();
  const issued = await issueVipCodeForOrder(auth.dbClient, roundedOrderCode, {
    provider: 'admin_test',
  });

  if (!issued.ok) {
    const { error: updateErr } = await auth.dbClient
      .from('orders')
      .update({
        status: 'paid',
        payment_provider: 'admin_test',
        paid_at: paidAt,
      })
      .eq('order_code', roundedOrderCode);

    if (updateErr) {
      return NextResponse.json(
        { ok: false, error: `Không thể cập nhật trạng thái đơn hàng: ${updateErr.message}` },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({
    ok: true,
    orderCode: roundedOrderCode,
    status: 'paid',
    issuedCode: issued.code || '',
    maxUses: issued.maxUses,
    packageTier: issued.packageTier,
    paidAt,
  });
}
