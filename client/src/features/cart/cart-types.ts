import { calcLineTotal } from '@buka/shared';

/** Most of one meal in one line. (The server allows 50; 20 is plenty for a buka.) */
export const MAX_LINE_QUANTITY = 20;

/** Same limit as the server's order-item note */
export const MAX_NOTE_LENGTH = 200;

export interface CartAddOn {
  id: string;
  name: string;
  price: number;
}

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
  return calcLineTotal(
    line.unitPrice,
    line.addOns.map((addOn) => addOn.price),
    line.quantity,
  );
}
