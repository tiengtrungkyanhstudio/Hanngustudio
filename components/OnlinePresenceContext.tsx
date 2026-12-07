'use client';

import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { getBrowserSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';

interface OnlinePresenceContextValue {
  onlineCount: number | null;
  totalViews: number | null;
}

const SESSION_VIEW_FLAG_KEY = 'hanngu_session_view_counted';
const SESSION_VIEW_VALUE_KEY = 'hanngu_session_view_value';

const OnlinePresenceContext = createContext<OnlinePresenceContextValue>({
  onlineCount: null,
  totalViews: null,
});

function extractViewCount(data: unknown): number | null {
  if (typeof data === 'number' && Number.isFinite(data)) {
    return data;
  }
  if (typeof data === 'string' && /^\d+$/.test(data.trim())) {
    return Number.parseInt(data.trim(), 10);
  }
  if (Array.isArray(data) && data.length > 0) {
    return extractViewCount(data[0]);
  }
  if (data && typeof data === 'object') {
    const rec = data as Record<string, unknown>;
    for (const key of ['total_views', 'views', 'count', 'increment_views']) {
      const val = rec[key];
      if (typeof val === 'number' && Number.isFinite(val)) return val;
      if (typeof val === 'string' && /^\d+$/.test(val.trim())) {
        return Number.parseInt(val.trim(), 10);
      }
    }
  }
  return null;
}

export function OnlinePresenceProvider({ children }: { children: React.ReactNode }) {
  const [onlineCount, setOnlineCount] = useState<number | null>(null);
  const [totalViews, setTotalViews] = useState<number | null>(null);

  const presenceKeyRef = useRef<string>(
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `visitor-${Math.random().toString(36).slice(2, 10)}`
  );

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    let isSubscribed = false;

    const channel = supabase.channel('hanngu-online-presence', {
      config: {
        presence: {
          key: presenceKeyRef.current,
        },
      },
    });

    const trackIfVisible = async () => {
      if (!isSubscribed) return;
      if (document.visibilityState === 'visible') {
        await channel.track({
          online_at: new Date().toISOString(),
        });
      } else {
        await channel.untrack();
      }
    };

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const activeUsers = Object.keys(state).length;
        setOnlineCount(Math.max(1, activeUsers));
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          isSubscribed = true;
          await trackIfVisible();
        }
      });

    const handleVisibilityChange = () => {
      void trackIfVisible();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const trackSessionView = async () => {
      try {
        const alreadyCounted = window.sessionStorage.getItem(SESSION_VIEW_FLAG_KEY);
        const cachedVal = window.sessionStorage.getItem(SESSION_VIEW_VALUE_KEY);

        if (alreadyCounted === '1' && cachedVal && /^\d+$/.test(cachedVal)) {
          setTotalViews(Number.parseInt(cachedVal, 10));
          return;
        }

        const { data, error } = await supabase.rpc('increment_views');
        if (!error) {
          const parsed = extractViewCount(data);
          if (parsed !== null) {
            setTotalViews(parsed);
            window.sessionStorage.setItem(SESSION_VIEW_FLAG_KEY, '1');
            window.sessionStorage.setItem(SESSION_VIEW_VALUE_KEY, String(parsed));
          }
        }
      } catch {
        // Ignore gracefully if sessionStorage is restricted or RPC not yet provisioned
      }
    };

    void trackSessionView();

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      void channel.untrack();
      void supabase.removeChannel(channel);
    };
  }, []);

  return (
    <OnlinePresenceContext.Provider value={{ onlineCount, totalViews }}>
      {children}
    </OnlinePresenceContext.Provider>
  );
}

export function useOnlinePresence(): OnlinePresenceContextValue {
  return useContext(OnlinePresenceContext);
}
