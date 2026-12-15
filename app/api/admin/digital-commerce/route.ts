import { NextResponse } from 'next/server';
import {
  DEFAULT_HSK1_PRODUCT,
  HSK1_30_PRODUCT_SLUG,
  PREMIUM_MATERIALS_BUCKET,
  normalizeDigitalOrderRecord,
  normalizeDigitalProductRecord,
  sanitizeStoragePath,
} from '@/lib/digitalProducts';
import {
  authenticateBearerUser,
  getPayosConfig,
  getSepayConfig,
  isMissingTableError,
} from '@/lib/paymentServer';

export const runtime = 'nodejs';

const MAX_PDF_BYTES = 50 * 1024 * 1024; // 50MB

export async function GET(request: Request) {
  const auth = await authenticateBearerUser(request);
  if (!auth.user || !auth.dbClient) {
    return NextResponse.json(
      { ok: false, error: auth.errorMessage ?? 'Yêu cầu đăng nhập Quản trị viên.' },
      { status: auth.errorStatus }
    );
  }

  if (!auth.isAdmin) {
    return NextResponse.json(
      { ok: false, error: 'Chỉ tài khoản Quản trị viên mới có quyền truy cập.' },
      { status: 403 }
    );
  }

  const payos = getPayosConfig();
  const sepay = getSepayConfig();

  let missingTables = false;
  let products = [DEFAULT_HSK1_PRODUCT];
  let orders: ReturnType<typeof normalizeDigitalOrderRecord>[] = [];
  let storageFiles: Array<{ name: string; size: number; updatedAt: string | null }> = [];

  const { data: prodRows, error: prodErr } = await auth.dbClient
    .from('digital_products')
    .select('*')
    .order('created_at', { ascending: false });

  if (prodErr) {
    if (isMissingTableError(prodErr)) {
      missingTables = true;
    }
  } else if (prodRows && prodRows.length > 0) {
    const parsed = prodRows
      .map((row) => normalizeDigitalProductRecord(row as Record<string, unknown>))
      .filter((item): item is NonNullable<typeof item> => Boolean(item));
    if (parsed.length > 0) {
      products = parsed;
    }
  }

  const { data: orderRows, error: orderErr } = await auth.dbClient
    .from('orders')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  if (orderErr) {
    if (isMissingTableError(orderErr)) {
      missingTables = true;
    }
  } else if (orderRows) {
    orders = orderRows
      .map((row) => normalizeDigitalOrderRecord(row as Record<string, unknown>))
      .filter((item): item is NonNullable<typeof item> => Boolean(item));
  }

  try {
    const storageClient = auth.adminClient ?? auth.dbClient;
    const { data: files } = await storageClient.storage
      .from(PREMIUM_MATERIALS_BUCKET)
      .list('', { limit: 30, sortBy: { column: 'updated_at', order: 'desc' } });
    if (Array.isArray(files)) {
      storageFiles = files
        .filter((f) => f.name && f.name !== '.emptyFolderPlaceholder')
        .map((f) => ({
          name: f.name,
          size: Number((f.metadata as { size?: number } | null)?.size ?? 0),
          updatedAt: f.updated_at ?? f.created_at ?? null,
        }));
    }
  } catch {
    // Ignore storage listing failure if bucket isn't provisioned yet
  }

  return NextResponse.json({
    ok: true,
    missingTables,
    products,
    orders,
    storageFiles,
    gatewayStatus: {
      payosConfigured: payos.configured,
      sepayConfigured: sepay.qrConfigured || sepay.webhookConfigured,
      hasServiceRoleKey: Boolean(auth.adminClient),
    },
  });
}

export async function PATCH(request: Request) {
  const auth = await authenticateBearerUser(request);
  if (!auth.user || !auth.dbClient) {
    return NextResponse.json(
      { ok: false, error: auth.errorMessage ?? 'Yêu cầu đăng nhập Quản trị viên.' },
      { status: auth.errorStatus }
    );
  }

  if (!auth.isAdmin) {
    return NextResponse.json(
      { ok: false, error: 'Chỉ tài khoản Quản trị viên mới có quyền cập nhật gói sản phẩm.' },
      { status: 403 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: 'Dữ liệu JSON không hợp lệ.' }, { status: 400 });
  }

  const slug =
    typeof body.slug === 'string' && body.slug.trim()
      ? body.slug.trim()
      : HSK1_30_PRODUCT_SLUG;

  const priceNum = Number(body.price_vnd);
  const origNum = Number(body.original_price_vnd);
  if (!Number.isFinite(priceNum) || priceNum < 1000) {
    return NextResponse.json(
      { ok: false, error: 'Giá bán tối thiểu là 1.000đ.' },
      { status: 400 }
    );
  }

  const cleanPrice = Math.round(priceNum);
  const cleanOriginal =
    Number.isFinite(origNum) && origNum >= cleanPrice ? Math.round(origNum) : cleanPrice;

  const cleanTitle =
    typeof body.title === 'string' && body.title.trim()
      ? body.title.trim()
      : DEFAULT_HSK1_PRODUCT.title;
  const cleanSubtitle =
    typeof body.subtitle === 'string' && body.subtitle.trim()
      ? body.subtitle.trim()
      : DEFAULT_HSK1_PRODUCT.subtitle;
  const cleanDescription =
    typeof body.description === 'string' && body.description.trim()
      ? body.description.trim()
      : DEFAULT_HSK1_PRODUCT.description;
  const cleanPdfPath = sanitizeStoragePath(body.pdf_storage_path);

  const { data: savedRow, error: saveErr } = await auth.dbClient
    .from('digital_products')
    .upsert(
      {
        slug,
        title: cleanTitle,
        subtitle: cleanSubtitle,
        description: cleanDescription,
        price_vnd: cleanPrice,
        original_price_vnd: cleanOriginal,
        features: DEFAULT_HSK1_PRODUCT.features,
        pdf_storage_path: cleanPdfPath,
        practice_route: DEFAULT_HSK1_PRODUCT.practice_route,
        is_active: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'slug' }
    )
    .select('*')
    .single();

  if (saveErr) {
    if (isMissingTableError(saveErr)) {
      return NextResponse.json(
        {
          ok: false,
          missingTable: true,
          error: 'Chưa có bảng digital_products trên Supabase. Vui lòng chạy SQL khởi tạo trước.',
        },
        { status: 503 }
      );
    }
    return NextResponse.json({ ok: false, error: saveErr.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    product: normalizeDigitalProductRecord(savedRow as Record<string, unknown>),
  });
}

export async function POST(request: Request) {
  const auth = await authenticateBearerUser(request);
  if (!auth.user || !auth.dbClient) {
    return NextResponse.json(
      { ok: false, error: auth.errorMessage ?? 'Yêu cầu đăng nhập Quản trị viên.' },
      { status: auth.errorStatus }
    );
  }

  if (!auth.isAdmin) {
    return NextResponse.json(
      { ok: false, error: 'Chỉ tài khoản Quản trị viên mới có quyền tải PDF lên Private Bucket.' },
      { status: 403 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Không đọc được tệp tải lên.' },
      { status: 400 }
    );
  }

  const file = formData.get('file');
  const productSlug =
    (typeof formData.get('productSlug') === 'string'
      ? (formData.get('productSlug') as string).trim()
      : '') || HSK1_30_PRODUCT_SLUG;

  if (!(file instanceof File)) {
    return NextResponse.json(
      { ok: false, error: 'Vui lòng chọn một tệp PDF hợp lệ.' },
      { status: 400 }
    );
  }

  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (ext !== 'pdf') {
    return NextResponse.json(
      { ok: false, error: 'Private Bucket chỉ chấp nhận tệp định dạng .pdf.' },
      { status: 400 }
    );
  }

  if (file.size <= 0 || file.size > MAX_PDF_BYTES) {
    return NextResponse.json(
      { ok: false, error: 'Dung lượng tệp PDF phải từ 1 byte đến tối đa 50MB.' },
      { status: 400 }
    );
  }

  const storageClient = auth.adminClient ?? auth.dbClient;

  // Ensure private bucket exists if service role key is configured
  if (auth.adminClient) {
    try {
      const { data: buckets } = await auth.adminClient.storage.listBuckets();
      const exists = buckets?.some((b) => b.id === PREMIUM_MATERIALS_BUCKET);
      if (!exists) {
        await auth.adminClient.storage.createBucket(PREMIUM_MATERIALS_BUCKET, {
          public: false,
          fileSizeLimit: MAX_PDF_BYTES,
          allowedMimeTypes: ['application/pdf'],
        });
      }
    } catch {
      // Continue and let upload attempt report exact storage state
    }
  }

  const safeSlugName = sanitizeStoragePath(
    `${productSlug}-${Date.now()}.pdf`
  );
  const fileBuffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadErr } = await storageClient.storage
    .from(PREMIUM_MATERIALS_BUCKET)
    .upload(safeSlugName, fileBuffer, {
      contentType: 'application/pdf',
      upsert: true,
    });

  if (uploadErr) {
    return NextResponse.json(
      {
        ok: false,
        error: `Lỗi tải PDF lên bucket "${PREMIUM_MATERIALS_BUCKET}": ${uploadErr.message}`,
      },
      { status: 500 }
    );
  }

  // Update pdf_storage_path on digital_products
  const { error: updateErr } = await auth.dbClient
    .from('digital_products')
    .update({
      pdf_storage_path: safeSlugName,
      updated_at: new Date().toISOString(),
    })
    .eq('slug', productSlug);

  if (updateErr && !isMissingTableError(updateErr)) {
    return NextResponse.json(
      { ok: false, error: `Đã tải file lên Storage nhưng lỗi cập nhật bảng: ${updateErr.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    storagePath: safeSlugName,
  });
}
