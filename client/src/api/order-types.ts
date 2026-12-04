import type { FulfillmentType, OrderStatus } from '@buka/shared';

/** One cart line as the SERVER needs it. Note: no price anywhere, the server looks prices up itself. */
export interface OrderItemInput {
  mealId: string;
  /** Each extra with how many of it on one plate */
  addOns: { addOnId: string; quantity: number }[];
  quantity: number;
  note: string;
}

/**
 * What the browser sends when placing an order.
 * Deliberately has NO prices, NO name and NO payment details:
 * - prices are recalculated by the server (never trust the browser)
 * - the customer is the signed-in account (the server reads it from the login cookie)
 * - card details are never sent or stored by this app
 */
export interface OrderInput {
  fulfillment: FulfillmentType;
  phone: string;
  /** Only for DELIVERY; null for pickup */
  address: string | null;
  deliveryNote: string;
  items: OrderItemInput[];
  /**
   * Identifies ONE payment. Made once per checkout visit and reused on every retry, so the
   * server returns the same order instead of creating a second one (decision D230).
   */
  paymentReference: string;
}

export interface PlacedOrderItem {
  /** Which menu meal this line was */
  mealId: string;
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

/** The order as the server recorded it, with the REAL prices. */
export interface PlacedOrder {
  /** As people see it, for example "EB-000123" */
  orderNumber: string;
  status: OrderStatus;
  fulfillment: FulfillmentType;
  /** The customer's name. Empty on a customer's own orders from the real server (use the account). */
  fullName: string;
  /** The phone on the customer's ACCOUNT. Only the restaurant team receives it. */
  phone?: string;
  /** The phone the customer gave for THIS order at checkout: the one to call about it */
  contactPhone: string;
  /** Landmark or instructions for the rider, typed by the customer (delivery orders only) */
  deliveryNote: string | null;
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
  /** Why the restaurant cancelled it (only on cancelled orders) */
  cancelReason?: string | null;
  /**
   * True when the order was paid by card (Paystack) and then cancelled: the restaurant owes the
   * customer that money back. The refund itself is made by hand in the Paystack dashboard.
   */
  refundDue: boolean;
}

/** What the restaurant team sends to cancel an order */
export interface CancelOrderInput {
  orderNumber: string;
  reason: string;
}

/** The same limits as the server's cancel rule */
export const CANCEL_REASON_MIN = 3;
export const CANCEL_REASON_MAX = 200;
