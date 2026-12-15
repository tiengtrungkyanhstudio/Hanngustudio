import { NextResponse } from 'next/server';
import {
  DEFAULT_HSK1_PRODUCT,
  HSK1_30_PRODUCT_SLUG,
  PREMIUM_MATERIALS_BUCKET,
  sanitizeStoragePath,
} from '@/lib/digitalProducts';
import { MAX_DEVICES, sanitizeDeviceId } from '@/lib/deviceTracking';
import {
  authenticateBearerUser,
  isMissingTableError,
} from '@/lib/paymentServer';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  const auth = await authenticateBearerUser(request);
  if (!auth.user || !auth.dbClient) {
    return NextResponse.json(
      { ok: false, error: auth.errorMessage ?? 'Vui lòng đăng nhập để tải tài liệu.' },
      { status: auth.errorStatus }
    );
  }

  const { searchParams } = new URL(request.url);
  const productSlug = searchParams.get('productSlug')?.trim() || HSK1_30_PRODUCT_SLUG;
  const deviceId = sanitizeDeviceId(
    searchParams.get('deviceId') ?? request.headers.get('x-device-id')
  );

  // 0. Verify registered device_id for non-Admin users (max 5 devices per account)
  if (!auth.isAdmin) {
    if (!deviceId) {
      return NextResponse.json(
        {
          ok: false,
          deviceBlocked: true,
          error: 'Thiếu mã định danh thiết bị hợp lệ. Vui lòng tải lại trang và thử lại.',
        },
        { status: 403 }
      );
    }

    const { data: userDeviceRows, error: devErr } = await auth.dbClient
      .from('user_devices')
      .select('device_id')
      .eq('user_id', auth.user.id);

    if (devErr) {
      if (!isMissingTableError(devErr)) {
        return NextResponse.json({ ok: false, error: devErr.message }, { status: 500 });
      }
    } else {
      const devices = userDeviceRows ?? [];
      const isRegistered = devices.some((d) => d.device_id === deviceId);
      if (!isRegistered) {
        const limitReached = devices.length >= MAX_DEVICES;
        return NextResponse.json(
          {
            ok: false,
            deviceBlocked: true,
            limitReached,
            error: limitReached
              ? 'Tài khoản đã đạt giới hạn tối đa 5 thiết bị. Vui lòng gỡ bớt thiết bị cũ trước khi tải PDF.'
              : 'Thiết bị hiện tại chưa được xác thực trong danh sách thiết bị hợp lệ. Vui lòng làm mới trang để đăng ký thiết bị.',
          },
          { status: 403 }
        );
      }

      // Refresh last_active heartbeat
      await auth.dbClient
        .from('user_devices')
        .update({ last_active: new Date().toISOString() })
        .eq('user_id', auth.user.id)
        .eq('device_id', deviceId);
    }
  }

  // 1. Verify paid order or redeemed activation code for this user and product
  const { data: paidOrder, error: orderErr } = await auth.dbClient
    .from('orders')
    .select('id, order_code, status, paid_at')
    .eq('user_id', auth.user.id)
    .eq('product_slug', productSlug)
    .eq('status', 'paid')
    .limit(1)
    .maybeSingle();

  if (orderErr && !isMissingTableError(orderErr)) {
    return NextResponse.json({ ok: false, error: orderErr.message }, { status: 500 });
  }

  let hasRedeemedCode = false;
  if (!paidOrder) {
    const { data: redemptionRow, error: redErr } = await auth.dbClient
      .from('code_redemptions')
      .select('id')
      .eq('user_id', auth.user.id)
      .eq('product_slug', productSlug)
      .limit(1)
      .maybeSingle();

    if (!redErr && redemptionRow) {
      hasRedeemedCode = true;
    } else if (orderErr && isMissingTableError(orderErr) && (!redErr || isMissingTableError(redErr))) {
      return NextResponse.json(
        { ok: false, error: 'Chưa khởi tạo bảng orders hoặc code_redemptions trên Supabase.' },
        { status: 503 }
      );
    }
  }

  if (!paidOrder && !hasRedeemedCode) {
    return NextResponse.json(
      {
        ok: false,
        error: 'Tài khoản chưa sở hữu gói tài liệu này. Vui lòng hoàn tất thanh toán hoặc nhập mã kích hoạt để mở khóa.',
      },
      { status: 403 }
    );
  }

  // 2. Fetch canonical pdf_storage_path from digital_products
  let storagePath = DEFAULT_HSK1_PRODUCT.pdf_storage_path;
  try {
    const { data: productRow } = await auth.dbClient
      .from('digital_products')
      .select('pdf_storage_path')
      .eq('slug', productSlug)
      .maybeSingle();

    if (productRow?.pdf_storage_path) {
      storagePath = sanitizeStoragePath(productRow.pdf_storage_path);
    }
  } catch {
    // Fallback to default path
  }

  const storageClient = auth.adminClient ?? auth.userClient ?? auth.dbClient;
  const { data: signedData, error: signedErr } = await storageClient.storage
    .from(PREMIUM_MATERIALS_BUCKET)
    .createSignedUrl(storagePath, 60, {
      download: 'Cam-Nang-HSK1-Chuan-3.0-HanNguStudio.pdf',
    });

  if (signedErr || !signedData?.signedUrl) {
    const msg = (signedErr?.message ?? '').toLowerCase();
    if (msg.includes('not found') || msg.includes('object') || msg.includes('bucket')) {
      return NextResponse.json(
        {
          ok: false,
          error:
            'Quản trị viên chưa tải file PDF lên Private Bucket "premium-materials" (hoặc thiếu SUPABASE_SERVICE_ROLE_KEY để cấp link tải 60 giây). Bạn vẫn có thể vào Phòng Luyện Tập HSK 1 (3.0) ngay bên cạnh!',
        },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { ok: false, error: `Không thể tạo link tải bảo mật: ${signedErr?.message ?? 'Lỗi Storage'}` },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    signedUrl: signedData.signedUrl,
    expiresIn: 60,
    storagePath,
  });
}
