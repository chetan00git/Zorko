import { useContext } from 'react';
import { CartContext, type CartContextValue } from '../context/cartContextObject';

/**
 * Accesses the global CartContext; throws clearly if used outside CartProvider.
 */
export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider.');
  }
  return ctx;
}
