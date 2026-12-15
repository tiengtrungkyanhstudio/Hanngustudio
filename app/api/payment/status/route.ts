import { NextResponse } from 'next/server';
import {
  authenticateBearerUser,
  getPayosConfig,
  isMissingTableError,
} from '@/lib/paymentServer';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  const auth = await authenticateBearerUser(request);
  if (!auth.user || !auth.dbClient) {
    return NextResponse.json(
      { ok: false, error: auth.errorMessage ?? 'Yêu cầu đăng nhập.' },
      { status: auth.errorStatus }
    );
  }

  const { searchParams } = new URL(request.url);
  const rawOrderCode = searchParams.get('orderCode')?.trim() ?? '';
  const orderCode = Number(rawOrderCode);

  if (!Number.isFinite(orderCode) || orderCode <= 0) {
    return NextResponse.json(
      { ok: false, error: 'Mã đơn hàng không hợp lệ.' },
      { status: 400 }
    );
  }

  let query = auth.dbClient
    .from('orders')
    .select('id, order_code, user_id, product_slug, amount_vnd, status, payment_provider, paid_at')
    .eq('order_code', Math.round(orderCode));

  if (!auth.isAdmin) {
    query = query.eq('user_id', auth.user.id);
  }

  const { data: order, error } = await query.maybeSingle();

  if (error) {
    if (isMissingTableError(error)) {
      return NextResponse.json(
        { ok: false, error: 'Chưa khởi tạo bảng orders trên Supabase.' },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 }
    );
  }

  if (!order) {
    return NextResponse.json(
      { ok: false, error: 'Không tìm thấy đơn hàng.' },
      { status: 404 }
    );
  }

  // If still pending and PayOS is configured, actively verify with PayOS as fallback for local/firewalled webhooks
  if (order.status === 'pending' && order.payment_provider === 'payos') {
    const payos = getPayosConfig();
    if (payos.configured) {
      try {
        const payosRes = await fetch(
          `https://api-merchant.payos.vn/v2/payment-requests/${Math.round(orderCode)}`,
          {
            method: 'GET',
            headers: {
              'x-client-id': payos.clientId,
              'x-api-key': payos.apiKey,
            },
          }
        );
        const payosJson = (await payosRes.json()) as {
          code?: string;
          data?: { status?: string; amountPaid?: number };
        };
        if (
          payosRes.ok &&
          payosJson.code === '00' &&
          payosJson.data?.status === 'PAID' &&
          Number(payosJson.data?.amountPaid ?? 0) >= Number(order.amount_vnd ?? 0)
        ) {
          const paidAt = new Date().toISOString();
          await auth.dbClient
            .from('orders')
            .update({ status: 'paid', paid_at: paidAt })
            .eq('order_code', Math.round(orderCode));
          return NextResponse.json({
            ok: true,
            orderCode: Math.round(orderCode),
            status: 'paid',
            paidAt,
          });
        }
      } catch {
        // Ignore transient PayOS status polling errors
      }
    }
  }

  return NextResponse.json({
    ok: true,
    orderCode: order.order_code,
    status: order.status,
    paidAt: order.paid_at,
  });
}
