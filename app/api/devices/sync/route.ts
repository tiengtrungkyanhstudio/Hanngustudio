import { NextResponse } from 'next/server';
import {
  MAX_DEVICES,
  MAX_DEVICE_REMOVALS_30_DAYS,
  normalizeUserDeviceRecord,
  sanitizeDeviceId,
  sanitizeDeviceName,
  type UserDeviceRecord,
} from '@/lib/deviceTracking';
import { authenticateBearerUser, isMissingTableError } from '@/lib/paymentServer';

export const runtime = 'nodejs';

async function fetchUserDeviceSnapshot(
  dbClient: NonNullable<Awaited<ReturnType<typeof authenticateBearerUser>>['dbClient']>,
  userId: string
): Promise<{
  missingTable: boolean;
  devices: UserDeviceRecord[];
  removalsUsedLast30Days: number;
  errorMessage?: string;
}> {
  const thirtyDaysAgoIso = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

  const [devRes, logRes] = await Promise.all([
    dbClient
      .from('user_devices')
      .select('*')
      .eq('user_id', userId)
      .order('last_active', { ascending: false }),
    dbClient
      .from('device_removal_logs')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .gte('removed_at', thirtyDaysAgoIso),
  ]);

  if (devRes.error) {
    if (isMissingTableError(devRes.error)) {
      return { missingTable: true, devices: [], removalsUsedLast30Days: 0 };
    }
    return {
      missingTable: false,
      devices: [],
      removalsUsedLast30Days: 0,
      errorMessage: devRes.error.message,
    };
  }

  const devices = (devRes.data ?? [])
    .map((row) => normalizeUserDeviceRecord(row as Record<string, unknown>))
    .filter((d): d is UserDeviceRecord => Boolean(d));

  const removalsUsedLast30Days =
    !logRes.error && typeof logRes.count === 'number' ? logRes.count : 0;

  return {
    missingTable: false,
    devices,
    removalsUsedLast30Days,
  };
}

export async function GET(request: Request) {
  const auth = await authenticateBearerUser(request);
  if (!auth.user || !auth.dbClient) {
    return NextResponse.json(
      { ok: false, allowed: false, limitReached: false, error: auth.errorMessage ?? 'Vui lòng đăng nhập.' },
      { status: auth.errorStatus }
    );
  }

  const snapshot = await fetchUserDeviceSnapshot(auth.dbClient, auth.user.id);
  if (snapshot.errorMessage) {
    return NextResponse.json(
      { ok: false, allowed: false, limitReached: false, error: snapshot.errorMessage },
      { status: 500 }
    );
  }

  if (auth.isAdmin) {
    return NextResponse.json({
      ok: true,
      exempt: true,
      allowed: true,
      limitReached: false,
      missingTable: snapshot.missingTable,
      devices: snapshot.devices,
      removalsUsedLast30Days: snapshot.removalsUsedLast30Days,
      maxDevices: MAX_DEVICES,
      maxRemovals30Days: MAX_DEVICE_REMOVALS_30_DAYS,
    });
  }

  const { searchParams } = new URL(request.url);
  const currentDeviceId = sanitizeDeviceId(searchParams.get('deviceId'));
  const isCurrentRegistered = Boolean(
    currentDeviceId && snapshot.devices.some((d) => d.device_id === currentDeviceId)
  );
  const limitReached =
    !snapshot.missingTable &&
    !isCurrentRegistered &&
    snapshot.devices.length >= MAX_DEVICES;

  return NextResponse.json({
    ok: true,
    exempt: false,
    allowed: !limitReached,
    limitReached,
    missingTable: snapshot.missingTable,
    currentDeviceId: currentDeviceId ?? undefined,
    devices: snapshot.devices,
    removalsUsedLast30Days: snapshot.removalsUsedLast30Days,
    maxDevices: MAX_DEVICES,
    maxRemovals30Days: MAX_DEVICE_REMOVALS_30_DAYS,
  });
}

export async function POST(request: Request) {
  const auth = await authenticateBearerUser(request);
  if (!auth.user || !auth.dbClient) {
    return NextResponse.json(
      { ok: false, allowed: false, limitReached: false, error: auth.errorMessage ?? 'Vui lòng đăng nhập.' },
      { status: auth.errorStatus }
    );
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { ok: false, allowed: false, limitReached: false, error: 'Dữ liệu thiết bị không hợp lệ.' },
      { status: 400 }
    );
  }

  const deviceId = sanitizeDeviceId(body.deviceId);
  const deviceName = sanitizeDeviceName(body.deviceName);
  if (!deviceId) {
    return NextResponse.json(
      { ok: false, allowed: false, limitReached: false, error: 'Thiếu mã định danh thiết bị hợp lệ.' },
      { status: 400 }
    );
  }

  // Admin account is always exempt from the 5-device limit
  if (auth.isAdmin) {
    const snapshot = await fetchUserDeviceSnapshot(auth.dbClient, auth.user.id);
    return NextResponse.json({
      ok: true,
      exempt: true,
      allowed: true,
      limitReached: false,
      missingTable: snapshot.missingTable,
      currentDeviceId: deviceId,
      devices: snapshot.devices,
      removalsUsedLast30Days: 0,
      maxDevices: MAX_DEVICES,
      maxRemovals30Days: MAX_DEVICE_REMOVALS_30_DAYS,
    });
  }

  const snapshot = await fetchUserDeviceSnapshot(auth.dbClient, auth.user.id);
  if (snapshot.errorMessage) {
    return NextResponse.json(
      { ok: false, allowed: false, limitReached: false, error: snapshot.errorMessage },
      { status: 500 }
    );
  }

  if (snapshot.missingTable) {
    return NextResponse.json({
      ok: true,
      exempt: false,
      allowed: true,
      limitReached: false,
      missingTable: true,
      currentDeviceId: deviceId,
      devices: [],
      removalsUsedLast30Days: 0,
      maxDevices: MAX_DEVICES,
      maxRemovals30Days: MAX_DEVICE_REMOVALS_30_DAYS,
    });
  }

  const nowIso = new Date().toISOString();
  const userEmail = auth.user.email?.trim() ?? '';
  const existing = snapshot.devices.find((d) => d.device_id === deviceId);

  if (existing) {
    await auth.dbClient
      .from('user_devices')
      .update({
        last_active: nowIso,
        device_name: deviceName,
        user_email: userEmail,
      })
      .eq('user_id', auth.user.id)
      .eq('device_id', deviceId);

    const refreshed = await fetchUserDeviceSnapshot(auth.dbClient, auth.user.id);
    return NextResponse.json({
      ok: true,
      exempt: false,
      allowed: true,
      limitReached: false,
      currentDeviceId: deviceId,
      devices: refreshed.devices,
      removalsUsedLast30Days: refreshed.removalsUsedLast30Days,
      maxDevices: MAX_DEVICES,
      maxRemovals30Days: MAX_DEVICE_REMOVALS_30_DAYS,
    });
  }

  if (snapshot.devices.length < MAX_DEVICES) {
    const { error: insertErr } = await auth.dbClient.from('user_devices').upsert(
      {
        user_id: auth.user.id,
        user_email: userEmail,
        device_id: deviceId,
        device_name: deviceName,
        last_active: nowIso,
      },
      { onConflict: 'user_id,device_id' }
    );

    if (insertErr) {
      return NextResponse.json(
        { ok: false, allowed: false, limitReached: false, error: insertErr.message },
        { status: 500 }
      );
    }

    const refreshed = await fetchUserDeviceSnapshot(auth.dbClient, auth.user.id);
    return NextResponse.json({
      ok: true,
      exempt: false,
      allowed: true,
      limitReached: false,
      currentDeviceId: deviceId,
      devices: refreshed.devices,
      removalsUsedLast30Days: refreshed.removalsUsedLast30Days,
      maxDevices: MAX_DEVICES,
      maxRemovals30Days: MAX_DEVICE_REMOVALS_30_DAYS,
    });
  }

  // Reached >= 5 devices and current device is not registered -> Lock access
  return NextResponse.json({
    ok: true,
    exempt: false,
    allowed: false,
    limitReached: true,
    currentDeviceId: deviceId,
    devices: snapshot.devices,
    removalsUsedLast30Days: snapshot.removalsUsedLast30Days,
    maxDevices: MAX_DEVICES,
    maxRemovals30Days: MAX_DEVICE_REMOVALS_30_DAYS,
  });
}
