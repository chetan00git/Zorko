import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const rawUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? '';
const rawAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? '';

function isPlaceholderValue(value: string): boolean {
  return (
    value === '' ||
    value.includes('YOUR_PROJECT_REF') ||
    value.includes('YOUR_SUPABASE_')
  );
}

const missingEnvVars: string[] = [];
if (isPlaceholderValue(rawUrl)) {
  missingEnvVars.push('VITE_SUPABASE_URL');
}
if (isPlaceholderValue(rawAnonKey)) {
  missingEnvVars.push('VITE_SUPABASE_ANON_KEY');
}

/**
 * Descriptive error message when required browser-side Supabase variables are missing.
 */
export const supabaseConfigError: string | null =
  missingEnvVars.length > 0
    ? `Missing required Supabase configuration: ${missingEnvVars.join(', ')}. Set them in .env.local (or your deployment environment variables).`
    : null;

/**
 * True when both public Supabase client environment variables are populated
 * with non-placeholder values.
 */
export const isSupabaseConfigured: boolean = supabaseConfigError === null;

if (supabaseConfigError && import.meta.env.DEV) {
  console.error(`[Supabase] ${supabaseConfigError}`);
}

/**
 * Browser-safe Supabase client initialized exclusively with the public URL
 * and publishable/anon key. Remains null until required env vars are configured.
 */
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(rawUrl, rawAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

/**
 * Returns the configured Supabase client or throws a clear configuration error
 * naming any missing environment variables.
 */
export function getSupabaseClient(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      supabaseConfigError ??
        'Supabase client is not initialized. Check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
    );
  }
  return supabase;
}
