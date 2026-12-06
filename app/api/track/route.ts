import { NextResponse } from 'next/server';
import {
  classifyDeviceFromUserAgent,
  recordClickEventServer,
  recordVisitorSession,
  safeDecodeHeader,
} from '@/lib/analyticsStore';

function extractClientIp(request: Request): string {
  const xff = request.headers.get('x-forwarded-for');
  if (xff) {
    const first = xff.split(',')[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp.slice(0, 64);
  const cfIp = request.headers.get('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp.slice(0, 64);
  return '127.0.0.1';
}

function sanitizeShortString(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

export async function POST(request: Request) {
  let body: Record<string, unknown> = {};
  try {
    const rawText = await request.text();
    if (rawText && rawText.length <= 8192) {
      const parsed = JSON.parse(rawText) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        body = parsed as Record<string, unknown>;
      }
    }
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const kind = sanitizeShortString(body.kind, 20) || 'session';
  const sessionId = sanitizeShortString(body.sessionId, 80);
  if (!sessionId || !/^[A-Za-z0-9_-]{6,80}$/.test(sessionId)) {
    return NextResponse.json({ ok: false, error: 'Invalid sessionId' }, { status: 400 });
  }

  const ipAddress = extractClientIp(request);
  const city = safeDecodeHeader(request.headers.get('x-vercel-ip-city')).slice(0, 80);
  const region = safeDecodeHeader(
    request.headers.get('x-vercel-ip-country-region') || request.headers.get('x-vercel-ip-region')
  ).slice(0, 80);
  const country = safeDecodeHeader(
    request.headers.get('x-vercel-ip-country') || request.headers.get('cf-ipcountry')
  ).slice(0, 40);

  const ua = (request.headers.get('user-agent') ?? '').slice(0, 300);
  const deviceType = classifyDeviceFromUserAgent(ua);
  const path = sanitizeShortString(body.path, 200) || '/';

  if (kind === 'click') {
    const eventType = sanitizeShortString(body.eventType, 32) || 'button';
    const itemKey = sanitizeShortString(body.itemKey, 140) || path;
    const itemLabel = sanitizeShortString(body.itemLabel, 140) || itemKey;

    await recordClickEventServer({
      sessionId,
      eventType,
      itemKey,
      itemLabel,
      pagePath: path,
    });

    return NextResponse.json({ ok: true });
  }

  const rawDuration = Number(body.durationSeconds);
  const durationSeconds = Number.isFinite(rawDuration)
    ? Math.max(0, Math.min(86400, Math.floor(rawDuration)))
    : 0;

  await recordVisitorSession({
    sessionId,
    ipAddress,
    city,
    region,
    country,
    deviceType,
    userAgent: ua,
    entryPath: path,
    durationSeconds,
  });

  return NextResponse.json({ ok: true });
}
