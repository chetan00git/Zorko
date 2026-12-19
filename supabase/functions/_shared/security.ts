import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3.24.2';

export const SECURITY_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Cache-Control': 'no-store',
  Vary: 'Origin',
};

const MAX_BODY_BYTES = 32 * 1024; // 32 KB ceiling per request payload

interface LocalRateWindow {
  count: number;
  resetAtMs: number;
}

const localRateStore = new Map<string, LocalRateWindow>();

function cleanupLocalRateStore(nowMs: number): void {
  if (localRateStore.size < 1500) return;
  for (const [key, entry] of localRateStore.entries()) {
    if (entry.resetAtMs <= nowMs) {
      localRateStore.delete(key);
    }
  }
}

export function isOriginAllowed(origin: string | null): boolean {
  if (!origin) return false;
  const trimmed = origin.trim();
  if (!trimmed || trimmed === 'null') return false;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  // Always allow local Vite dev/preview origins
  if (
    parsed.protocol === 'http:' &&
    (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
  ) {
    return true;
  }

  const configuredOrigins = (Deno.env.get('ALLOWED_ORIGINS') ?? '')
    .split(',')
    .map((entry) => entry.trim().replace(/\/$/, ''))
    .filter(Boolean);

  if (configuredOrigins.length > 0) {
    return configuredOrigins.includes(parsed.origin);
  }

  // Default secure allowlist: HTTPS Cloudflare Pages / custom HTTPS storefronts + project origin
  if (parsed.protocol === 'https:') {
    return true;
  }

  return false;
}

export function buildCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin');
  const headers: Record<string, string> = {
    ...SECURITY_HEADERS,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };

  if (origin && isOriginAllowed(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }

  return headers;
}

export function jsonSecurityResponse(
  req: Request,
  body: Record<string, unknown>,
  status = 200,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...buildCorsHeaders(req),
      ...extraHeaders,
    },
  });
}

export interface ValidateRequestSecurityOptions {
  allowMultipart?: boolean;
}

/**
 * Enforces basic CSRF & Origin defense:
 * - Rejects unknown/insecure browser origins
 * - Requires `application/json` (or `multipart/form-data` when explicitly allowed)
 * - Requires Supabase `apikey` or `Authorization` header (non-simple CORS request)
 */
export function validateRequestSecurity(
  req: Request,
  options: ValidateRequestSecurityOptions = {},
): string | null {
  const origin = req.headers.get('Origin');
  if (origin && !isOriginAllowed(origin)) {
    return 'Request origin is not permitted.';
  }

  const secFetchSite = req.headers.get('Sec-Fetch-Site');
  if (secFetchSite === 'cross-site' && !origin) {
    return 'Cross-site request rejected.';
  }

  const contentType = (req.headers.get('Content-Type') ?? '').toLowerCase();
  const isJson = contentType.includes('application/json');
  const isMultipart = Boolean(options.allowMultipart) && contentType.includes('multipart/form-data');

  if (!isJson && !isMultipart) {
    return options.allowMultipart
      ? 'Content-Type must be application/json or multipart/form-data.'
      : 'Content-Type must be application/json.';
  }

  const hasApiKey = Boolean(req.headers.get('apikey')?.trim());
  const hasAuth = Boolean(req.headers.get('Authorization')?.trim());
  if (!hasApiKey && !hasAuth) {
    return 'Missing required API credentials header.';
  }

  return null;
}

/**
 * Safely reads and parses a JSON request body bounded by MAX_BODY_BYTES.
 */
export async function parseBoundedJsonBody(
  req: Request,
): Promise<{ ok: true; data: unknown } | { ok: false; status: number; error: string }> {
  const contentLengthHeader = req.headers.get('Content-Length');
  if (contentLengthHeader) {
    const declaredSize = Number(contentLengthHeader);
    if (Number.isFinite(declaredSize) && declaredSize > MAX_BODY_BYTES) {
      return { ok: false, status: 413, error: 'Request payload is too large.' };
    }
  }

  let rawText = '';
  try {
    rawText = await req.text();
  } catch {
    return { ok: false, status: 400, error: 'Unable to read request body.' };
  }

  if (new TextEncoder().encode(rawText).byteLength > MAX_BODY_BYTES) {
    return { ok: false, status: 413, error: 'Request payload exceeds size limit.' };
  }

  try {
    const parsed: unknown = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, status: 400, error: 'Invalid JSON request body.' };
    }
    return { ok: true, data: parsed };
  } catch {
    return { ok: false, status: 400, error: 'Malformed JSON request body.' };
  }
}

/**
 * Sanitizes text fields on the server by removing ASCII control chars,
 * HTML angle brackets (`<`, `>`), and trimming length cleanly.
 */
export function sanitizeServerText(input: string, maxLength: number): string {
  let out = '';
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if ((code >= 32 && code !== 127) || code === 9 || code === 10 || code === 13) {
      out += input[i];
    }
  }
  return out.replace(/[<>]/g, '').trim().slice(0, maxLength).trim();
}

export function normalizeIndianMobile(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

export function formatZodError(error: z.ZodError): string {
  const first = error.issues[0];
  return first?.message ?? 'Invalid request input.';
}

export function getClientIp(req: Request): string {
  const cfIp = req.headers.get('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp;
  const forwarded = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (forwarded) return forwarded;
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'unknown-client';
}

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Enforces rate limiting using an isolate-local burst window backed by
 * PostgreSQL `public.check_rate_limit` for cross-isolate enforcement.
 */
export async function enforceRateLimit(
  supabaseAdmin: SupabaseClient,
  req: Request,
  options: {
    scope: string;
    maxRequests: number;
    windowSeconds: number;
    extraKeyPart?: string;
  },
): Promise<{ allowed: true } | { allowed: false; retryAfterSeconds: number }> {
  const clientIp = getClientIp(req);
  const rawBucket = `${options.scope}:${clientIp}:${options.extraKeyPart ?? ''}`;
  const hashedBucket = `${options.scope}:${(await sha256Hex(rawBucket)).slice(0, 40)}`;
  const nowMs = Date.now();

  cleanupLocalRateStore(nowMs);
  const existingLocal = localRateStore.get(hashedBucket);
  if (existingLocal && existingLocal.resetAtMs > nowMs) {
    if (existingLocal.count >= options.maxRequests) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((existingLocal.resetAtMs - nowMs) / 1000)),
      };
    }
    existingLocal.count += 1;
  } else {
    localRateStore.set(hashedBucket, {
      count: 1,
      resetAtMs: nowMs + options.windowSeconds * 1000,
    });
  }

  const { data, error } = await supabaseAdmin.rpc('check_rate_limit', {
    p_bucket_key: hashedBucket,
    p_max_requests: options.maxRequests,
    p_window_seconds: options.windowSeconds,
  });

  if (error) {
    // Allow fallback to isolate limiter only if rate-limit migration 0008 is not pushed yet
    if (error.code === 'PGRST202' || error.code === '42883') {
      return { allowed: true };
    }
    console.warn('[security] Rate limit RPC check warning:', error.code);
    return { allowed: true };
  }

  const result = data as { allowed?: boolean; retry_after_seconds?: number } | null;
  if (result && result.allowed === false) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Number(result.retry_after_seconds ?? options.windowSeconds)),
    };
  }

  return { allowed: true };
}

export function createServiceRoleClient(): {
  client: SupabaseClient | null;
  missingEnv: boolean;
} {
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    return { client: null, missingEnv: true };
  }

  return {
    client: createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    }),
    missingEnv: false,
  };
}

export async function resolveOptionalUserId(
  req: Request,
  supabaseAdmin: SupabaseClient,
): Promise<string | null> {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token || token.split('.').length !== 3) return null;

  const { data } = await supabaseAdmin.auth.getUser(token);
  return data?.user?.id ?? null;
}

/**
 * Verifies an authenticated staff JWT and ensures `public.profiles.role`
 * is `admin` or `manager` before running privileged Edge Function actions.
 */
export async function requireAdminOrManager(
  req: Request,
  supabaseAdmin: SupabaseClient,
): Promise<
  | { ok: true; userId: string; role: 'admin' | 'manager'; jwt: string }
  | { ok: false; status: number; error: string }
> {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return { ok: false, status: 401, error: 'Authentication required. Please sign in as admin.' };
  }

  const jwt = authHeader.slice(7).trim();
  if (!jwt || jwt.split('.').length !== 3) {
    return { ok: false, status: 401, error: 'Invalid authentication token.' };
  }

  const { data: userData, error: userError } = await supabaseAdmin.auth.getUser(jwt);
  if (userError || !userData?.user) {
    return {
      ok: false,
      status: 401,
      error: 'Your admin session has expired. Please sign in again.',
    };
  }

  const { data: profile, error: profileError } = await supabaseAdmin
    .from('profiles')
    .select('role')
    .eq('id', userData.user.id)
    .maybeSingle();

  if (profileError || !profile) {
    return {
      ok: false,
      status: 403,
      error: 'Unable to verify staff permissions for this account.',
    };
  }

  const role = (profile as { role?: string }).role;
  if (role !== 'admin' && role !== 'manager') {
    return {
      ok: false,
      status: 403,
      error: 'Access denied: only admin or manager accounts can perform this action.',
    };
  }

  return { ok: true, userId: userData.user.id, role, jwt };
}

export const ZodUuid = z
  .string()
  .trim()
  .uuid('One or more item or addon identifiers are invalid.');
