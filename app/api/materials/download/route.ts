import { NextResponse } from 'next/server';
import {
  DEFAULT_HSK1_PRODUCT,
  HSK1_30_PRODUCT_SLUG,
  PREMIUM_MATERIALS_BUCKET,
  sanitizeStoragePath,
} from '@/lib/digitalProducts';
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

  // 1. Verify paid order for this user and product
  const { data: paidOrder, error: orderErr } = await auth.dbClient
    .from('orders')
    .select('id, order_code, status, paid_at')
    .eq('user_id', auth.user.id)
    .eq('product_slug', productSlug)
    .eq('status', 'paid')
    .limit(1)
    .maybeSingle();

  if (orderErr) {
    if (isMissingTableError(orderErr)) {
      return NextResponse.json(
        { ok: false, error: 'Chưa khởi tạo bảng orders trên Supabase.' },
        { status: 503 }
      );
    }
    return NextResponse.json({ ok: false, error: orderErr.message }, { status: 500 });
  }

  if (!paidOrder) {
    return NextResponse.json(
      {
        ok: false,
        error: 'Tài khoản chưa sở hữu gói tài liệu này. Vui lòng hoàn tất thanh toán để mở khóa.',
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
