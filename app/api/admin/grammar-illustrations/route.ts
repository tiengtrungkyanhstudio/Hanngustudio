import { NextResponse } from 'next/server';
import {
  GRAMMAR_DIAGRAM_OPTIONS,
  GRAMMAR_ILLUSTRATIONS_BUCKET,
  normalizeGrammarIllustrationRecord,
} from '@/lib/grammarIllustrations';
import { authenticateBearerUser, isMissingTableError } from '@/lib/paymentServer';

export const runtime = 'nodejs';

const MAX_UPLOAD_BYTES = 6 * 1024 * 1024;
const ALLOWED_IMAGE_MIME_TYPES = new Map<string, string>([
  ['image/jpeg', 'jpg'],
  ['image/jpg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);

const VALID_GRAMMAR_KEYS = new Set(GRAMMAR_DIAGRAM_OPTIONS.map((item) => item.key));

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
      { ok: false, error: 'Chỉ quản trị viên mới có quyền quản lý ảnh minh họa ngữ pháp.' },
      { status: 403 }
    );
  }

  const { data, error } = await auth.dbClient
    .from('grammar_illustrations')
    .select('*')
    .order('grammar_key', { ascending: true });

  if (error) {
    if (isMissingTableError(error)) {
      return NextResponse.json({ ok: true, items: [], missingTable: true });
    }
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  const items = (data ?? [])
    .map((row) => normalizeGrammarIllustrationRecord(row as Record<string, unknown>))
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
      { ok: false, error: 'Chỉ quản trị viên mới có quyền tải lên ảnh minh họa ngữ pháp.' },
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

  const rawKey = formData.get('grammarKey');
  const grammarKey = typeof rawKey === 'string' ? rawKey.trim() : '';
  if (!grammarKey || !VALID_GRAMMAR_KEYS.has(grammarKey)) {
    return NextResponse.json(
      { ok: false, error: 'Mã cấu trúc ngữ pháp không hợp lệ.' },
      { status: 400 }
    );
  }

  const rawTitle = formData.get('title');
  const optionMeta = GRAMMAR_DIAGRAM_OPTIONS.find((item) => item.key === grammarKey);
  const title =
    typeof rawTitle === 'string' && rawTitle.trim()
      ? rawTitle.trim().slice(0, 120)
      : optionMeta?.label ?? grammarKey;

  const fileEntry = formData.get('file');
  if (!(fileEntry instanceof File) || fileEntry.size === 0) {
    return NextResponse.json(
      { ok: false, error: 'Vui lòng chọn tệp ảnh minh họa hợp lệ.' },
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
      { ok: false, error: 'Ảnh vượt quá giới hạn 6MB. Vui lòng chọn ảnh nhẹ hơn.' },
      { status: 400 }
    );
  }

  const storageClient = auth.adminClient ?? auth.dbClient;
  const safePath = `${grammarKey}/${Date.now()}.${ext}`;
  const fileBuffer = Buffer.from(await fileEntry.arrayBuffer());

  if (auth.adminClient) {
    await auth.adminClient.storage
      .createBucket(GRAMMAR_ILLUSTRATIONS_BUCKET, { public: true })
      .catch(() => null);
  }

  const { data: prevRow } = await auth.dbClient
    .from('grammar_illustrations')
    .select('storage_path')
    .eq('grammar_key', grammarKey)
    .maybeSingle();

  const { error: uploadError } = await storageClient.storage
    .from(GRAMMAR_ILLUSTRATIONS_BUCKET)
    .upload(safePath, fileBuffer, {
      contentType: mimeLower,
      cacheControl: '86400',
      upsert: true,
    });

  if (uploadError) {
    return NextResponse.json(
      {
        ok: false,
        error: `Không thể lưu ảnh vào bucket '${GRAMMAR_ILLUSTRATIONS_BUCKET}' (${uploadError.message}). Hãy chạy SQL nâng cấp trên Supabase.`,
      },
      { status: 500 }
    );
  }

  const { data: publicUrlData } = storageClient.storage
    .from(GRAMMAR_ILLUSTRATIONS_BUCKET)
    .getPublicUrl(safePath);

  const imageUrl = publicUrlData?.publicUrl ?? '';
  if (!imageUrl) {
    return NextResponse.json(
      { ok: false, error: 'Không lấy được đường dẫn công khai của ảnh vừa tải lên.' },
      { status: 500 }
    );
  }

  const { data: upsertedRow, error: upsertErr } = await auth.dbClient
    .from('grammar_illustrations')
    .upsert(
      {
        grammar_key: grammarKey,
        title,
        image_url: imageUrl,
        storage_path: safePath,
        is_active: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'grammar_key' }
    )
    .select('*')
    .single();

  if (upsertErr) {
    await storageClient.storage
      .from(GRAMMAR_ILLUSTRATIONS_BUCKET)
      .remove([safePath])
      .catch(() => null);

    if (isMissingTableError(upsertErr)) {
      return NextResponse.json(
        { ok: false, missingTable: true, error: 'Chưa khởi tạo bảng grammar_illustrations.' },
        { status: 400 }
      );
    }
    return NextResponse.json({ ok: false, error: upsertErr.message }, { status: 500 });
  }

  const prevPath =
    prevRow && typeof prevRow.storage_path === 'string' ? prevRow.storage_path.trim() : '';
  if (prevPath && prevPath !== safePath) {
    await storageClient.storage
      .from(GRAMMAR_ILLUSTRATIONS_BUCKET)
      .remove([prevPath])
      .catch(() => null);
  }

  const item = normalizeGrammarIllustrationRecord(upsertedRow as Record<string, unknown>);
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

  let body: { id?: unknown; is_active?: unknown } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: 'Dữ liệu không hợp lệ.' }, { status: 400 });
  }

  const id = typeof body.id === 'string' ? body.id.trim() : '';
  if (!isValidUuid(id) || typeof body.is_active !== 'boolean') {
    return NextResponse.json({ ok: false, error: 'Tham số cập nhật không hợp lệ.' }, { status: 400 });
  }

  const { data, error } = await auth.dbClient
    .from('grammar_illustrations')
    .update({ is_active: body.is_active, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    item: normalizeGrammarIllustrationRecord(data as Record<string, unknown>),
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
    return NextResponse.json({ ok: false, error: 'ID minh họa không hợp lệ.' }, { status: 400 });
  }

  const { data: existing, error: fetchErr } = await auth.dbClient
    .from('grammar_illustrations')
    .select('id, storage_path')
    .eq('id', id)
    .maybeSingle();

  if (fetchErr) {
    return NextResponse.json({ ok: false, error: fetchErr.message }, { status: 500 });
  }

  const { error: deleteErr } = await auth.dbClient
    .from('grammar_illustrations')
    .delete()
    .eq('id', id);

  if (deleteErr) {
    return NextResponse.json({ ok: false, error: deleteErr.message }, { status: 500 });
  }

  const storagePath =
    existing && typeof existing.storage_path === 'string' ? existing.storage_path.trim() : '';
  if (storagePath) {
    const storageClient = auth.adminClient ?? auth.dbClient;
    await storageClient.storage
      .from(GRAMMAR_ILLUSTRATIONS_BUCKET)
      .remove([storagePath])
      .catch(() => null);
  }

  return NextResponse.json({ ok: true, id });
}
