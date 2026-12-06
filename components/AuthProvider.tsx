'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { getBrowserSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import { getLocalCoverStorageKey, normalizeProfileCoverId } from '@/lib/profileCovers';
import { sanitizeAvatarUrl, type Profile } from '@/lib/types';

export const ADMIN_PRIMARY_EMAIL = 'truongduckyanh@gmail.com';

function extractUserAvatar(currentUser: User): string | null {
  const meta = (currentUser.user_metadata ?? {}) as Record<string, unknown>;
  return (
    sanitizeAvatarUrl(meta.custom_avatar_url) ??
    sanitizeAvatarUrl(meta.avatar_url) ??
    sanitizeAvatarUrl(meta.picture) ??
    sanitizeAvatarUrl(meta.photo_url) ??
    null
  );
}

function extractUserDisplayName(currentUser: User): string | null {
  const meta = (currentUser.user_metadata ?? {}) as Record<string, unknown>;
  const candidates = [meta.full_name, meta.name, meta.preferred_username, meta.user_name];
  for (const cand of candidates) {
    if (typeof cand === 'string' && cand.trim()) {
      return cand.trim();
    }
  }
  return null;
}

function extractUserCoverId(currentUser: User): string {
  const meta = (currentUser.user_metadata ?? {}) as Record<string, unknown>;
  if (typeof meta.cover_id === 'string' && meta.cover_id.trim()) {
    return normalizeProfileCoverId(meta.cover_id);
  }
  if (typeof window !== 'undefined') {
    try {
      const localCover = window.localStorage.getItem(getLocalCoverStorageKey(currentUser.id));
      if (localCover) {
        return normalizeProfileCoverId(localCover);
      }
    } catch {
      // Ignore storage access errors
    }
  }
  return normalizeProfileCoverId(null);
}

export function isOfficialAdminEmail(email: string | null | undefined): boolean {
  return typeof email === 'string' && email.trim().toLowerCase() === ADMIN_PRIMARY_EMAIL;
}

interface AuthContextValue {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  configured: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  profile: null,
  loading: true,
  configured: false,
  signOut: async () => {},
  refreshProfile: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const configured = isSupabaseConfigured();

  const fetchProfile = useCallback(async (currentUser: User | null) => {
    if (!currentUser) {
      setProfile(null);
      return;
    }
    const avatarUrl = extractUserAvatar(currentUser);
    const metaName = extractUserDisplayName(currentUser);
    const coverId = extractUserCoverId(currentUser);
    const adminByEmail = isOfficialAdminEmail(currentUser.email);

    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setProfile({
        id: currentUser.id,
        email: currentUser.email ?? null,
        full_name: metaName,
        avatar_url: avatarUrl,
        cover_id: coverId,
        role: adminByEmail ? 'admin' : 'student',
      });
      return;
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('id, email, full_name, role')
      .eq('id', currentUser.id)
      .maybeSingle();

    if (!error && data) {
      setProfile({
        id: data.id,
        email: data.email ?? currentUser.email ?? null,
        full_name:
          (typeof data.full_name === 'string' && data.full_name.trim() ? data.full_name.trim() : null) ??
          metaName,
        avatar_url: avatarUrl,
        cover_id: coverId,
        role: adminByEmail ? 'admin' : 'student',
      });
      return;
    }

    setProfile({
      id: currentUser.id,
      email: currentUser.email ?? null,
      full_name: metaName,
      avatar_url: avatarUrl,
      cover_id: coverId,
      role: adminByEmail ? 'admin' : 'student',
    });
  }, []);

  const refreshProfile = useCallback(async () => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;
    const { data } = await supabase.auth.getUser();
    setUser(data.user ?? null);
    await fetchProfile(data.user ?? null);
  }, [fetchProfile]);

  useEffect(() => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;

    const init = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!mounted) return;
        const sessionUser = data.session?.user ?? null;
        setUser(sessionUser);
        await fetchProfile(sessionUser);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    init();

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      const sessionUser = session?.user ?? null;
      setUser(sessionUser);
      void fetchProfile(sessionUser);
    });

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, [fetchProfile]);

  const signOut = useCallback(async () => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, profile, loading, configured, signOut, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
