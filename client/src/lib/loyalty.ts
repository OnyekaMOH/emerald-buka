import type { PlacedOrder } from '../api/order-types';

/** One line of points history: points added when an order was completed */
export interface LoyaltyEntry {
  /** The order that earned the points. null for a manual adjustment by the restaurant. */
  orderNumber: string | null;
  points: number;
  /** ISO date text: when the order was completed */
  at: string;
}

export interface LoyaltySummary {
  /** Points the customer has earned (completed orders only) */
  balance: number;
  /** Points that will be added when the orders still in progress are completed */
  pending: number;
  pendingOrders: number;
  completedOrders: number;
  /** Newest first */
  entries: LoyaltyEntry[];
}

/**
 * Works out the loyalty summary from a customer's orders.
 * - COMPLETED orders add their points (1 point per 200 naira of FOOD, set when the order was placed).
 * - Orders still in progress are shown as "on the way".
 * - CANCELLED orders earn nothing.
 * The mock calculates this in the browser. The real server will keep its own points history
 * and award each order's points exactly once, when the order becomes COMPLETED.
 */
export function summarizeLoyalty(orders: readonly PlacedOrder[]): LoyaltySummary {
  const entries: LoyaltyEntry[] = [];
  let pending = 0;
  let pendingOrders = 0;

  for (const order of orders) {
    if (order.status === 'COMPLETED') {
      const completedAt =
        order.statusHistory.find((change) => change.status === 'COMPLETED')?.at ?? order.placedAt;
      entries.push({ orderNumber: order.orderNumber, points: order.pointsToEarn, at: completedAt });
    } else if (order.status !== 'CANCELLED') {
      pending += order.pointsToEarn;
      pendingOrders += 1;
    }
  }

  entries.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));

  return {
    balance: entries.reduce((sum, entry) => sum + entry.points, 0),
    pending,
    pendingOrders,
    completedOrders: entries.length,
    entries,
  };
}
