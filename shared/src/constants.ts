// Business rules live HERE, once. Never type 2000 or 200 anywhere else.
export const DELIVERY_FEE = 2000; // naira, flat rider fee
export const POINTS_PER_NAIRA = 200; // 1 loyalty point per ₦200 of FOOD subtotal

export const ROLES = ["CUSTOMER", "ADMIN"] as const;
export const FULFILLMENT_TYPES = ["PICKUP", "DELIVERY"] as const;
export const ORDER_STATUSES = [
  "RECEIVED",
  "PREPARING",
  "READY_FOR_PICKUP",
  "OUT_FOR_DELIVERY",
  "COMPLETED",
  "CANCELLED",
] as const;

// Derive the TS types FROM the arrays, so list and type can never disagree.
export type Role = (typeof ROLES)[number];
export type FulfillmentType = (typeof FULFILLMENT_TYPES)[number];
export type OrderStatus = (typeof ORDER_STATUSES)[number];
