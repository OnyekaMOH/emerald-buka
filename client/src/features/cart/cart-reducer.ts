import { MAX_CART_LINES, MAX_LINE_QUANTITY, getLineKey } from './cart-types';
import type { CartLine } from './cart-types';

export interface CartState {
  lines: CartLine[];
}

export type CartAction =
  | { type: 'add'; line: CartLine }
  | { type: 'setQuantity'; key: string; quantity: number }
  | { type: 'remove'; key: string }
  | { type: 'clear' }
  | { type: 'replace'; lines: CartLine[] };

/**
 * A pure function: same inputs, same output, no side effects.
 * That makes it easy to test (Phase 6) and impossible to "forget" a step.
 */
export function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case 'add': {
      const key = getLineKey(action.line);
      const existing = state.lines.find((line) => getLineKey(line) === key);

      if (existing) {
        const quantity = Math.min(MAX_LINE_QUANTITY, existing.quantity + action.line.quantity);
        return {
          lines: state.lines.map((line) =>
            getLineKey(line) === key ? { ...line, quantity } : line,
          ),
        };
      }

      if (state.lines.length >= MAX_CART_LINES) return state;
      const quantity = Math.min(MAX_LINE_QUANTITY, Math.max(1, action.line.quantity));
      return { lines: [...state.lines, { ...action.line, quantity }] };
    }

    case 'setQuantity': {
      const quantity = Math.min(MAX_LINE_QUANTITY, Math.max(1, Math.floor(action.quantity)));
      return {
        lines: state.lines.map((line) =>
          getLineKey(line) === action.key ? { ...line, quantity } : line,
        ),
      };
    }

    case 'remove':
      return { lines: state.lines.filter((line) => getLineKey(line) !== action.key) };

    case 'clear':
      return { lines: [] };

    case 'replace':
      return { lines: action.lines };

    default:
      return state;
  }
}
