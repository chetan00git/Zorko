import { supabase } from '@/services/supabase';

const QR_TABLE_STORAGE_KEY = 'hof_qr_table_v1';
const QR_TABLE_EVENT = 'hof:qr-table-changed';

export type QrVerificationStatus = 'verifying' | 'valid';

export interface QrTableSession {
  token: string;
  tableNumber: number | null;
  tableName: string | null;
  verified: boolean;
  status: QrVerificationStatus;
}

let cachedRawValue: string | null | undefined;
let cachedSession: QrTableSession | null = null;
let cachedQrError: string | null = null;
const inFlightVerifications = new Map<string, Promise<'valid' | 'invalid' | 'error'>>();

/**
 * Extracts and validates an opaque QR table token from a query string (e.g. `/menu?table=abc123`).
 */
export function parseQrTableParam(search: string): string | null {
  if (!search) return null;
  const params = new URLSearchParams(search);
  const raw = params.get('table')?.trim() ?? '';
  if (!raw || raw.length < 4 || raw.length > 128) return null;
  if (!/^[a-zA-Z0-9_-]+$/.test(raw)) return null;
  return raw;
}

/**
 * Returns a search string with the `table` query parameter removed while preserving other params.
 */
export function removeTableParamFromSearch(search: string): string {
  if (!search) return '';
  const params = new URLSearchParams(search);
  if (!params.has('table')) return search;
  params.delete('table');
  const next = params.toString();
  return next ? `?${next}` : '';
}

function parseStoredSession(raw: string | null): QrTableSession | null {
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as Partial<QrTableSession>;
      if (typeof parsed.token === 'string' && parsed.token.trim()) {
        const verified = Boolean(parsed.verified);
        return {
          token: parsed.token.trim(),
          tableNumber: typeof parsed.tableNumber === 'number' ? parsed.tableNumber : null,
          tableName: typeof parsed.tableName === 'string' ? parsed.tableName : null,
          verified,
          status: verified ? 'valid' : 'verifying',
        };
      }
      return null;
    } catch {
      return null;
    }
  }
  return {
    token: trimmed,
    tableNumber: null,
    tableName: null,
    verified: false,
    status: 'verifying',
  };
}

export function loadQrTableSession(): QrTableSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(QR_TABLE_STORAGE_KEY);
    if (raw === cachedRawValue) {
      return cachedSession;
    }
    cachedRawValue = raw;
    cachedSession = parseStoredSession(raw);
    return cachedSession;
  } catch {
    return null;
  }
}

export function loadQrTableToken(): string | null {
  return loadQrTableSession()?.token ?? null;
}

export function loadQrError(): string | null {
  return cachedQrError;
}

export function clearQrError(): void {
  if (!cachedQrError) return;
  cachedQrError = null;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(QR_TABLE_EVENT));
  }
}

export function saveQrTableSession(session: QrTableSession): void {
  if (typeof window === 'undefined') return;
  const token = session.token.trim();
  if (!token) return;
  try {
    const serialized = JSON.stringify({
      token,
      tableNumber: session.tableNumber,
      tableName: session.tableName,
      verified: session.verified,
    });
    cachedRawValue = serialized;
    cachedSession = {
      token,
      tableNumber: session.tableNumber,
      tableName: session.tableName,
      verified: session.verified,
      status: session.verified ? 'valid' : 'verifying',
    };
    cachedQrError = null;
    window.localStorage.setItem(QR_TABLE_STORAGE_KEY, serialized);
    window.dispatchEvent(new CustomEvent(QR_TABLE_EVENT));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function saveQrTableToken(token: string): void {
  const cleanToken = token.trim();
  const existing = loadQrTableSession();
  if (existing && existing.token === cleanToken) return;
  saveQrTableSession({
    token: cleanToken,
    tableNumber: null,
    tableName: null,
    verified: false,
    status: 'verifying',
  });
}

export function clearQrTableToken(errorMessage?: string): void {
  if (typeof window === 'undefined') return;
  try {
    cachedRawValue = null;
    cachedSession = null;
    cachedQrError = errorMessage ?? null;
    window.localStorage.removeItem(QR_TABLE_STORAGE_KEY);
    window.dispatchEvent(new CustomEvent(QR_TABLE_EVENT));
  } catch {
    // Ignore storage errors
  }
}

export function subscribeQrTableToken(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => {
    cachedRawValue = undefined;
    onStoreChange();
  };
  window.addEventListener(QR_TABLE_EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(QR_TABLE_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}

/**
 * Validates a scanned QR token against `public.resolve_table_by_qr_token` on the server
 * (returning ONLY table display number/name without exposing database table_id).
 * Always clears invalid, expired, or revoked tokens immediately.
 */
export async function verifyAndSyncQrTableToken(
  token: string,
): Promise<'valid' | 'invalid' | 'error'> {
  if (!supabase) return 'error';

  const cleanToken = token.trim();
  if (!/^[a-zA-Z0-9_-]{8,128}$/.test(cleanToken)) {
    clearQrTableToken(
      'This table QR code is invalid or expired. Please scan the current QR code at your table.',
    );
    return 'invalid';
  }

  const existingRequest = inFlightVerifications.get(cleanToken);
  if (existingRequest) {
    return existingRequest;
  }

  const verificationPromise = (async (): Promise<'valid' | 'invalid' | 'error'> => {
    const { data, error } = await supabase.rpc('resolve_table_by_qr_token', {
      p_qr_token: cleanToken,
    });

    if (error) {
      return 'error';
    }

    const parsed = data as {
      valid?: boolean;
      table_number?: number;
      table_name?: string;
    } | null;

    if (!parsed?.valid || typeof parsed.table_number !== 'number') {
      clearQrTableToken(
        'This table QR code is invalid, expired, or revoked. Please scan the current QR code on your table.',
      );
      return 'invalid';
    }

    saveQrTableSession({
      token: cleanToken,
      tableNumber: parsed.table_number,
      tableName:
        typeof parsed.table_name === 'string'
          ? parsed.table_name
          : `Table ${parsed.table_number}`,
      verified: true,
      status: 'valid',
    });
    return 'valid';
  })().finally(() => {
    inFlightVerifications.delete(cleanToken);
  });

  inFlightVerifications.set(cleanToken, verificationPromise);
  return verificationPromise;
}
