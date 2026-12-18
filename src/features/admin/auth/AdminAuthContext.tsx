import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase, supabaseConfigError } from '@/services';
import type { UserProfile, UserRole } from '@/types';
import { AdminAuthContext, type AdminAuthStatus } from './adminAuthContextObject';
import { isAllowedAdminRole } from './adminRoleUtils';

interface DbProfileRow {
  id: string;
  full_name: string;
  phone: string | null;
  role: UserRole;
}

export interface AdminAuthProviderProps {
  children: ReactNode;
}

/**
 * Manages Supabase Email+Password session state and verifies admin/manager role
 * from `public.profiles` before exposing protected dashboard routes.
 */
export function AdminAuthProvider({ children }: AdminAuthProviderProps) {
  const [status, setStatus] = useState<AdminAuthStatus>(() =>
    supabase ? 'loading' : 'unauthenticated',
  );
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(() => supabaseConfigError);

  const resolveSession = useCallback(async (session: Session | null) => {
    if (!supabase) {
      setStatus('unauthenticated');
      setUserEmail(null);
      setProfile(null);
      setAuthError(supabaseConfigError);
      return;
    }

    if (!session?.user) {
      setStatus('unauthenticated');
      setUserEmail(null);
      setProfile(null);
      setAuthError(null);
      return;
    }

    setUserEmail(session.user.email ?? null);

    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, phone, role')
      .eq('id', session.user.id)
      .maybeSingle();

    if (error || !data) {
      setProfile(null);
      setStatus('unauthorized');
      setAuthError(
        error?.message ?? 'Unable to verify your staff profile. Contact the restaurant administrator.',
      );
      return;
    }

    const row = data as DbProfileRow;
    const mappedProfile: UserProfile = {
      id: row.id,
      fullName: row.full_name,
      phone: row.phone,
      role: row.role,
    };

    setProfile(mappedProfile);

    if (!isAllowedAdminRole(mappedProfile.role)) {
      setStatus('unauthorized');
      setAuthError('Access denied: this account does not have admin or manager permissions.');
      return;
    }

    setAuthError(null);
    setStatus('authenticated');
  }, []);

  useEffect(() => {
    if (!supabase) return;

    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (mounted) {
        void resolveSession(data.session);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (mounted) {
        void resolveSession(nextSession);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [resolveSession]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<{ error: string | null }> => {
      if (!supabase) {
        const msg = supabaseConfigError ?? 'Supabase client is not configured.';
        setAuthError(msg);
        return { error: msg };
      }

      const trimmedEmail = email.trim().toLowerCase();
      if (!trimmedEmail || !password) {
        return { error: 'Email and password are required.' };
      }

      setAuthError(null);
      const { data, error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (error) {
        const message = error.message || 'Invalid login credentials.';
        setAuthError(message);
        return { error: message };
      }

      await resolveSession(data.session);
      return { error: null };
    },
    [resolveSession],
  );

  const signOut = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setProfile(null);
    setUserEmail(null);
    setAuthError(null);
    setStatus('unauthenticated');
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!supabase) return;
    const { data } = await supabase.auth.getSession();
    await resolveSession(data.session);
  }, [resolveSession]);

  const value = useMemo(
    () => ({
      status,
      userEmail,
      profile,
      authError,
      signIn,
      signOut,
      refreshProfile,
    }),
    [status, userEmail, profile, authError, signIn, signOut, refreshProfile],
  );

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}
