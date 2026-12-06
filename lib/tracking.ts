/**
 * Client-side session dwell timer & click event tracking utilities.
 */

const VISITOR_SESSION_KEY = 'hanngu_visitor_session_id_v1';

let fallbackSessionId: string | null = null;

export function getOrCreateVisitorSessionId(): string {
  if (typeof window === 'undefined') return 'server';
  try {
    const existing = window.sessionStorage.getItem(VISITOR_SESSION_KEY);
    if (existing && existing.trim().length >= 8) {
      return existing.trim();
    }
    const created =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem(VISITOR_SESSION_KEY, created);
    return created;
  } catch {
    if (!fallbackSessionId) {
      fallbackSessionId = `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    }
    return fallbackSessionId;
  }
}

export type TrackEventType = 'button' | 'lesson' | 'document' | 'chat' | 'nav';

export function sendTrackPayload(
  payload: Record<string, unknown>,
  preferBeacon = false
): void {
  if (typeof window === 'undefined') return;
  const bodyStr = JSON.stringify(payload);

  if (preferBeacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    try {
      const blob = new Blob([bodyStr], { type: 'application/json' });
      const sent = navigator.sendBeacon('/api/track', blob);
      if (sent) return;
    } catch {
      // Fall through to fetch
    }
  }

  try {
    void fetch('/api/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: bodyStr,
      keepalive: true,
    });
  } catch {
    // Ignore transient network failures
  }
}

export function trackClickEvent(params: {
  eventType: TrackEventType;
  itemKey: string;
  itemLabel: string;
  pagePath?: string;
}): void {
  if (typeof window === 'undefined') return;
  const sessionId = getOrCreateVisitorSessionId();
  sendTrackPayload({
    kind: 'click',
    sessionId,
    eventType: params.eventType,
    itemKey: params.itemKey.slice(0, 140),
    itemLabel: params.itemLabel.slice(0, 140),
    path: (params.pagePath || window.location.pathname || '/').slice(0, 200),
  });
}

export function formatDurationVi(totalSeconds: number): string {
  const safe = Number.isFinite(totalSeconds) && totalSeconds > 0 ? Math.floor(totalSeconds) : 0;
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins} phút ${secs} giây`;
}
