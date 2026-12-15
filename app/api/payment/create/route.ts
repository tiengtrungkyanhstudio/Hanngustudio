import { NextResponse } from 'next/server';
import {
  DEFAULT_HSK1_PRODUCT,
  HSK1_30_PRODUCT_SLUG,
  normalizeDigitalOrderRecord,
  normalizeDigitalProductRecord,
  type DigitalProductRecord,
} from '@/lib/digitalProducts';
import {
  authenticateBearerUser,
  generateRandomOrderCode,
  getPayosConfig,
  getSepayConfig,
  isAnyGatewayConfigured,
  isMissingTableError,
  renderQrCodeDataUrl,
  signPayosData,
} from '@/lib/paymentServer';
import { getSiteUrl } from '@/lib/types';

export const runtime = 'nodejs';

interface PayosCreateResponse {
  code?: string;
  desc?: string;
  data?: {
    bin?: string;
    accountNumber?: string;
    accountName?: string;
    amount?: number;
    description?: string;
    orderCode?: number;
    currency?: string;
    paymentLinkId?: string;
    status?: string;
    checkoutUrl?: string;
    qrCode?: string;
  };
}

export async function POST(request: Request) {
  const auth = await authenticateBearerUser(request);
  if (!auth.user || !auth.dbClient) {
    return NextResponse.json(
      { ok: false, error: auth.errorMessage ?? 'Vui lòng đăng nhập để mua tài liệu.' },
      { status: auth.errorStatus }
    );
  }

  let requestedSlug = HSK1_30_PRODUCT_SLUG;
  try {
    const body = (await request.json()) as { productSlug?: unknown };
    if (typeof body?.productSlug === 'string' && body.productSlug.trim()) {
      requestedSlug = body.productSlug.trim();
    }
  } catch {
    // Allow empty body -> defaults to tron-bo-hsk1-chuan-30
  }

  // 1. Load canonical product price & info from Supabase (never trust client price)
  let product: DigitalProductRecord = DEFAULT_HSK1_PRODUCT;
  try {
    const { data: productRow, error: productErr } = await auth.dbClient
      .from('digital_products')
      .select('*')
      .eq('slug', requestedSlug)
      .maybeSingle();

    if (!productErr && productRow) {
      const normalized = normalizeDigitalProductRecord(productRow as Record<string, unknown>);
      if (normalized) {
        product = normalized;
      }
    }
  } catch {
    // Fallback to DEFAULT_HSK1_PRODUCT
  }

  // 2. Check if user already owns this product (paid order exists)
  const { data: existingPaid, error: paidCheckErr } = await auth.dbClient
    .from('orders')
    .select('*')
    .eq('user_id', auth.user.id)
    .eq('product_slug', product.slug)
    .eq('status', 'paid')
    .order('paid_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (paidCheckErr && isMissingTableError(paidCheckErr)) {
    return NextResponse.json(
      {
        ok: false,
        missingTable: true,
        error:
          'Bảng đơn hàng (orders) chưa được khởi tạo trên Supabase. Quản trị viên cần chạy SQL khởi tạo trong khu vực Quản trị trên /tai-lieu.',
      },
      { status: 503 }
    );
  }

  if (existingPaid) {
    return NextResponse.json({
      ok: true,
      alreadyOwned: true,
      order: normalizeDigitalOrderRecord(existingPaid as Record<string, unknown>),
      product,
    });
  }

  const { data: existingRedemption } = await auth.dbClient
    .from('code_redemptions')
    .select('id, code_text, redeemed_at')
    .eq('user_id', auth.user.id)
    .eq('product_slug', product.slug)
    .limit(1)
    .maybeSingle();

  if (existingRedemption) {
    return NextResponse.json({
      ok: true,
      alreadyOwned: true,
      order: null,
      product,
    });
  }

  const orderCode = generateRandomOrderCode();
  const transferMemo = `HSK${orderCode}`;
  const amountVnd = product.price_vnd;
  const siteUrl = getSiteUrl();
  const returnUrl = `${siteUrl}/tai-lieu?payment=success&orderCode=${orderCode}`;
  const cancelUrl = `${siteUrl}/tai-lieu?payment=cancel&orderCode=${orderCode}`;

  const payos = getPayosConfig();
  const sepay = getSepayConfig();
  const gatewayConfigured = isAnyGatewayConfigured();

  let provider = 'admin_test';
  let paymentReference: string | null = null;
  let qrRawText = `VIETQR|MA:${transferMemo}|SOTIEN:${amountVnd}|SP:${product.slug}`;
  let qrImageUrl: string | null = null;
  let checkoutUrl: string | null = null;
  let bankInfo = {
    bankName: 'Ngân hàng đối tác VietQR',
    accountNumber: sepay.accountNumber || 'Đang chờ cấu hình số tài khoản',
    accountName: sepay.accountName || 'TRUONG DUC KY ANH',
    transferMemo,
  };

  if (payos.configured) {
    try {
      const description = transferMemo.slice(0, 25);
      const signature = signPayosData(
        {
          amount: amountVnd,
          cancelUrl,
          description,
          orderCode,
          returnUrl,
        },
        payos.checksumKey
      );

      const payosRes = await fetch('https://api-merchant.payos.vn/v2/payment-requests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-client-id': payos.clientId,
          'x-api-key': payos.apiKey,
        },
        body: JSON.stringify({
          orderCode,
          amount: amountVnd,
          description,
          buyerName:
            (auth.user.user_metadata?.full_name as string | undefined) ||
            auth.user.email ||
            'Học viên Hán Ngữ Studio',
          buyerEmail: auth.user.email || undefined,
          items: [
            {
              name: product.title.slice(0, 60),
              quantity: 1,
              price: amountVnd,
            },
          ],
          cancelUrl,
          returnUrl,
          signature,
        }),
      });

      const payosPayload = (await payosRes.json()) as PayosCreateResponse;
      if (payosRes.ok && payosPayload.code === '00' && payosPayload.data?.qrCode) {
        provider = 'payos';
        qrRawText = payosPayload.data.qrCode;
        checkoutUrl = payosPayload.data.checkoutUrl ?? null;
        paymentReference = payosPayload.data.paymentLinkId ?? null;
        bankInfo = {
          bankName: payosPayload.data.bin
            ? `VietQR PayOS (BIN ${payosPayload.data.bin})`
            : 'VietQR PayOS',
          accountNumber: payosPayload.data.accountNumber || bankInfo.accountNumber,
          accountName: payosPayload.data.accountName || bankInfo.accountName,
          transferMemo: payosPayload.data.description || transferMemo,
        };
      }
    } catch (err) {
      console.warn(
        '[payment/create] PayOS API call failed, falling back:',
        err instanceof Error ? err.message : String(err)
      );
    }
  } else if (sepay.qrConfigured) {
    provider = 'sepay';
    qrImageUrl = `https://qr.sepay.vn/img?acc=${encodeURIComponent(
      sepay.accountNumber
    )}&bank=${encodeURIComponent(sepay.bankCode)}&amount=${amountVnd}&des=${encodeURIComponent(
      transferMemo
    )}`;
    qrRawText = `SEPAY|BANK:${sepay.bankCode}|ACC:${sepay.accountNumber}|AMOUNT:${amountVnd}|MEMO:${transferMemo}`;
    bankInfo = {
      bankName: sepay.bankCode,
      accountNumber: sepay.accountNumber,
      accountName: sepay.accountName,
      transferMemo,
    };
  }

  let qrDataUrl = '';
  try {
    qrDataUrl = await renderQrCodeDataUrl(qrRawText);
  } catch {
    qrDataUrl = '';
  }

  const { data: insertedOrder, error: insertErr } = await auth.dbClient
    .from('orders')
    .insert({
      order_code: orderCode,
      user_id: auth.user.id,
      user_email: auth.user.email ?? '',
      product_id: product.id,
      product_slug: product.slug,
      product_title: product.title,
      amount_vnd: amountVnd,
      status: 'pending',
      payment_provider: provider,
      payment_reference: paymentReference,
      qr_code: qrRawText,
      checkout_url: checkoutUrl,
    })
    .select('*')
    .single();

  if (insertErr) {
    if (isMissingTableError(insertErr)) {
      return NextResponse.json(
        {
          ok: false,
          missingTable: true,
          error:
            'Bảng đơn hàng (orders) chưa được khởi tạo trên Supabase. Vui lòng chạy SQL khởi tạo trong khu vực Quản trị.',
        },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { ok: false, error: `Không thể tạo đơn hàng: ${insertErr.message}` },
      { status: 500 }
    );
  }

  const orderRecord = normalizeDigitalOrderRecord(insertedOrder as Record<string, unknown>);

  return NextResponse.json({
    ok: true,
    alreadyOwned: false,
    order: orderRecord,
    product,
    qrDataUrl,
    qrImageUrl,
    checkoutUrl,
    bankInfo,
    gatewayConfigured,
    isAdmin: auth.isAdmin,
    canAdminTest: auth.isAdmin || !gatewayConfigured,
  });
}
