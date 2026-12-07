'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import {
  getOrCreateVisitorSessionId,
  sendTrackPayload,
  trackClickEvent,
  type TrackEventType,
} from '@/lib/tracking';

const HEARTBEAT_INTERVAL_MS = 20_000;

function extractClickMetadata(target: EventTarget | null, currentPath: string): {
  eventType: TrackEventType;
  itemKey: string;
  itemLabel: string;
} | null {
  if (!(target instanceof Element)) return null;
  const interactive = target.closest('a, button, [data-track-label]');
  if (!interactive) return null;

  if (interactive.getAttribute('data-track-skip') === 'true') {
    return null;
  }

  const explicitLabel = interactive.getAttribute('data-track-label')?.trim();
  const explicitKey = interactive.getAttribute('data-track-key')?.trim();
  const explicitType = interactive.getAttribute('data-track-type')?.trim() as
    | TrackEventType
    | undefined;

  if (explicitLabel) {
    return {
      eventType:
        explicitType === 'lesson' ||
        explicitType === 'document' ||
        explicitType === 'chat' ||
        explicitType === 'nav'
          ? explicitType
          : 'button',
      itemKey: explicitKey || explicitLabel,
      itemLabel: explicitLabel,
    };
  }

  const href = interactive instanceof HTMLAnchorElement ? interactive.getAttribute('href') || '' : '';
  const textLabel = (interactive.getAttribute('aria-label') || interactive.textContent || '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!textLabel && !href) return null;

  if (href.startsWith('/bai-hoc/')) {
    return {
      eventType: 'lesson',
      itemKey: href,
      itemLabel: `Bài học: ${textLabel || href.replace('/bai-hoc/', '')}`,
    };
  }

  if (href.startsWith('/tai-lieu') || interactive.hasAttribute('download')) {
    return {
      eventType: 'document',
      itemKey: href || `doc:${textLabel}`,
      itemLabel: textLabel || 'Tài liệu học tập',
    };
  }

  if (href && href.startsWith('/')) {
    return {
      eventType: 'nav',
      itemKey: href,
      itemLabel: textLabel || href,
    };
  }

  if (textLabel.length >= 2 && textLabel.length <= 80) {
    return {
      eventType: 'button',
      itemKey: `${currentPath}::${textLabel.slice(0, 60)}`,
      itemLabel: textLabel,
    };
  }

  return null;
}

export function VisitorTracker() {
  const pathname = usePathname() || '/';
  const pathnameRef = useRef(pathname);
  const accumulatedMsRef = useRef(0);
  const activeStartMsRef = useRef<number | null>(null);
  const sentInitialRef = useRef(false);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    const sessionId = getOrCreateVisitorSessionId();
    activeStartMsRef.current = document.visibilityState === 'visible' ? Date.now() : null;

    const getElapsedSeconds = () => {
      const runningMs =
        activeStartMsRef.current !== null ? Math.max(0, Date.now() - activeStartMsRef.current) : 0;
      return Math.round((accumulatedMsRef.current + runningMs) / 1000);
    };

    if (!sentInitialRef.current) {
      sentInitialRef.current = true;
      sendTrackPayload({
        kind: 'session',
        sessionId,
        durationSeconds: 0,
        path: pathnameRef.current,
      });
    }

    let heartbeatTimer: number | null = null;

    const stopHeartbeat = () => {
      if (heartbeatTimer !== null) {
        window.clearInterval(heartbeatTimer);
        heartbeatTimer = null;
      }
    };

    const startHeartbeat = () => {
      if (heartbeatTimer !== null || document.visibilityState !== 'visible') return;
      heartbeatTimer = window.setInterval(() => {
        if (document.visibilityState !== 'visible') {
          stopHeartbeat();
          return;
        }
        sendTrackPayload({
          kind: 'heartbeat',
          sessionId,
          durationSeconds: getElapsedSeconds(),
          path: pathnameRef.current,
        });
      }, HEARTBEAT_INTERVAL_MS);
    };

    if (document.visibilityState === 'visible') {
      startHeartbeat();
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        stopHeartbeat();
        if (activeStartMsRef.current !== null) {
          accumulatedMsRef.current += Math.max(0, Date.now() - activeStartMsRef.current);
          activeStartMsRef.current = null;
        }
        sendTrackPayload(
          {
            kind: 'leave',
            sessionId,
            durationSeconds: getElapsedSeconds(),
            path: pathnameRef.current,
          },
          true
        );
      } else if (document.visibilityState === 'visible') {
        if (activeStartMsRef.current === null) {
          activeStartMsRef.current = Date.now();
        }
        startHeartbeat();
      }
    };

    const handlePageHide = () => {
      stopHeartbeat();
      if (activeStartMsRef.current !== null) {
        accumulatedMsRef.current += Math.max(0, Date.now() - activeStartMsRef.current);
        activeStartMsRef.current = null;
      }
      sendTrackPayload(
        {
          kind: 'leave',
          sessionId,
          durationSeconds: getElapsedSeconds(),
          path: pathnameRef.current,
        },
        true
      );
    };

    const handleDocumentClick = (e: MouseEvent) => {
      const meta = extractClickMetadata(e.target, pathnameRef.current);
      if (!meta) return;
      trackClickEvent({
        eventType: meta.eventType,
        itemKey: meta.itemKey,
        itemLabel: meta.itemLabel,
        pagePath: pathnameRef.current,
      });
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);
    document.addEventListener('click', handleDocumentClick, { capture: true, passive: true });

    return () => {
      stopHeartbeat();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
      document.removeEventListener('click', handleDocumentClick, { capture: true });
    };
  }, []);

  return null;
}
