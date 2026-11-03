import { createContext, useContext } from 'react';
import type { CartLine } from './cart-types';

/** 'added' = saved; 'capped' = saved but limited to the maximum; 'full' = cart has too many different lines */
export type AddLineResult = 'added' | 'capped' | 'full';

export interface CartContextValue {
  lines: CartLine[];
  /** Total number of plates (sum of quantities) */
  itemCount: number;
  /** Sum of all line totals, CALCULATED on each render, never stored */
  subtotal: number;
  addLine: (line: CartLine) => AddLineResult;
  setQuantity: (lineKey: string, quantity: number) => void;
  removeLine: (lineKey: string) => void;
  clearCart: () => void;
}

export const CartContext = createContext<CartContextValue | null>(null);

export function useCart(): CartContextValue {
  const value = useContext(CartContext);
  if (!value) throw new Error('useCart must be used inside <CartProvider>');
  return value;
}
