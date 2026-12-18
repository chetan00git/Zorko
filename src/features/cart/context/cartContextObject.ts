import { createContext } from 'react';
import type { CartItem, CartItemInput } from '@/types';

export interface CartContextValue {
  items: CartItem[];
  totalItemCount: number;
  subtotal: number;
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  addItem: (item: CartItemInput) => void;
  incrementItem: (id: string) => void;
  decrementItem: (id: string) => void;
  removeItem: (id: string) => void;
  clearCart: () => void;
}

export const CartContext = createContext<CartContextValue | null>(null);
