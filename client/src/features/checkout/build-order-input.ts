import type { OrderInput } from '../../api/order-types';
import type { CartLine } from '../cart/cart-types';
import type { CheckoutFormValues } from './checkout-schema';

/**
 * Picks ONLY what the server needs.
 * Prices and card details are deliberately left out: the server recalculates prices,
 * and this app never sends or stores card details.
 */
export function buildOrderInput(values: CheckoutFormValues, lines: CartLine[]): OrderInput {
  const isDelivery = values.fulfillment === 'DELIVERY';

  return {
    fulfillment: values.fulfillment,
    fullName: values.fullName.trim(),
    phone: values.phone.replace(/[\s-]/g, ''),
    address: isDelivery ? values.address.trim() : null,
    deliveryNote: isDelivery ? values.deliveryNote.trim() : '',
    items: lines.map((line) => ({
      mealId: line.mealId,
      addOnIds: line.addOns.map((addOn) => addOn.id),
      quantity: line.quantity,
      note: line.note,
    })),
  };
}
