import { NextResponse } from 'next/server';
import {
  normalizeActivationCodeRecord,
  normalizeCodeRedemptionRecord,
  sanitizeActivationCodeText,
} from '@/lib/activationCodes';
import { HSK1_30_PRODUCT_SLUG } from '@/lib/digitalProducts';
import { authenticateBearerUser, isMissingTableError } from '@/lib/paymentServer';

export const runtime = 'nodejs';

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
      { ok: false, error: 'Chỉ Quản trị viên mới có quyền truy cập danh sách mã kích hoạt.' },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const codeId = searchParams.get('codeId')?.trim() ?? '';

  if (codeId) {
    const { data: redRows, error: redErr } = await auth.dbClient
      .from('code_redemptions')
      .select('*')
      .eq('code_id', codeId)
      .order('redeemed_at', { ascending: false })
      .limit(100);

    if (redErr) {
      if (isMissingTableError(redErr)) {
        return NextResponse.json({ ok: true, missingTable: true, redemptions: [] });
      }
      return NextResponse.json({ ok: false, error: redErr.message }, { status: 500 });
    }

    const redemptions = (redRows ?? [])
      .map((r) => normalizeCodeRedemptionRecord(r as Record<string, unknown>))
      .filter((r): r is NonNullable<typeof r> => Boolean(r));

    return NextResponse.json({ ok: true, redemptions });
  }

  const { data: codeRows, error: codeErr } = await auth.dbClient
    .from('activation_codes')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(200);

  if (codeErr) {
    if (isMissingTableError(codeErr)) {
      return NextResponse.json({ ok: true, missingTable: true, codes: [] });
    }
    return NextResponse.json({ ok: false, error: codeErr.message }, { status: 500 });
  }

  const codes = (codeRows ?? [])
    .map((r) => normalizeActivationCodeRecord(r as Record<string, unknown>))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  return NextResponse.json({ ok: true, missingTable: false, codes });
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
      { ok: false, error: 'Chỉ Quản trị viên mới có quyền tạo mã kích hoạt.' },
      { status: 403 }
    );
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: 'Dữ liệu JSON không hợp lệ.' }, { status: 400 });
  }

  const code = sanitizeActivationCodeText(body.code);
  if (code.length < 4) {
    return NextResponse.json(
      { ok: false, error: 'Tên mã kích hoạt phải có ít nhất 4 ký tự (A–Z, 0–9, dấu gạch ngang).' },
      { status: 400 }
    );
  }

  const maxUsesNum = Number(body.max_uses);
  if (!Number.isFinite(maxUsesNum) || maxUsesNum < 1 || maxUsesNum > 500) {
    return NextResponse.json(
      { ok: false, error: 'Số lượt sử dụng tối đa phải từ 1 đến 500.' },
      { status: 400 }
    );
  }

  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 200) : '';
  let expiresAt: string | null = null;
  if (typeof body.expires_at === 'string' && body.expires_at.trim()) {
    const dt = new Date(body.expires_at.trim());
    if (!Number.isNaN(dt.getTime())) {
      expiresAt = dt.toISOString();
    }
  }

  const { data: inserted, error: insertErr } = await auth.dbClient
    .from('activation_codes')
    .insert({
      code,
      product_slug: HSK1_30_PRODUCT_SLUG,
      max_uses: Math.round(maxUsesNum),
      used_count: 0,
      note,
      is_active: true,
      expires_at: expiresAt,
    })
    .select('*')
    .single();

  if (insertErr) {
    if (isMissingTableError(insertErr)) {
      return NextResponse.json(
        {
          ok: false,
          missingTable: true,
          error: 'Chưa có bảng activation_codes trên Supabase. Hãy chạy đoạn SQL khởi tạo trước.',
        },
        { status: 503 }
      );
    }
    if (insertErr.code === '23505') {
      return NextResponse.json(
        { ok: false, error: `Mã "${code}" đã tồn tại. Vui lòng chọn tên mã khác.` },
        { status: 409 }
      );
    }
    return NextResponse.json({ ok: false, error: insertErr.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    code: normalizeActivationCodeRecord(inserted as Record<string, unknown>),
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
      { ok: false, error: 'Chỉ Quản trị viên mới có quyền chỉnh sửa mã kích hoạt.' },
      { status: 403 }
    );
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: 'Dữ liệu JSON không hợp lệ.' }, { status: 400 });
  }

  const id = typeof body.id === 'string' ? body.id.trim() : '';
  if (!id) {
    return NextResponse.json({ ok: false, error: 'Thiếu ID mã kích hoạt.' }, { status: 400 });
  }

  const updateFields: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (body.code !== undefined) {
    const cleanCode = sanitizeActivationCodeText(body.code);
    if (cleanCode.length < 4) {
      return NextResponse.json(
        { ok: false, error: 'Tên mã kích hoạt phải có ít nhất 4 ký tự.' },
        { status: 400 }
      );
    }
    updateFields.code = cleanCode;
  }

  if (body.max_uses !== undefined) {
    const maxUsesNum = Number(body.max_uses);
    if (!Number.isFinite(maxUsesNum) || maxUsesNum < 1 || maxUsesNum > 500) {
      return NextResponse.json(
        { ok: false, error: 'Số lượt sử dụng tối đa phải từ 1 đến 500.' },
        { status: 400 }
      );
    }
    updateFields.max_uses = Math.round(maxUsesNum);
  }

  if (body.note !== undefined) {
    updateFields.note = typeof body.note === 'string' ? body.note.trim().slice(0, 200) : '';
  }

  if (body.is_active !== undefined) {
    updateFields.is_active = Boolean(body.is_active);
  }

  if (body.expires_at !== undefined) {
    if (!body.expires_at) {
      updateFields.expires_at = null;
    } else if (typeof body.expires_at === 'string' && body.expires_at.trim()) {
      const dt = new Date(body.expires_at.trim());
      if (!Number.isNaN(dt.getTime())) {
        updateFields.expires_at = dt.toISOString();
      }
    }
  }

  const { data: updated, error: updateErr } = await auth.dbClient
    .from('activation_codes')
    .update(updateFields)
    .eq('id', id)
    .select('*')
    .single();

  if (updateErr) {
    if (updateErr.code === '23505') {
      return NextResponse.json(
        { ok: false, error: 'Tên mã mới bị trùng với một mã đã có sẵn.' },
        { status: 409 }
      );
    }
    return NextResponse.json({ ok: false, error: updateErr.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    code: normalizeActivationCodeRecord(updated as Record<string, unknown>),
  });
}

export async function DELETE(request: Request) {
  const auth = await authenticateBearerUser(request);
  if (!auth.user || !auth.dbClient) {
    return NextResponse.json(
      { ok: false, error: auth.errorMessage ?? 'Yêu cầu đăng nhập Quản trị viên.' },
      { status: auth.errorStatus }
    );
  }

  if (!auth.isAdmin) {
    return NextResponse.json(
      { ok: false, error: 'Chỉ Quản trị viên mới có quyền xóa mã kích hoạt.' },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id')?.trim() ?? '';
  if (!id) {
    return NextResponse.json({ ok: false, error: 'Thiếu ID mã kích hoạt cần xóa.' }, { status: 400 });
  }

  const { error: delErr } = await auth.dbClient
    .from('activation_codes')
    .delete()
    .eq('id', id);

  if (delErr) {
    return NextResponse.json({ ok: false, error: delErr.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
