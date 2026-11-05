import { ORDER_STATUSES } from '@buka/shared';
import type { FulfillmentType, OrderStatus } from '@buka/shared';

/** COMPLETED and CANCELLED are final: nothing happens to the order after them */
export function isFinalStatus(status: OrderStatus | undefined): boolean {
  return status === 'COMPLETED' || status === 'CANCELLED';
}

/**
 * The steps a customer sees on the tracking timeline, built from the shared status list.
 * - Pickup orders skip "Out for delivery".
 * - Rider delivery orders skip "Ready for pickup".
 * - CANCELLED is not a step: it is a different ending, shown on its own.
 */
export function getTimelineSteps(fulfillment: FulfillmentType): OrderStatus[] {
  return ORDER_STATUSES.filter((status) => {
    if (status === 'CANCELLED') return false;
    if (fulfillment === 'PICKUP') return status !== 'OUT_FOR_DELIVERY';
    return status !== 'READY_FOR_PICKUP';
  });
}

/** Typed as Record<OrderStatus, string>: if a status is ever added to shared, TypeScript makes us write its text */
const DESCRIPTIONS: Record<OrderStatus, string> = {
  RECEIVED: 'We have your order and the kitchen will start soon.',
  PREPARING: 'The kitchen is preparing your meal.',
  READY_FOR_PICKUP: 'Your order is ready. Please come and collect it.',
  OUT_FOR_DELIVERY: 'A rider is on the way to you.',
  COMPLETED: 'All done. Enjoy your meal!',
  CANCELLED: 'This order was cancelled.',
};

export function statusDescription(status: OrderStatus): string {
  return DESCRIPTIONS[status];
}
