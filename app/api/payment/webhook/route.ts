import { NextResponse } from 'next/server';
import {
  createAdminSupabaseClient,
  getPayosConfig,
  getSepayConfig,
  issueVipCodeForOrder,
  verifyPayosWebhookSignature,
  verifySepayWebhookToken,
} from '@/lib/paymentServer';
import { createServerSupabaseClient } from '@/lib/supabase';

export const runtime = 'nodejs';

function extractOrderCodeFromText(text: string): number | null {
  const match = text.match(/(?:HSK)?(\d{8,10})/i);
  if (!match) return null;
  const num = Number(match[1]);
  return Number.isFinite(num) && num > 0 ? Math.round(num) : null;
}

export async function POST(request: Request) {
  let payload: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return NextResponse.json({ ok: false, error: 'Payload webhook không hợp lệ.' }, { status: 400 });
    }
    payload = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: 'Không đọc được JSON webhook.' }, { status: 400 });
  }

  const dbClient = createAdminSupabaseClient() ?? createServerSupabaseClient();
  if (!dbClient) {
    return NextResponse.json(
      { ok: false, error: 'Chưa cấu hình kết nối Supabase.' },
      { status: 503 }
    );
  }

  const payos = getPayosConfig();
  const sepay = getSepayConfig();

  // Case 1: PayOS Webhook ({ code, desc, success, data: { orderCode, amount, ... }, signature })
  if (payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data)) {
    const dataObj = payload.data as Record<string, unknown>;
    const signature = typeof payload.signature === 'string' ? payload.signature.trim() : '';

    if (!payos.configured) {
      return NextResponse.json(
        { ok: false, error: 'PAYOS_CHECKSUM_KEY chưa được cấu hình.' },
        { status: 503 }
      );
    }

    if (!verifyPayosWebhookSignature(dataObj, signature, payos.checksumKey)) {
      return NextResponse.json(
        { ok: false, error: 'Chữ ký PayOS webhook không hợp lệ.' },
        { status: 401 }
      );
    }

    const orderCode = Number(dataObj.orderCode);
    const amountPaid = Number(dataObj.amount ?? 0);
    const isSuccess = payload.success === true || payload.code === '00' || dataObj.code === '00';

    if (!isSuccess || !Number.isFinite(orderCode) || orderCode <= 0) {
      return NextResponse.json({ ok: true, ignored: true });
    }

    const { data: orderRow, error: orderErr } = await dbClient
      .from('orders')
      .select('id, order_code, amount_vnd, status')
      .eq('order_code', Math.round(orderCode))
      .maybeSingle();

    if (orderErr || !orderRow) {
      return NextResponse.json({ ok: true, ignored: true, reason: 'Order not found' });
    }

    if (amountPaid < Number(orderRow.amount_vnd ?? 0)) {
      return NextResponse.json(
        { ok: false, error: 'Số tiền thanh toán chưa đủ theo đơn hàng.' },
        { status: 400 }
      );
    }

    const roundedOrderCode = Math.round(orderCode);
    const payosRef =
      typeof dataObj.reference === 'string'
        ? dataObj.reference
        : typeof dataObj.paymentLinkId === 'string'
        ? dataObj.paymentLinkId
        : null;

    if (orderRow.status !== 'paid') {
      const issued = await issueVipCodeForOrder(dbClient, roundedOrderCode, {
        provider: 'payos',
        paymentReference: payosRef,
      });
      if (!issued.ok) {
        await dbClient
          .from('orders')
          .update({
            status: 'paid',
            payment_provider: 'payos',
            payment_reference: payosRef,
            paid_at: new Date().toISOString(),
          })
          .eq('order_code', roundedOrderCode);
      }
      return NextResponse.json({
        ok: true,
        provider: 'payos',
        orderCode: roundedOrderCode,
        issuedCode: issued.code || undefined,
      });
    }

    return NextResponse.json({ ok: true, provider: 'payos', orderCode: roundedOrderCode });
  }

  // Case 2: SePay Webhook ({ id, transferType, transferAmount, content, description, referenceCode })
  if (!sepay.webhookConfigured) {
    return NextResponse.json(
      { ok: false, error: 'Chưa cấu hình khóa xác thực SePay Webhook.' },
      { status: 503 }
    );
  }

  if (!verifySepayWebhookToken(request, sepay.apiKey)) {
    return NextResponse.json(
      { ok: false, error: 'Token xác thực SePay không hợp lệ.' },
      { status: 401 }
    );
  }

  const transferType =
    typeof payload.transferType === 'string' ? payload.transferType.trim().toLowerCase() : 'in';
  if (transferType !== 'in') {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const contentText = `${typeof payload.content === 'string' ? payload.content : ''} ${
    typeof payload.description === 'string' ? payload.description : ''
  }`;
  const orderCode = extractOrderCodeFromText(contentText);
  const transferAmount = Number(payload.transferAmount ?? payload.amount ?? 0);

  if (!orderCode) {
    return NextResponse.json({ ok: true, ignored: true, reason: 'No matching order code' });
  }

  const { data: orderRow, error: orderErr } = await dbClient
    .from('orders')
    .select('id, order_code, amount_vnd, status')
    .eq('order_code', orderCode)
    .maybeSingle();

  if (orderErr || !orderRow) {
    return NextResponse.json({ ok: true, ignored: true, reason: 'Order not found' });
  }

  if (transferAmount < Number(orderRow.amount_vnd ?? 0)) {
    return NextResponse.json(
      { ok: false, error: 'Số tiền chuyển khoản chưa đủ.' },
      { status: 400 }
    );
  }

  const sepayRef =
    typeof payload.referenceCode === 'string'
      ? payload.referenceCode
      : payload.id !== undefined
      ? String(payload.id)
      : null;

  if (orderRow.status !== 'paid') {
    const issued = await issueVipCodeForOrder(dbClient, orderCode, {
      provider: 'sepay',
      paymentReference: sepayRef,
    });
    if (!issued.ok) {
      await dbClient
        .from('orders')
        .update({
          status: 'paid',
          payment_provider: 'sepay',
          payment_reference: sepayRef,
          paid_at: new Date().toISOString(),
        })
        .eq('order_code', orderCode);
    }
    return NextResponse.json({
      ok: true,
      provider: 'sepay',
      orderCode,
      issuedCode: issued.code || undefined,
    });
  }

  return NextResponse.json({ ok: true, provider: 'sepay', orderCode });
}
