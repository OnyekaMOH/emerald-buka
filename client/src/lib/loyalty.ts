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
