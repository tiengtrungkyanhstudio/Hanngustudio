import { NextResponse } from 'next/server';
import {
  authenticateBearerUser,
  createAdminSupabaseClient,
  getPayosConfig,
  getSepayConfig,
  isAnyGatewayConfigured,
  issueVipCodeForOrder,
  renderQrCodeDataUrl,
  signPayosData,
} from '@/lib/paymentServer';
import { createServerSupabaseClient } from '@/lib/supabase';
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

interface LookupRpcPayload {
  ok?: boolean;
  status?: string;
  order_code?: number;
  amount_vnd?: number;
  code?: string;
  max_uses?: number;
  package_tier?: string;
  payment_provider?: string;
  transfer_memo?: string;
  paid_at?: string | null;
  message?: string;
}

export async function POST(request: Request) {
  let body: { orderCode?: unknown; buyerContact?: unknown } = {};
  try {
    body = (await request.json()) as { orderCode?: unknown; buyerContact?: unknown };
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Dữ liệu khởi tạo thanh toán không hợp lệ.' },
      { status: 400 }
    );
  }

  const orderCode = Number(body.orderCode);
  const buyerContact = typeof body.buyerContact === 'string' ? body.buyerContact.trim() : '';

  if (!Number.isFinite(orderCode) || orderCode <= 0 || !buyerContact) {
    return NextResponse.json(
      { ok: false, error: 'Thiếu mã đơn hàng hoặc thông tin liên hệ nhận mã VIP.' },
      { status: 400 }
    );
  }

  const adminClient = createAdminSupabaseClient();
  const dbClient = adminClient ?? createServerSupabaseClient();
  if (!dbClient) {
    return NextResponse.json(
      { ok: false, error: 'Chưa cấu hình kết nối Supabase.' },
      { status: 503 }
    );
  }

  const cleanOrderCode = Math.round(orderCode);
  const { data: lookupData, error: lookupErr } = await dbClient.rpc('lookup_purchased_vip_code', {
    p_buyer_contact: buyerContact,
    p_order_code: cleanOrderCode,
  });

  if (lookupErr) {
    return NextResponse.json(
      { ok: false, error: lookupErr.message || 'Không thể kiểm tra thông tin đơn hàng.' },
      { status: 500 }
    );
  }

  const orderInfo = (lookupData && typeof lookupData === 'object' ? lookupData : {}) as LookupRpcPayload;
  if (!orderInfo.order_code) {
    return NextResponse.json(
      {
        ok: false,
        error: orderInfo.message || 'Không tìm thấy đơn hàng khớp với thông tin liên hệ.',
      },
      { status: 404 }
    );
  }

  // Optional check if current caller is authenticated Admin
  let isAdmin = false;
  if (request.headers.get('authorization')) {
    const auth = await authenticateBearerUser(request);
    isAdmin = Boolean(auth.isAdmin);
  }

  const amountVnd = Math.max(1000, Number(orderInfo.amount_vnd ?? 149000) || 149000);
  const maxUses = Math.max(1, Number(orderInfo.max_uses ?? 1) || 1);
  const packageTier = orderInfo.package_tier || 'solo';
  const transferMemo = orderInfo.transfer_memo || `HSK1 ${cleanOrderCode}`;
  const siteUrl = getSiteUrl();
  const returnUrl = `${siteUrl}/tai-lieu?payment=success&orderCode=${cleanOrderCode}`;
  const cancelUrl = `${siteUrl}/tai-lieu?payment=cancel&orderCode=${cleanOrderCode}`;

  const payos = getPayosConfig();
  const sepay = getSepayConfig();
  const gatewayConfigured = isAnyGatewayConfigured();

  let provider = orderInfo.payment_provider || 'vietqr';
  let paymentReference: string | null = null;
  let qrRawText = `VIETQR|MA:${transferMemo}|SOTIEN:${amountVnd}|GOI:${packageTier}`;
  let qrImageUrl: string | null = null;
  let checkoutUrl: string | null = null;
  let bankInfo = {
    bankName: 'Ngân hàng đối tác VietQR',
    accountNumber: sepay.accountNumber || 'Đang chờ cấu hình số tài khoản',
    accountName: sepay.accountName || 'TRUONG DUC KY ANH',
    transferMemo,
  };

  if (orderInfo.status !== 'paid') {
    if (payos.configured) {
      try {
        const description = transferMemo.slice(0, 25);
        const signature = signPayosData(
          {
            amount: amountVnd,
            cancelUrl,
            description,
            orderCode: cleanOrderCode,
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
            orderCode: cleanOrderCode,
            amount: amountVnd,
            description,
            buyerName: buyerContact,
            buyerEmail: buyerContact.includes('@') ? buyerContact : undefined,
            items: [
              {
                name: `HSK 1 (3.0) VIP · ${maxUses} người`.slice(0, 60),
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
          '[payment/guest] PayOS API call failed, falling back:',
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

    if (adminClient) {
      await adminClient
        .from('orders')
        .update({
          payment_provider: provider,
          qr_code: qrRawText,
          checkout_url: checkoutUrl,
          ...(paymentReference ? { payment_reference: paymentReference } : {}),
        })
        .eq('order_code', cleanOrderCode);
    }
  }

  let qrDataUrl = '';
  try {
    qrDataUrl = await renderQrCodeDataUrl(qrRawText);
  } catch {
    qrDataUrl = '';
  }

  return NextResponse.json({
    ok: true,
    order: {
      order_code: cleanOrderCode,
      amount_vnd: amountVnd,
      package_tier: packageTier,
      max_uses: maxUses,
      status: orderInfo.status || 'pending',
      issued_code: orderInfo.code || '',
      buyer_contact: buyerContact,
      paid_at: orderInfo.paid_at ?? null,
    },
    qrDataUrl,
    qrImageUrl,
    checkoutUrl,
    bankInfo,
    gatewayConfigured,
    isAdmin,
  });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawOrderCode = searchParams.get('orderCode')?.trim() ?? '';
  const buyerContact = searchParams.get('buyerContact')?.trim() ?? '';
  const orderCode = Number(rawOrderCode);

  if (!Number.isFinite(orderCode) || orderCode <= 0 || !buyerContact) {
    return NextResponse.json(
      { ok: false, error: 'Thiếu mã đơn hàng hoặc thông tin liên hệ.' },
      { status: 400 }
    );
  }

  const adminClient = createAdminSupabaseClient();
  const dbClient = adminClient ?? createServerSupabaseClient();
  if (!dbClient) {
    return NextResponse.json(
      { ok: false, error: 'Chưa cấu hình kết nối Supabase.' },
      { status: 503 }
    );
  }

  const cleanOrderCode = Math.round(orderCode);
  const { data: lookupData, error: lookupErr } = await dbClient.rpc('lookup_purchased_vip_code', {
    p_buyer_contact: buyerContact,
    p_order_code: cleanOrderCode,
  });

  if (lookupErr) {
    return NextResponse.json(
      { ok: false, error: lookupErr.message || 'Không thể kiểm tra đơn hàng.' },
      { status: 500 }
    );
  }

  const orderInfo = (lookupData && typeof lookupData === 'object' ? lookupData : {}) as LookupRpcPayload;
  if (!orderInfo.order_code) {
    return NextResponse.json(
      { ok: false, error: orderInfo.message || 'Không tìm thấy đơn hàng.' },
      { status: 404 }
    );
  }

  if (orderInfo.status === 'paid' && orderInfo.code) {
    return NextResponse.json({
      ok: true,
      orderCode: cleanOrderCode,
      status: 'paid',
      issuedCode: orderInfo.code,
      maxUses: Math.max(1, Number(orderInfo.max_uses ?? 1) || 1),
      packageTier: orderInfo.package_tier || 'solo',
      paidAt: orderInfo.paid_at ?? null,
    });
  }

  // Active PayOS check for pending orders
  if (orderInfo.status === 'pending' && orderInfo.payment_provider === 'payos' && adminClient) {
    const payos = getPayosConfig();
    if (payos.configured) {
      try {
        const payosRes = await fetch(
          `https://api-merchant.payos.vn/v2/payment-requests/${cleanOrderCode}`,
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
          Number(payosJson.data?.amountPaid ?? 0) >= Number(orderInfo.amount_vnd ?? 0)
        ) {
          const issued = await issueVipCodeForOrder(adminClient, cleanOrderCode, {
            provider: 'payos',
          });
          if (issued.ok) {
            return NextResponse.json({
              ok: true,
              orderCode: cleanOrderCode,
              status: 'paid',
              issuedCode: issued.code,
              maxUses: issued.maxUses,
              packageTier: issued.packageTier,
              paidAt: new Date().toISOString(),
            });
          }
        }
      } catch {
        // Ignore transient PayOS polling error
      }
    }
  }

  return NextResponse.json({
    ok: true,
    orderCode: cleanOrderCode,
    status: orderInfo.status || 'pending',
    issuedCode: orderInfo.code || '',
    maxUses: Math.max(1, Number(orderInfo.max_uses ?? 1) || 1),
    packageTier: orderInfo.package_tier || 'solo',
    paidAt: orderInfo.paid_at ?? null,
    message: orderInfo.message || '',
  });
}
