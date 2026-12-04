import { MAX_EXTRA_QUANTITY, calcLineTotal } from '@buka/shared';

/** Most of one meal in one line. (The server allows 50; 20 is plenty for a buka.) */
export const MAX_LINE_QUANTITY = 20;

/** Most different lines in one cart. Keeps the stored cart small and the page fast. */
export const MAX_CART_LINES = 30;

/** Same limit as the server's order-item note */
export const MAX_NOTE_LENGTH = 200;

export interface CartAddOn {
  id: string;
  name: string;
  /** The price of ONE of this extra */
  price: number;
  /** How many of this extra on one plate (1 to MAX_EXTRA_QUANTITY) */
  quantity: number;
}

/** Most of one extra on one plate, the same limit the server uses */
export { MAX_EXTRA_QUANTITY };

/**
 * One line in the cart.
 * name, unitPrice and add-on prices are a DISPLAY snapshot only.
 * At checkout the server looks the real prices up again and ignores these.
 */
export interface CartLine {
  mealId: string;
  slug: string;
  name: string;
  imageUrl: string;
  unitPrice: number;
  addOns: CartAddOn[];
  quantity: number;
  note: string;
}

/** (meal price + chosen add-ons) x quantity, using the shared formula */
export function getLineTotal(line: CartLine): number {
  return calcLineTotal(line.unitPrice, line.addOns, line.quantity);
}

/**
 * Identity of a line: same meal + same extras and amounts (in any order) + same note = same line.
 * Adding an identical line again raises its quantity instead of creating a duplicate.
 */
export function getLineKey(line: CartLine): string {
  const extras = line.addOns.map((addOn) => `${addOn.id}x${addOn.quantity}`).sort();
  return JSON.stringify([line.mealId, extras, line.note]);
}
