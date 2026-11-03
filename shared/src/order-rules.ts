import { DELIVERY_FEE, POINTS_PER_NAIRA } from "./constants";
import type { FulfillmentType, OrderStatus } from "./constants";

export function calcDeliveryFee(fulfillment: FulfillmentType): number {
  return fulfillment === "DELIVERY" ? DELIVERY_FEE : 0;
}

// ₦1,950 -> 9 points (round DOWN). Delivery fee is NOT included, so pass the food subtotal only.
export function calcPoints(foodSubtotal: number): number {
  return Math.floor(foodSubtotal / POINTS_PER_NAIRA);
}

// One order line: (meal price + chosen add-ons) x quantity
export function calcLineTotal(unitPrice: number, addOnPrices: number[], quantity: number): number {
  const addOnTotal = addOnPrices.reduce((sum, p) => sum + p, 0);
  return (unitPrice + addOnTotal) * quantity;
}

// The state machine. The SERVER enforces it; the UI uses it only to decide which buttons to show.
// "CANCELLED" here means "show the Cancel button" (cancel has its own endpoint).
export function getNextStatuses(fulfillment: FulfillmentType, status: OrderStatus): OrderStatus[] {
  switch (status) {
    case "RECEIVED":
      return ["PREPARING", "CANCELLED"];
    case "PREPARING":
      return [fulfillment === "PICKUP" ? "READY_FOR_PICKUP" : "OUT_FOR_DELIVERY"];
    case "READY_FOR_PICKUP":
    case "OUT_FOR_DELIVERY":
      return ["COMPLETED"];
    default:
      return []; // COMPLETED and CANCELLED are final
  }
}
