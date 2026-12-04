import type { OrderInput } from '../../api/order-types';
import type { CartLine } from '../cart/cart-types';
import type { CheckoutFormValues } from './checkout-schema';

/**
 * Picks ONLY what the server needs.
 * Prices, the customer's name and card details are deliberately left out: the server recalculates
 * prices, knows the customer from the login, and this app never sends or stores card details.
 */
export function buildOrderInput(
  values: CheckoutFormValues,
  lines: CartLine[],
  paymentReference: string,
): OrderInput {
  const isDelivery = values.fulfillment === 'DELIVERY';

  return {
    fulfillment: values.fulfillment,
    phone: values.phone.replace(/[\s-]/g, ''),
    address: isDelivery ? values.address.trim() : null,
    deliveryNote: isDelivery ? values.deliveryNote.trim() : '',
    items: lines.map((line) => ({
      mealId: line.mealId,
      addOns: line.addOns.map((addOn) => ({ addOnId: addOn.id, quantity: addOn.quantity })),
      quantity: line.quantity,
      note: line.note,
    })),
    paymentReference,
  };
}
