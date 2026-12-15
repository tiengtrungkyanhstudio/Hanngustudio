import { NextResponse } from 'next/server';
import { authenticateBearerUser, isMissingTableError } from '@/lib/paymentServer';
import { slugifyVietnamese } from '@/lib/types';
import {
  SITE_BACKGROUNDS_BUCKET,
  normalizeVipBackgroundRecord,
  normalizeVipTextContrast,
} from '@/lib/vipThemes';

export const runtime = 'nodejs';

const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const ALLOWED_IMAGE_MIME_TYPES = new Map<string, string>([
  ['image/jpeg', 'jpg'],
  ['image/jpg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);

function isValidUuid(raw: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    raw
  );
}

export async function GET(request: Request) {
  const auth = await authenticateBearerUser(request);
  if (!auth.user || !auth.dbClient) {
    return NextResponse.json(
      { ok: false, error: auth.errorMessage ?? 'Vui lòng đăng nhập.' },
      { status: auth.errorStatus }
    );
  }

  if (!auth.isAdmin) {
    return NextResponse.json(
      { ok: false, error: 'Chỉ quản trị viên mới có quyền quản lý hình nền VIP.' },
      { status: 403 }
    );
  }

  const { data, error } = await auth.dbClient
    .from('vip_backgrounds')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(60);

  if (error) {
    if (isMissingTableError(error)) {
      return NextResponse.json({ ok: true, items: [], missingTable: true });
    }
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  const items = (data ?? [])
    .map((row) => normalizeVipBackgroundRecord(row as Record<string, unknown>))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  return NextResponse.json({ ok: true, items, missingTable: false });
}

export async function POST(request: Request) {
  const auth = await authenticateBearerUser(request);
  if (!auth.user || !auth.dbClient) {
    return NextResponse.json(
      { ok: false, error: auth.errorMessage ?? 'Vui lòng đăng nhập.' },
      { status: auth.errorStatus }
    );
  }

  if (!auth.isAdmin) {
    return NextResponse.json(
      { ok: false, error: 'Chỉ quản trị viên mới có quyền tải lên hình nền VIP.' },
      { status: 403 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Dữ liệu biểu mẫu tải lên không hợp lệ.' },
      { status: 400 }
    );
  }

  const rawName = formData.get('name');
  const themeName = typeof rawName === 'string' ? rawName.trim() : '';
  if (!themeName || themeName.length > 80) {
    return NextResponse.json(
      { ok: false, error: 'Vui lòng nhập Tên giao diện (tối đa 80 ký tự).' },
      { status: 400 }
    );
  }

  const rawContrast = formData.get('textContrast');
  const textContrast = normalizeVipTextContrast(rawContrast);

  const fileEntry = formData.get('file');
  if (!(fileEntry instanceof File) || fileEntry.size === 0) {
    return NextResponse.json(
      { ok: false, error: 'Vui lòng chọn tệp ảnh hợp lệ để tải lên.' },
      { status: 400 }
    );
  }

  const mimeLower = fileEntry.type.toLowerCase();
  const ext = ALLOWED_IMAGE_MIME_TYPES.get(mimeLower);
  if (!ext) {
    return NextResponse.json(
      { ok: false, error: 'Chỉ hỗ trợ định dạng ảnh JPG, PNG hoặc WebP.' },
      { status: 400 }
    );
  }

  if (fileEntry.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json(
      { ok: false, error: 'Ảnh vượt quá giới hạn 8MB. Vui lòng chọn ảnh nhẹ hơn.' },
      { status: 400 }
    );
  }

  const storageClient = auth.adminClient ?? auth.dbClient;
  const cleanSlug = slugifyVietnamese(themeName) || 'vip-theme';
  const safePath = `themes/${Date.now()}-${cleanSlug.slice(0, 32)}.${ext}`;
  const fileBuffer = Buffer.from(await fileEntry.arrayBuffer());

  if (auth.adminClient) {
    await auth.adminClient.storage
      .createBucket(SITE_BACKGROUNDS_BUCKET, { public: true })
      .catch(() => null);
  }

  const { error: uploadError } = await storageClient.storage
    .from(SITE_BACKGROUNDS_BUCKET)
    .upload(safePath, fileBuffer, {
      contentType: mimeLower,
      cacheControl: '86400',
      upsert: false,
    });

  if (uploadError) {
    return NextResponse.json(
      {
        ok: false,
        error: `Không thể lưu ảnh vào kho lưu trữ (${uploadError.message}). Hãy chắc chắn bạn đã chạy SQL tạo bucket 'site-backgrounds'.`,
      },
      { status: 500 }
    );
  }

  const { data: publicUrlData } = storageClient.storage
    .from(SITE_BACKGROUNDS_BUCKET)
    .getPublicUrl(safePath);

  const imageUrl = publicUrlData?.publicUrl ?? '';
  if (!imageUrl) {
    return NextResponse.json(
      { ok: false, error: 'Không lấy được đường dẫn công khai của ảnh vừa tải lên.' },
      { status: 500 }
    );
  }

  const { data: insertedRow, error: insertErr } = await auth.dbClient
    .from('vip_backgrounds')
    .insert({
      name: themeName,
      image_url: imageUrl,
      storage_path: safePath,
      text_contrast: textContrast,
      is_active: true,
    })
    .select('*')
    .single();

  if (insertErr) {
    await storageClient.storage
      .from(SITE_BACKGROUNDS_BUCKET)
      .remove([safePath])
      .catch(() => null);

    if (isMissingTableError(insertErr)) {
      return NextResponse.json({ ok: false, missingTable: true, error: 'Chưa khởi tạo bảng vip_backgrounds.' }, { status: 400 });
    }
    return NextResponse.json({ ok: false, error: insertErr.message }, { status: 500 });
  }

  const item = normalizeVipBackgroundRecord(insertedRow as Record<string, unknown>);
  return NextResponse.json({ ok: true, item });
}

export async function PATCH(request: Request) {
  const auth = await authenticateBearerUser(request);
  if (!auth.user || !auth.dbClient) {
    return NextResponse.json(
      { ok: false, error: auth.errorMessage ?? 'Vui lòng đăng nhập.' },
      { status: auth.errorStatus }
    );
  }

  if (!auth.isAdmin) {
    return NextResponse.json(
      { ok: false, error: 'Không có quyền quản trị.' },
      { status: 403 }
    );
  }

  let body: { id?: unknown; is_active?: unknown; text_contrast?: unknown; name?: unknown } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: 'Dữ liệu không hợp lệ.' }, { status: 400 });
  }

  const id = typeof body.id === 'string' ? body.id.trim() : '';
  if (!isValidUuid(id)) {
    return NextResponse.json({ ok: false, error: 'ID giao diện không hợp lệ.' }, { status: 400 });
  }

  const updates: Record<string, unknown> = {};
  if (typeof body.is_active === 'boolean') {
    updates.is_active = body.is_active;
  }
  if (body.text_contrast === 'light' || body.text_contrast === 'dark') {
    updates.text_contrast = body.text_contrast;
  }
  if (typeof body.name === 'string' && body.name.trim()) {
    updates.name = body.name.trim().slice(0, 80);
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ ok: false, error: 'Không có trường nào cần cập nhật.' }, { status: 400 });
  }

  const { data, error } = await auth.dbClient
    .from('vip_backgrounds')
    .update(updates)
    .eq('id', id)
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    item: normalizeVipBackgroundRecord(data as Record<string, unknown>),
  });
}

export async function DELETE(request: Request) {
  const auth = await authenticateBearerUser(request);
  if (!auth.user || !auth.dbClient) {
    return NextResponse.json(
      { ok: false, error: auth.errorMessage ?? 'Vui lòng đăng nhập.' },
      { status: auth.errorStatus }
    );
  }

  if (!auth.isAdmin) {
    return NextResponse.json(
      { ok: false, error: 'Không có quyền quản trị.' },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id')?.trim() ?? '';
  if (!isValidUuid(id)) {
    return NextResponse.json({ ok: false, error: 'ID giao diện không hợp lệ.' }, { status: 400 });
  }

  const { data: existing, error: fetchErr } = await auth.dbClient
    .from('vip_backgrounds')
    .select('id, storage_path')
    .eq('id', id)
    .maybeSingle();

  if (fetchErr) {
    return NextResponse.json({ ok: false, error: fetchErr.message }, { status: 500 });
  }

  const { error: deleteErr } = await auth.dbClient
    .from('vip_backgrounds')
    .delete()
    .eq('id', id);

  if (deleteErr) {
    return NextResponse.json({ ok: false, error: deleteErr.message }, { status: 500 });
  }

  const storagePath =
    existing && typeof existing.storage_path === 'string'
      ? existing.storage_path.trim()
      : '';
  if (storagePath) {
    const storageClient = auth.adminClient ?? auth.dbClient;
    await storageClient.storage
      .from(SITE_BACKGROUNDS_BUCKET)
      .remove([storagePath])
      .catch(() => null);
  }

  return NextResponse.json({ ok: true, id });
}
