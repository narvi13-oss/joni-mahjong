'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { api, supabaseBrowser } from '@/lib/supabaseClient';

export interface MyProfile {
  id: string;
  email: string | null;
  display_name: string;
  status: 'pending' | 'approved' | 'rejected';
  is_admin: boolean;
  balance: number;
  last_refill: string | null;
  games_played: number;
  games_won: number;
}

/** Sesión de Supabase + perfil del juego. */
export function useSession() {
  const sb = supabaseBrowser();
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<MyProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const r = await api<{ profile: MyProfile }>('/api/me');
      setProfile(r.profile);
      setError(null);
    } catch (e) {
      setProfile(null);
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    if (!sb) { setLoading(false); return; }
    sb.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      if (data.session) await refresh();
      setLoading(false);
    });
    const { data } = sb.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      if (s) refresh(); else setProfile(null);
    });
    return () => data.subscription.unsubscribe();
  }, [sb, refresh]);

  return { configured: !!sb, session, profile, loading, error, refresh, supabase: sb };
}
