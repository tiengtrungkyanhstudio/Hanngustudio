import { NextResponse } from 'next/server';
import {
  MAX_DEVICES,
  MAX_DEVICE_REMOVALS_30_DAYS,
  normalizeUserDeviceRecord,
  sanitizeDeviceId,
  type UserDeviceRecord,
} from '@/lib/deviceTracking';
import { authenticateBearerUser, isMissingTableError } from '@/lib/paymentServer';

export const runtime = 'nodejs';

export interface AdminUserDeviceGroup {
  userId: string;
  userEmail: string;
  fullName: string;
  devices: UserDeviceRecord[];
  removalsLast30Days: number;
}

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
      { ok: false, error: 'Chỉ tài khoản Quản trị viên mới có quyền xem danh sách thiết bị.' },
      { status: 403 }
    );
  }

  const thirtyDaysAgoIso = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

  const [devRes, logRes, profRes] = await Promise.all([
    auth.dbClient
      .from('user_devices')
      .select('*')
      .order('last_active', { ascending: false })
      .limit(500),
    auth.dbClient
      .from('device_removal_logs')
      .select('user_id, removed_at')
      .gte('removed_at', thirtyDaysAgoIso),
    auth.dbClient.from('profiles').select('id, email, full_name').limit(500),
  ]);

  if (devRes.error) {
    if (isMissingTableError(devRes.error)) {
      return NextResponse.json({
        ok: true,
        missingTable: true,
        users: [],
        maxDevices: MAX_DEVICES,
        maxRemovals30Days: MAX_DEVICE_REMOVALS_30_DAYS,
      });
    }
    return NextResponse.json({ ok: false, error: devRes.error.message }, { status: 500 });
  }

  const profileMap = new Map<string, { email: string; fullName: string }>();
  if (!profRes.error && Array.isArray(profRes.data)) {
    for (const p of profRes.data) {
      const id = typeof p.id === 'string' ? p.id : '';
      if (!id) continue;
      profileMap.set(id, {
        email: typeof p.email === 'string' ? p.email : '',
        fullName: typeof p.full_name === 'string' ? p.full_name : '',
      });
    }
  }

  const removalCountMap = new Map<string, number>();
  if (!logRes.error && Array.isArray(logRes.data)) {
    for (const row of logRes.data) {
      const uid = typeof row.user_id === 'string' ? row.user_id : '';
      if (!uid) continue;
      removalCountMap.set(uid, (removalCountMap.get(uid) ?? 0) + 1);
    }
  }

  const groupMap = new Map<string, AdminUserDeviceGroup>();
  for (const raw of devRes.data ?? []) {
    const dev = normalizeUserDeviceRecord(raw as Record<string, unknown>);
    if (!dev) continue;
    const prof = profileMap.get(dev.user_id);
    const existing = groupMap.get(dev.user_id);
    if (existing) {
      existing.devices.push(dev);
      if (!existing.userEmail && dev.user_email) {
        existing.userEmail = dev.user_email;
      }
    } else {
      groupMap.set(dev.user_id, {
        userId: dev.user_id,
        userEmail: prof?.email || dev.user_email || '',
        fullName: prof?.fullName || '',
        devices: [dev],
        removalsLast30Days: removalCountMap.get(dev.user_id) ?? 0,
      });
    }
  }

  const users = Array.from(groupMap.values()).sort(
    (a, b) => b.devices.length - a.devices.length
  );

  return NextResponse.json({
    ok: true,
    missingTable: false,
    users,
    maxDevices: MAX_DEVICES,
    maxRemovals30Days: MAX_DEVICE_REMOVALS_30_DAYS,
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
      { ok: false, error: 'Chỉ tài khoản Quản trị viên mới có quyền đặt lại thiết bị học viên.' },
      { status: 403 }
    );
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: 'Dữ liệu JSON không hợp lệ.' }, { status: 400 });
  }

  const action = typeof body.action === 'string' ? body.action.trim() : '';
  const targetUserId = typeof body.userId === 'string' ? body.userId.trim() : '';

  if (!targetUserId || !/^[0-9a-f-]{16,64}$/i.test(targetUserId)) {
    return NextResponse.json(
      { ok: false, error: 'Mã tài khoản học viên không hợp lệ.' },
      { status: 400 }
    );
  }

  if (action === 'remove_device') {
    const deviceId = sanitizeDeviceId(body.deviceId);
    if (!deviceId) {
      return NextResponse.json(
        { ok: false, error: 'Mã thiết bị không hợp lệ.' },
        { status: 400 }
      );
    }

    const { error: delErr } = await auth.dbClient
      .from('user_devices')
      .delete()
      .eq('user_id', targetUserId)
      .eq('device_id', deviceId);

    if (delErr) {
      return NextResponse.json({ ok: false, error: delErr.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      message: 'Đã gỡ thiết bị đã chọn khỏi tài khoản học viên.',
    });
  }

  if (action === 'reset_user') {
    const [delDevRes, delLogRes] = await Promise.all([
      auth.dbClient.from('user_devices').delete().eq('user_id', targetUserId),
      auth.dbClient.from('device_removal_logs').delete().eq('user_id', targetUserId),
    ]);

    if (delDevRes.error) {
      return NextResponse.json({ ok: false, error: delDevRes.error.message }, { status: 500 });
    }
    if (delLogRes.error && !isMissingTableError(delLogRes.error)) {
      return NextResponse.json({ ok: false, error: delLogRes.error.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      message: 'Đã đặt lại toàn bộ thiết bị và lượt đổi trong 30 ngày cho học viên.',
    });
  }

  return NextResponse.json({ ok: false, error: 'Hành động không hợp lệ.' }, { status: 400 });
}
