import { createContext } from 'react';
import type { UserProfile } from '@/types';

export type AdminAuthStatus = 'loading' | 'unauthenticated' | 'unauthorized' | 'authenticated';

export interface AdminAuthContextValue {
  status: AdminAuthStatus;
  userEmail: string | null;
  profile: UserProfile | null;
  authError: string | null;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

export const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);
