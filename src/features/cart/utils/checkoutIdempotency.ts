import type { CartItem, OrderType } from '@/types';

const IDEMPOTENCY_STORAGE_KEY = 'hof_checkout_idempotency_v1';
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function generateUuidV4(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * Deterministic fingerprint for a checkout payload attempt so retries reuse the same
 * idempotency key while any cart or order-type modification starts a fresh attempt.
 */
export function buildCheckoutAttemptFingerprint(
  items: readonly CartItem[],
  orderType: OrderType,
  tableQrToken?: string,
): string {
  const normalizedItems = items
    .map((item) => ({
      menuItemId: item.menuItemId ?? item.id,
      variantId: item.variantId ?? '',
      addonIds: [...(item.addonIds ?? [])].sort(),
      quantity: item.quantity,
    }))
    .sort((a, b) =>
      `${a.menuItemId}::${a.variantId}::${a.addonIds.join(',')}`.localeCompare(
        `${b.menuItemId}::${b.variantId}::${b.addonIds.join(',')}`,
      ),
    );

  return JSON.stringify({
    orderType,
    tableQrToken: orderType === 'dine-in' ? (tableQrToken ?? '') : '',
    items: normalizedItems,
  });
}

/**
 * Returns the persisted UUID idempotency key for the active checkout attempt fingerprint,
 * or creates and persists a new key when the attempt changes.
 */
export function getOrCreateCheckoutIdempotencyKey(fingerprint: string): string {
  if (typeof window === 'undefined') return generateUuidV4();

  try {
    const raw = window.sessionStorage.getItem(IDEMPOTENCY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { fingerprint?: string; key?: string };
      if (
        parsed.fingerprint === fingerprint &&
        typeof parsed.key === 'string' &&
        UUID_REGEX.test(parsed.key)
      ) {
        return parsed.key;
      }
    }
  } catch {
    // Ignore storage read errors and generate a fresh key
  }

  const nextKey = generateUuidV4();
  try {
    window.sessionStorage.setItem(
      IDEMPOTENCY_STORAGE_KEY,
      JSON.stringify({ fingerprint, key: nextKey }),
    );
  } catch {
    // Ignore storage write errors gracefully
  }
  return nextKey;
}

export function clearCheckoutIdempotencyKey(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(IDEMPOTENCY_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
