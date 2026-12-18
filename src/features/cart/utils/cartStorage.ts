import type { CartItem } from '@/types';

const CART_STORAGE_KEY = 'hof_cart_v1';

function isValidCartItem(value: unknown): value is CartItem {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  const hasValidOptionalIds =
    (item.menuItemId === undefined || typeof item.menuItemId === 'string') &&
    (item.variantId === undefined || typeof item.variantId === 'string') &&
    (item.variantName === undefined || typeof item.variantName === 'string') &&
    (item.addonIds === undefined ||
      (Array.isArray(item.addonIds) && item.addonIds.every((id) => typeof id === 'string')));

  return (
    hasValidOptionalIds &&
    typeof item.id === 'string' &&
    typeof item.name === 'string' &&
    typeof item.category === 'string' &&
    typeof item.price === 'number' &&
    Number.isFinite(item.price) &&
    item.price >= 0 &&
    typeof item.image === 'string' &&
    typeof item.imageAlt === 'string' &&
    typeof item.quantity === 'number' &&
    Number.isInteger(item.quantity) &&
    item.quantity >= 1
  );
}

/**
 * Safely hydrates persisted cart items from localStorage.
 */
export function loadCartFromStorage(): CartItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidCartItem);
  } catch {
    return [];
  }
}

/**
 * Persists cart items to localStorage safely.
 */
export function saveCartToStorage(items: CartItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}
