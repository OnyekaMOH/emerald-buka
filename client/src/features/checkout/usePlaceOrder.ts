import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { placeOrder } from '../../api/orders';
import { useCart } from '../cart/cart-context';

/**
 * Sends the order. Mutations are NOT retried automatically (TanStack default),
 * which is what we want: a retry must never create a second order.
 */
export function usePlaceOrder() {
  const navigate = useNavigate();
  const { clearCart } = useCart();

  return useMutation({
    mutationFn: placeOrder,
    onSuccess: (order) => {
      // Leave the checkout page first, then empty the cart
      navigate(`/order-confirmation/${order.orderNumber}`, {
        replace: true,
        state: { justPlaced: true }, // only this visit may show the "Thank you" wording
      });
      clearCart();
    },
  });
}
