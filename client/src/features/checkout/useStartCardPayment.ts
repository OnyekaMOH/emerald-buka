import { useMutation } from '@tanstack/react-query';
import { startCardPayment } from '../../api/payments';

/**
 * Starts a Paystack payment and sends the browser to Paystack's own page.
 * Nothing is saved and the cart is NOT emptied here: the order only exists after Paystack sends
 * the customer back and the server has confirmed the payment (see PaystackReturnPage).
 * Not retried automatically (TanStack default for mutations).
 */
export function useStartCardPayment() {
  return useMutation({
    mutationFn: startCardPayment,
    onSuccess: ({ authorizationUrl }) => {
      // A full page change: the cart is already saved in this browser, so it survives the trip
      window.location.assign(authorizationUrl);
    },
  });
}
