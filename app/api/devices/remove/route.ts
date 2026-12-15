import { NextResponse } from 'next/server';
import {
  MAX_DEVICES,
  MAX_DEVICE_REMOVALS_30_DAYS,
  normalizeUserDeviceRecord,
  sanitizeDeviceId,
  sanitizeDeviceName,
  type UserDeviceRecord,
} from '@/lib/deviceTracking';
import {
  ADMIN_EMAIL,
  authenticateBearerUser,
  isMissingTableError,
} from '@/lib/paymentServer';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const auth = await authenticateBearerUser(request);
  if (!auth.user || !auth.dbClient) {
    return NextResponse.json(
      { ok: false, error: auth.errorMessage ?? 'Vui lòng đăng nhập để gỡ thiết bị.' },
      { status: auth.errorStatus }
    );
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Dữ liệu yêu cầu không hợp lệ.' },
      { status: 400 }
    );
  }

  const targetDeviceId = sanitizeDeviceId(body.targetDeviceId);
  const currentDeviceId = sanitizeDeviceId(body.currentDeviceId);
  const currentDeviceName = sanitizeDeviceName(body.currentDeviceName);

  if (!targetDeviceId) {
    return NextResponse.json(
      { ok: false, error: 'Mã thiết bị cần gỡ không hợp lệ.' },
      { status: 400 }
    );
  }

  const thirtyDaysAgoIso = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

  // 1. Check 30-day removal quota (max 2 removals per 30 days for non-Admin)
  const { count: removalCountRaw, error: countErr } = await auth.dbClient
    .from('device_removal_logs')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', auth.user.id)
    .gte('removed_at', thirtyDaysAgoIso);

  if (countErr) {
    if (isMissingTableError(countErr)) {
      return NextResponse.json(
        { ok: false, error: 'Chưa khởi tạo bảng quản lý thiết bị trên Supabase.' },
        { status: 503 }
      );
    }
    return NextResponse.json({ ok: false, error: countErr.message }, { status: 500 });
  }

  const removalsUsed = typeof removalCountRaw === 'number' ? removalCountRaw : 0;
  if (!auth.isAdmin && removalsUsed >= MAX_DEVICE_REMOVALS_30_DAYS) {
    return NextResponse.json(
      {
        ok: false,
        quotaExceeded: true,
        removalsUsedLast30Days: removalsUsed,
        maxRemovals30Days: MAX_DEVICE_REMOVALS_30_DAYS,
        error: `Bạn đã dùng hết ${MAX_DEVICE_REMOVALS_30_DAYS} lượt gỡ thiết bị trong 30 ngày gần nhất. Vui lòng liên hệ Admin (${ADMIN_EMAIL}) để được hỗ trợ.`,
      },
      { status: 429 }
    );
  }

  // 2. Verify target device belongs to current user
  const { data: targetRow, error: targetErr } = await auth.dbClient
    .from('user_devices')
    .select('*')
    .eq('user_id', auth.user.id)
    .eq('device_id', targetDeviceId)
    .maybeSingle();

  if (targetErr) {
    return NextResponse.json({ ok: false, error: targetErr.message }, { status: 500 });
  }
  if (!targetRow) {
    return NextResponse.json(
      { ok: false, error: 'Thiết bị cần gỡ không tồn tại hoặc đã được xóa trước đó.' },
      { status: 404 }
    );
  }

  // 3. Delete target device & log removal
  const { error: delErr } = await auth.dbClient
    .from('user_devices')
    .delete()
    .eq('user_id', auth.user.id)
    .eq('device_id', targetDeviceId);

  if (delErr) {
    return NextResponse.json({ ok: false, error: delErr.message }, { status: 500 });
  }

  await auth.dbClient.from('device_removal_logs').insert({
    user_id: auth.user.id,
    removed_device_id: targetDeviceId,
    removed_device_name: sanitizeDeviceName(
      (targetRow as Record<string, unknown>).device_name
    ),
    removed_at: new Date().toISOString(),
  });

  // 4. Register current device automatically if provided & capacity available
  const { data: remainingRows } = await auth.dbClient
    .from('user_devices')
    .select('*')
    .eq('user_id', auth.user.id)
    .order('last_active', { ascending: false });

  const remainingDevices = (remainingRows ?? [])
    .map((r) => normalizeUserDeviceRecord(r as Record<string, unknown>))
    .filter((d): d is UserDeviceRecord => Boolean(d));

  if (
    currentDeviceId &&
    currentDeviceId !== targetDeviceId &&
    !remainingDevices.some((d) => d.device_id === currentDeviceId) &&
    remainingDevices.length < MAX_DEVICES
  ) {
    await auth.dbClient.from('user_devices').upsert(
      {
        user_id: auth.user.id,
        user_email: auth.user.email?.trim() ?? '',
        device_id: currentDeviceId,
        device_name: currentDeviceName,
        last_active: new Date().toISOString(),
      },
      { onConflict: 'user_id,device_id' }
    );
  }

  const { data: finalRows } = await auth.dbClient
    .from('user_devices')
    .select('*')
    .eq('user_id', auth.user.id)
    .order('last_active', { ascending: false });

  const finalDevices = (finalRows ?? [])
    .map((r) => normalizeUserDeviceRecord(r as Record<string, unknown>))
    .filter((d): d is UserDeviceRecord => Boolean(d));

  const isCurrentAllowed = Boolean(
    auth.isAdmin ||
      !currentDeviceId ||
      finalDevices.some((d) => d.device_id === currentDeviceId) ||
      finalDevices.length < MAX_DEVICES
  );

  return NextResponse.json({
    ok: true,
    allowed: isCurrentAllowed,
    limitReached: !isCurrentAllowed,
    devices: finalDevices,
    removalsUsedLast30Days: removalsUsed + 1,
    maxDevices: MAX_DEVICES,
    maxRemovals30Days: MAX_DEVICE_REMOVALS_30_DAYS,
  });
}
