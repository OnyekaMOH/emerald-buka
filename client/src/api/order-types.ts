import type { FulfillmentType, OrderStatus } from '@buka/shared';

/** One cart line as the SERVER needs it. Note: no price anywhere, the server looks prices up itself. */
export interface OrderItemInput {
  mealId: string;
  addOnIds: string[];
  quantity: number;
  note: string;
}

/**
 * What the browser sends when placing an order.
 * Deliberately has NO prices and NO payment details:
 * - prices are recalculated by the server (never trust the browser)
 * - card details are never sent or stored by this app (there is no real gateway)
 */
export interface OrderInput {
  fulfillment: FulfillmentType;
  fullName: string;
  phone: string;
  /** Only for DELIVERY; null for pickup */
  address: string | null;
  deliveryNote: string;
  items: OrderItemInput[];
}

export interface PlacedOrderItem {
  /** Which menu meal this line was (used by "Reorder") */
  mealId: string;
  /** Which add-ons were chosen (used by "Reorder") */
  addOnIds: string[];
  name: string;
  quantity: number;
  addOnNames: string[];
  note: string;
  lineTotal: number;
}

/** One step in an order's history: which status it reached, and when (ISO date text) */
export interface StatusChange {
  status: OrderStatus;
  at: string;
}

/** What comes back: the order as the server recorded it, with the REAL prices. */
export interface PlacedOrder {
  orderNumber: string;
  status: OrderStatus;
  fulfillment: FulfillmentType;
  fullName: string;
  address: string | null;
  items: PlacedOrderItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  /** Points the customer will earn when the order is completed (delivery fee excluded) */
  pointsToEarn: number;
  /** ISO date text, for example "2026-11-03T14:05:00.000Z" */
  placedAt: string;
  /** Every status the order has had, oldest first. The first entry is the moment it was placed. */
  statusHistory: StatusChange[];
}
