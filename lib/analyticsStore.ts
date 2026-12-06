import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createServerSupabaseClient, getSupabaseConfig, isSupabaseConfigured } from '@/lib/supabase';

export interface VisitorSessionRecord {
  session_id: string;
  ip_address: string;
  city: string;
  region: string;
  country: string;
  device_type: 'iPhone' | 'iPad' | 'Android' | 'Máy tính';
  user_agent: string;
  entry_path: string;
  duration_seconds: number;
  last_seen_at: string;
  created_at: string;
}

export interface ClickEventRecord {
  id: string;
  session_id: string;
  event_type: string;
  item_key: string;
  item_label: string;
  page_path: string;
  created_at: string;
}

export interface ClickRankingRow {
  item_key: string;
  item_label: string;
  event_type: string;
  clicks: number;
}

export interface TodayAnalyticsReport {
  dateLabelVi: string;
  totalVisitorsToday: number;
  avgDurationSeconds: number;
  topClickedItems: ClickRankingRow[];
  recentSessions: VisitorSessionRecord[];
  missingTables: boolean;
  usedMemoryFallback: boolean;
}

export const ANALYTICS_SETUP_SQL = `-- 1. Bảng lưu phiên truy cập & thời gian ở lại web (visitor_sessions)
CREATE TABLE IF NOT EXISTS public.visitor_sessions (
  session_id text PRIMARY KEY,
  ip_address text NOT NULL DEFAULT '127.0.0.1',
  city text NOT NULL DEFAULT '',
  region text NOT NULL DEFAULT '',
  country text NOT NULL DEFAULT '',
  device_type text NOT NULL DEFAULT 'Máy tính',
  user_agent text NOT NULL DEFAULT '',
  entry_path text NOT NULL DEFAULT '/',
  duration_seconds integer NOT NULL DEFAULT 0,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_visitor_sessions_created_at ON public.visitor_sessions (created_at DESC);

ALTER TABLE public.visitor_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can insert visitor sessions" ON public.visitor_sessions;
CREATE POLICY "Public can insert visitor sessions"
  ON public.visitor_sessions FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Public can update visitor sessions" ON public.visitor_sessions;
CREATE POLICY "Public can update visitor sessions"
  ON public.visitor_sessions FOR UPDATE USING (true) WITH CHECK (duration_seconds >= 0);

DROP POLICY IF EXISTS "Admin email can view visitor sessions" ON public.visitor_sessions;
CREATE POLICY "Admin email can view visitor sessions"
  ON public.visitor_sessions FOR SELECT
  USING (
    lower(coalesce(auth.jwt() ->> 'email', '')) = 'truongduckyanh@gmail.com'
  );

-- 2. Bảng lưu lượt bấm vào bài học, tài liệu, nút Thảo luận & CTA (click_events)
CREATE TABLE IF NOT EXISTS public.click_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id text NOT NULL,
  event_type text NOT NULL DEFAULT 'button',
  item_key text NOT NULL,
  item_label text NOT NULL,
  page_path text NOT NULL DEFAULT '/',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_click_events_created_at ON public.click_events (created_at DESC);

ALTER TABLE public.click_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can insert click events" ON public.click_events;
CREATE POLICY "Public can insert click events"
  ON public.click_events FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Admin email can view click events" ON public.click_events;
CREATE POLICY "Admin email can view click events"
  ON public.click_events FOR SELECT
  USING (
    lower(coalesce(auth.jwt() ->> 'email', '')) = 'truongduckyanh@gmail.com'
  );`;

// Process-level rolling fallback buffer so analytics work smoothly even before SQL tables are created
const memorySessions = new Map<string, VisitorSessionRecord>();
const memoryClicks: ClickEventRecord[] = [];
const MAX_MEMORY_SESSIONS = 1000;
const MAX_MEMORY_CLICKS = 3000;

export function getAdminOrServerSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (serviceKey) {
    const { url } = getSupabaseConfig();
    return createClient(url, serviceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  }
  return createServerSupabaseClient();
}

/**
 * Compute start-of-day UTC ISO timestamp and formatted date label in Vietnam time (UTC+7).
 */
export function getVietnamTodayWindow(now = new Date()): {
  startUtcIso: string;
  dateLabelVi: string;
} {
  const utcMs = now.getTime();
  const vnOffsetMs = 7 * 60 * 60 * 1000;
  const vnNow = new Date(utcMs + vnOffsetMs);
  const year = vnNow.getUTCFullYear();
  const month = vnNow.getUTCMonth();
  const day = vnNow.getUTCDate();

  const vnMidnightAsUtcMs = Date.UTC(year, month, day, 0, 0, 0, 0) - vnOffsetMs;
  const dd = String(day).padStart(2, '0');
  const mm = String(month + 1).padStart(2, '0');
  return {
    startUtcIso: new Date(vnMidnightAsUtcMs).toISOString(),
    dateLabelVi: `${dd}/${mm}/${year} (UTC+7)`,
  };
}

export function classifyDeviceFromUserAgent(
  ua: string
): 'iPhone' | 'iPad' | 'Android' | 'Máy tính' {
  const lower = ua.toLowerCase();
  if (/ipad/.test(lower) || (/macintosh/.test(lower) && /mobile|touch/.test(lower))) {
    return 'iPad';
  }
  if (/iphone|ipod/.test(lower)) {
    return 'iPhone';
  }
  if (/android/.test(lower)) {
    return 'Android';
  }
  return 'Máy tính';
}

export function safeDecodeHeader(raw: string | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    return decodeURIComponent(trimmed);
  } catch {
    return trimmed;
  }
}

export async function recordVisitorSession(input: {
  sessionId: string;
  ipAddress: string;
  city: string;
  region: string;
  country: string;
  deviceType: 'iPhone' | 'iPad' | 'Android' | 'Máy tính';
  userAgent: string;
  entryPath: string;
  durationSeconds: number;
}): Promise<void> {
  const nowIso = new Date().toISOString();
  const existingMem = memorySessions.get(input.sessionId);
  const mergedDuration = Math.max(
    existingMem?.duration_seconds ?? 0,
    Math.max(0, Math.min(86400, Math.floor(input.durationSeconds)))
  );

  const memRow: VisitorSessionRecord = {
    session_id: input.sessionId,
    ip_address: input.ipAddress,
    city: input.city,
    region: input.region,
    country: input.country,
    device_type: input.deviceType,
    user_agent: input.userAgent,
    entry_path: existingMem?.entry_path || input.entryPath || '/',
    duration_seconds: mergedDuration,
    last_seen_at: nowIso,
    created_at: existingMem?.created_at || nowIso,
  };

  if (!existingMem && memorySessions.size >= MAX_MEMORY_SESSIONS) {
    const oldestKey = memorySessions.keys().next().value;
    if (oldestKey) memorySessions.delete(oldestKey);
  }
  memorySessions.set(input.sessionId, memRow);

  const supabase = getAdminOrServerSupabaseClient();
  if (!supabase) return;

  try {
    const { data: existingRow, error: selectErr } = await supabase
      .from('visitor_sessions')
      .select('session_id, duration_seconds')
      .eq('session_id', input.sessionId)
      .maybeSingle();

    if (selectErr) {
      // Table may not exist yet or RLS blocks anonymous select — try upsert directly
      await supabase.from('visitor_sessions').upsert(
        {
          session_id: input.sessionId,
          ip_address: input.ipAddress,
          city: input.city,
          region: input.region,
          country: input.country,
          device_type: input.deviceType,
          user_agent: input.userAgent,
          entry_path: input.entryPath || '/',
          duration_seconds: mergedDuration,
          last_seen_at: nowIso,
        },
        { onConflict: 'session_id' }
      );
      return;
    }

    if (existingRow) {
      const nextDuration = Math.max(
        Number(existingRow.duration_seconds) || 0,
        mergedDuration
      );
      await supabase
        .from('visitor_sessions')
        .update({
          duration_seconds: nextDuration,
          last_seen_at: nowIso,
          city: input.city || undefined,
          region: input.region || undefined,
          country: input.country || undefined,
        })
        .eq('session_id', input.sessionId);
    } else {
      await supabase.from('visitor_sessions').insert({
        session_id: input.sessionId,
        ip_address: input.ipAddress,
        city: input.city,
        region: input.region,
        country: input.country,
        device_type: input.deviceType,
        user_agent: input.userAgent,
        entry_path: input.entryPath || '/',
        duration_seconds: mergedDuration,
        last_seen_at: nowIso,
        created_at: nowIso,
      });
    }
  } catch {
    // Keep memory buffer active if Supabase fails
  }
}

export async function recordClickEventServer(input: {
  sessionId: string;
  eventType: string;
  itemKey: string;
  itemLabel: string;
  pagePath: string;
}): Promise<void> {
  const nowIso = new Date().toISOString();
  const memEvent: ClickEventRecord = {
    id: `clk_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    session_id: input.sessionId,
    event_type: input.eventType,
    item_key: input.itemKey,
    item_label: input.itemLabel,
    page_path: input.pagePath || '/',
    created_at: nowIso,
  };
  memoryClicks.unshift(memEvent);
  if (memoryClicks.length > MAX_MEMORY_CLICKS) {
    memoryClicks.length = MAX_MEMORY_CLICKS;
  }

  const supabase = getAdminOrServerSupabaseClient();
  if (!supabase) return;

  try {
    await supabase.from('click_events').insert({
      session_id: input.sessionId,
      event_type: input.eventType,
      item_key: input.itemKey,
      item_label: input.itemLabel,
      page_path: input.pagePath || '/',
      created_at: nowIso,
    });
  } catch {
    // Fallback remains in memory buffer
  }
}

function aggregateAnalytics(
  sessions: VisitorSessionRecord[],
  clicks: ClickEventRecord[],
  dateLabelVi: string,
  missingTables: boolean,
  usedMemoryFallback: boolean
): TodayAnalyticsReport {
  const totalVisitorsToday = sessions.length;
  const totalDuration = sessions.reduce(
    (sum, s) => sum + (Number.isFinite(s.duration_seconds) ? Math.max(0, s.duration_seconds) : 0),
    0
  );
  const avgDurationSeconds =
    totalVisitorsToday > 0 ? Math.round(totalDuration / totalVisitorsToday) : 0;

  const rankingMap = new Map<string, ClickRankingRow>();
  for (const ev of clicks) {
    const mapKey = `${ev.event_type}::${ev.item_key}`;
    const existing = rankingMap.get(mapKey);
    if (existing) {
      existing.clicks += 1;
    } else {
      rankingMap.set(mapKey, {
        item_key: ev.item_key,
        item_label: ev.item_label || ev.item_key,
        event_type: ev.event_type,
        clicks: 1,
      });
    }
  }

  const topClickedItems = Array.from(rankingMap.values())
    .sort((a, b) => b.clicks - a.clicks)
    .slice(0, 12);

  const recentSessions = [...sessions]
    .sort((a, b) => b.last_seen_at.localeCompare(a.last_seen_at))
    .slice(0, 40);

  return {
    dateLabelVi,
    totalVisitorsToday,
    avgDurationSeconds,
    topClickedItems,
    recentSessions,
    missingTables,
    usedMemoryFallback,
  };
}

export async function fetchTodayAnalyticsReport(
  userAccessToken?: string
): Promise<TodayAnalyticsReport> {
  const { startUtcIso, dateLabelVi } = getVietnamTodayWindow();
  const startMs = Date.parse(startUtcIso);

  const memSessionsToday = Array.from(memorySessions.values()).filter(
    (s) => Date.parse(s.created_at) >= startMs || Date.parse(s.last_seen_at) >= startMs
  );
  const memClicksToday = memoryClicks.filter((c) => Date.parse(c.created_at) >= startMs);

  let client: SupabaseClient | null = null;
  if (isSupabaseConfigured()) {
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    const { url, anonKey } = getSupabaseConfig();
    if (serviceKey) {
      client = createClient(url, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
    } else if (userAccessToken) {
      client = createClient(url, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        global: { headers: { Authorization: `Bearer ${userAccessToken}` } },
      });
    }
  }

  if (!client) {
    return aggregateAnalytics(memSessionsToday, memClicksToday, dateLabelVi, false, true);
  }

  try {
    const [sessionsRes, clicksRes] = await Promise.all([
      client
        .from('visitor_sessions')
        .select('*')
        .gte('created_at', startUtcIso)
        .order('last_seen_at', { ascending: false })
        .limit(500),
      client
        .from('click_events')
        .select('*')
        .gte('created_at', startUtcIso)
        .order('created_at', { ascending: false })
        .limit(2000),
    ]);

    const sErr = sessionsRes.error;
    const cErr = clicksRes.error;
    const missingTables = Boolean(
      (sErr &&
        (sErr.code === '42P01' ||
          sErr.code === 'PGRST205' ||
          (sErr.message ?? '').toLowerCase().includes('visitor_sessions'))) ||
        (cErr &&
          (cErr.code === '42P01' ||
            cErr.code === 'PGRST205' ||
            (cErr.message ?? '').toLowerCase().includes('click_events')))
    );

    if (sErr && cErr) {
      return aggregateAnalytics(memSessionsToday, memClicksToday, dateLabelVi, missingTables, true);
    }

    const dbSessions: VisitorSessionRecord[] = (
      (sessionsRes.data ?? []) as Array<Record<string, unknown>>
    ).map((row) => {
      const devType: VisitorSessionRecord['device_type'] =
        row.device_type === 'iPhone'
          ? 'iPhone'
          : row.device_type === 'iPad'
          ? 'iPad'
          : row.device_type === 'Android'
          ? 'Android'
          : 'Máy tính';
      return {
        session_id: String(row.session_id ?? ''),
        ip_address: String(row.ip_address ?? '127.0.0.1'),
        city: String(row.city ?? ''),
        region: String(row.region ?? ''),
        country: String(row.country ?? ''),
        device_type: devType,
        user_agent: String(row.user_agent ?? ''),
        entry_path: String(row.entry_path ?? '/'),
        duration_seconds: Number(row.duration_seconds) || 0,
        last_seen_at: String(row.last_seen_at ?? row.created_at ?? new Date().toISOString()),
        created_at: String(row.created_at ?? new Date().toISOString()),
      };
    });

    const dbClicks = ((clicksRes.data ?? []) as Array<Record<string, unknown>>).map((row) => ({
      id: String(row.id ?? ''),
      session_id: String(row.session_id ?? ''),
      event_type: String(row.event_type ?? 'button'),
      item_key: String(row.item_key ?? ''),
      item_label: String(row.item_label ?? row.item_key ?? ''),
      page_path: String(row.page_path ?? '/'),
      created_at: String(row.created_at ?? new Date().toISOString()),
    }));

    // Prefer DB data when available; merge any in-memory fallback entries not yet written
    const mergedSessionsMap = new Map<string, VisitorSessionRecord>();
    for (const ms of memSessionsToday) mergedSessionsMap.set(ms.session_id, ms);
    for (const ds of dbSessions) mergedSessionsMap.set(ds.session_id, ds);

    const clicksToUse = dbClicks.length > 0 ? dbClicks : memClicksToday;

    return aggregateAnalytics(
      Array.from(mergedSessionsMap.values()),
      clicksToUse,
      dateLabelVi,
      missingTables,
      missingTables || (dbSessions.length === 0 && memSessionsToday.length > 0)
    );
  } catch {
    return aggregateAnalytics(memSessionsToday, memClicksToday, dateLabelVi, false, true);
  }
}
