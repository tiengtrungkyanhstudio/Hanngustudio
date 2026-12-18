import { NextResponse } from 'next/server';
import {
  authenticateBearerUser,
  verifyUserUnlockedNddvLevels,
} from '@/lib/paymentServer';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  const auth = await authenticateBearerUser(request);
  if (!auth.user || !auth.dbClient) {
    return NextResponse.json(
      { ok: false, error: auth.errorMessage ?? 'Vui lòng đăng nhập.' },
      { status: auth.errorStatus }
    );
  }

  const result = await verifyUserUnlockedNddvLevels(
    auth.dbClient,
    auth.user.id,
    auth.isAdmin
  );

  return NextResponse.json({
    ok: true,
    isAdmin: auth.isAdmin,
    ...result,
  });
}
