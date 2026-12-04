import { DELIVERY_FEE, POINTS_PER_NAIRA } from './constants';
import type { FulfillmentType, OrderStatus } from './constants';

export function calcDeliveryFee(fulfillment: FulfillmentType): number {
  return fulfillment === 'DELIVERY' ? DELIVERY_FEE : 0;
}

// ₦1,950 -> 9 points (round DOWN). Delivery fee is NOT included, so pass the food subtotal only.
export function calcPoints(foodSubtotal: number): number {
  return Math.floor(foodSubtotal / POINTS_PER_NAIRA);
}

/** Most of one extra (for example, 2 Extra chicken) on one plate */
export const MAX_EXTRA_QUANTITY = 5;

/** Most extras, counted together, on one plate */
export const MAX_EXTRAS_PER_PLATE = 10;

/**
 * One order line: (meal price + each chosen extra's price x how many of it) x quantity.
 * The extras are per plate, so a line of 2 plates with 1 Extra chicken costs 2 x (meal + chicken).
 */
export function calcLineTotal(
  unitPrice: number,
  addOns: { price: number; quantity: number }[],
  quantity: number,
): number {
  const addOnTotal = addOns.reduce((sum, addOn) => sum + addOn.price * addOn.quantity, 0);
  return (unitPrice + addOnTotal) * quantity;
}

/** How many extras are on one plate, counting each extra by its quantity */
export function countExtras(addOns: { quantity: number }[]): number {
  return addOns.reduce((sum, addOn) => sum + addOn.quantity, 0);
}

// The state machine. The SERVER enforces it; the UI uses it only to decide which buttons to show.
// "CANCELLED" here means "show the Cancel button" (cancel has its own endpoint).
export function getNextStatuses(fulfillment: FulfillmentType, status: OrderStatus): OrderStatus[] {
  switch (status) {
    case 'RECEIVED':
      return ['PREPARING', 'CANCELLED'];
    case 'PREPARING':
      return [fulfillment === 'PICKUP' ? 'READY_FOR_PICKUP' : 'OUT_FOR_DELIVERY'];
    case 'READY_FOR_PICKUP':
    case 'OUT_FOR_DELIVERY':
      return ['COMPLETED'];
    default:
      return []; // COMPLETED and CANCELLED are final
  }
}
