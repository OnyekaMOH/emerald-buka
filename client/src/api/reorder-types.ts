import type { CartLine } from '../features/cart/cart-types';

/** A meal from the old order that could not go back in the cart, with a reason safe to show */
export interface SkippedItem {
  name: string;
  reason: string;
}

/**
 * What "Reorder" works out BEFORE touching the cart.
 * Everything here is based on TODAY's menu and prices, never on the old order's prices.
 */
export interface ReorderPlan {
  /** Meals that can go back in the cart, with today's names, extras and prices */
  lines: CartLine[];
  /** Meals that could not be added (no longer on the menu, or sold out) */
  skipped: SkippedItem[];
  /** Small changes made to a meal, for example an extra that is no longer offered */
  adjustments: string[];
  /** True when at least one meal now costs a different amount than last time */
  pricesChanged: boolean;
}
