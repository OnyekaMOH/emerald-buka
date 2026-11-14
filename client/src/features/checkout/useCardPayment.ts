import { useCallback, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { startCardPayment } from '../../api/payments';
import type { OrderInput } from '../../api/order-types';
import { payInPopup } from './paystack-popup';

/**
 * idle     = nothing happening
 * starting = our server is pricing the cart and setting the payment up with Paystack
 * paying   = Paystack's form is open on top of the checkout
 * leaving  = the form could not open, so the browser is going to Paystack's own page
 */
export type CardPaymentStage = 'idle' | 'starting' | 'paying' | 'leaving';

/**
 * Pays by card with Paystack.
 *   1. The server sets the payment up (no order exists yet, the cart is NOT emptied).
 *   2. Paystack's form opens on this page. If it cannot, the browser goes to Paystack's own page.
 *   3. When the form reports a payment, we move to the confirming page, where OUR SERVER checks
 *      with Paystack and only then saves the order. Closing the form leaves no order behind.
 */
export function useCardPayment() {
  const navigate = useNavigate();
  const [stage, setStage] = useState<CardPaymentStage>('idle');
  const [error, setError] = useState<unknown>(null);
  const [wasCancelled, setWasCancelled] = useState(false);
  // A second press while the first is still running does nothing (state alone updates too late)
  const running = useRef(false);

  const pay = useCallback(
    async (details: Omit<OrderInput, 'paymentReference'>) => {
      if (running.current) return;
      running.current = true;
      setError(null);
      setWasCancelled(false);
      setStage('starting');

      try {
        const started = await startCardPayment(details);
        setStage('paying');
        const outcome = await payInPopup(started.accessCode);

        if (outcome === 'paid') {
          // The reference is the one OUR SERVER made, not anything the form handed back
          void navigate(
            `/checkout/paystack-return?reference=${encodeURIComponent(started.reference)}`,
          );
          return; // the page is changing: stay "busy" until it has
        }
        if (outcome === 'cancelled') {
          setWasCancelled(true);
          setStage('idle');
          running.current = false;
          return;
        }
        // The form would not open: the same payment continues on Paystack's own page
        setStage('leaving');
        window.location.assign(started.authorizationUrl);
      } catch (problem) {
        setError(problem);
        setStage('idle');
        running.current = false;
      }
    },
    [navigate],
  );

  return { pay, stage, isBusy: stage !== 'idle', error, wasCancelled };
}
