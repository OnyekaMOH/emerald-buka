import { useCallback, useEffect, useMemo, useReducer } from 'react';
import type { ReactNode } from 'react';
import { CartContext } from './cart-context';
import type { AddLineResult, CartContextValue } from './cart-context';
import { cartReducer } from './cart-reducer';
import { CART_STORAGE_KEY, loadCart, saveCart } from './cart-storage';
import { MAX_CART_LINES, MAX_LINE_QUANTITY, getLineKey, getLineTotal } from './cart-types';
import type { CartLine } from './cart-types';

export function CartProvider({ children }: { children: ReactNode }) {
  // Lazy initialiser: loadCart() runs once, on the first render only
  const [state, dispatch] = useReducer(cartReducer, undefined, () => ({ lines: loadCart() }));

  // Save after every change
  useEffect(() => {
    saveCart(state.lines);
  }, [state.lines]);

  // If the cart changes in another browser tab, follow it
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === CART_STORAGE_KEY || event.key === null) {
        dispatch({ type: 'replace', lines: loadCart() });
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const addLine = useCallback(
    (line: CartLine): AddLineResult => {
      const key = getLineKey(line);
      const existing = state.lines.find((candidate) => getLineKey(candidate) === key);

      if (!existing && state.lines.length >= MAX_CART_LINES) return 'full';

      const wanted = (existing?.quantity ?? 0) + line.quantity;
      dispatch({ type: 'add', line });
      return wanted > MAX_LINE_QUANTITY ? 'capped' : 'added';
    },
    [state.lines],
  );

  const setQuantity = useCallback((key: string, quantity: number) => {
    dispatch({ type: 'setQuantity', key, quantity });
  }, []);

  const removeLine = useCallback((key: string) => {
    dispatch({ type: 'remove', key });
  }, []);

  const clearCart = useCallback(() => {
    dispatch({ type: 'clear' });
  }, []);

  const value = useMemo<CartContextValue>(
    () => ({
      lines: state.lines,
      itemCount: state.lines.reduce((sum, line) => sum + line.quantity, 0),
      subtotal: state.lines.reduce((sum, line) => sum + getLineTotal(line), 0),
      addLine,
      setQuantity,
      removeLine,
      clearCart,
    }),
    [state.lines, addLine, setQuantity, removeLine, clearCart],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
