import { calcLineTotal, orderSchema } from '@buka/shared';
import type { Order } from '@buka/shared';
import { z } from 'zod';
import type { PlacedOrder } from './order-types';

/*
 * "Wire" = the shape that travels between the server and the browser.
 * The server's order and the order the screens were built around differ in small ways (a whole
 * number instead of "EB-000123", "events" instead of "statusHistory"...). This file is the ONE
 * place that translates, so no screen had to change when the real server was connected (D45).
 */

/** What only the restaurant team receives: the order plus who ordered (name and phone only) */
export const adminOrderSchema = orderSchema.extend({
  customer: z.object({ name: z.string(), phone: z.string() }),
});
export type AdminOrder = z.infer<typeof adminOrderSchema>;

/** The order number as people see it. 123 becomes "EB-000123" (the server accepts both forms). */
export function formatOrderNumber(orderNumber: number): string {
  return `EB-${String(orderNumber).padStart(6, '0')}`;
}

/** Order numbers come from the address bar, so they are untrusted: accept only this shape */
export const ORDER_NUMBER_PATTERN = /^EB-\d{6,9}$/;

/** Card payments carry a reference our server made ("EBP-..."). Demo payments ("DEMO-...") took no money. */
const CARD_REFERENCE_PREFIX = 'EBP-';

export function toPlacedOrder(order: Order | AdminOrder): PlacedOrder {
  const customer = 'customer' in order ? order.customer : null;

  return {
    orderNumber: formatOrderNumber(order.orderNumber),
    status: order.status,
    fulfillment: order.fulfillment,
    // The server keeps no name on an order. Admins get the account name; a customer's own
    // orders leave it empty and the screens use the signed-in account instead.
    fullName: customer?.name ?? '',
    ...(customer ? { phone: customer.phone } : {}),
    contactPhone: order.contactPhone,
    address: order.deliveryAddress,
    // The server keeps a landmark and a note; the checkout fills the note. Show whichever exist.
    deliveryNote: [order.landmark, order.note].filter(Boolean).join('. ') || null,
    items: order.items.map((item) => ({
      mealId: item.mealId,
      name: item.mealName, // the name and prices as they were when the order was placed
      quantity: item.quantity,
      // "2 × Extra chicken" when there is more than one of it, otherwise just the name
      addOnNames: item.addOns.map((addOn) =>
        addOn.quantity > 1 ? `${addOn.quantity} × ${addOn.name}` : addOn.name,
      ),
      note: item.note ?? '',
      lineTotal: calcLineTotal(item.unitPrice, item.addOns, item.quantity),
    })),
    subtotal: order.subtotal,
    deliveryFee: order.deliveryFee,
    total: order.total,
    pointsToEarn: order.pointsEarned,
    placedAt: order.placedAt,
    statusHistory: order.events.map((event) => ({ status: event.toStatus, at: event.createdAt })),
    cancelReason: order.cancelReason,
    refundDue:
      order.status === 'CANCELLED' && order.paymentReference.startsWith(CARD_REFERENCE_PREFIX),
  };
}
