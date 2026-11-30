import { orderSchema } from '@buka/shared';
import { z } from 'zod';
import { readData } from './envelope';
import { newIdempotencyKey } from '../lib/idempotency';
import { retryRequest } from './retry-policy';
import { http } from './http';
import type { OrderInput, PlacedOrder } from './order-types';
import { toPlacedOrder } from './order-wire';
import { toOrderDetailsBody } from './orders';

/*
 * The ONLY place the app talks about payments (D45).
 *   demo     = the old demo card boxes, then POST /orders with a DEMO- reference
 *   paystack = the customer is sent to Paystack's own page to pay; we never see the card
 * The SERVER decides which one is on (it has the Paystack key or not).
 */

export type PaymentProvider = 'demo' | 'paystack';

/** The reference our server makes ("EBP-" + a UUID). Anything else in the address bar is ignored. */
export const CARD_REFERENCE_PATTERN =
  /^EBP-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Where Paystack's payment page lives. Used ONLY to open a connection early (see CheckoutPage):
 * the real page address always comes from our server and is checked by isPaystackAddress below.
 */
export const PAYSTACK_CHECKOUT_ORIGIN = 'https://checkout.paystack.com';

/** These two calls wait for Paystack too, so they get more time than the usual 10 seconds */
const PAYMENT_TIMEOUT_MS = 25_000;

const configSchema = z.object({ cardPayments: z.boolean() });

export async function getPaymentProvider(): Promise<PaymentProvider> {
  const response = await http.get('/payments/config');
  return readData(configSchema, response.data).cardPayments ? 'paystack' : 'demo';
}

const startAnswerSchema = z.object({
  reference: z.string(),
  authorizationUrl: z.string(),
  accessCode: z.string().min(1),
});
export type StartedPayment = z.infer<typeof startAnswerSchema>;

/** Only ever leave our site for a Paystack page over HTTPS */
function isPaystackAddress(address: string): boolean {
  try {
    const url = new URL(address);
    return (
      url.protocol === 'https:' &&
      (url.hostname === 'paystack.com' || url.hostname.endsWith('.paystack.com'))
    );
  } catch {
    return false;
  }
}

/**
 * STEP 1: the server prices the cart and asks Paystack to set up the payment.
 * No order exists yet. The answer holds three things, all made on the server:
 *   reference        = our name for this payment (EBP-...), used to confirm it afterwards
 *   accessCode       = lets Paystack's pop-up form continue this payment on our page
 *   authorizationUrl = Paystack's own page for it, used only if the pop-up cannot open
 */
export async function startCardPayment(
  details: Omit<OrderInput, 'paymentReference'>,
  idempotencyKey: string = newIdempotencyKey(),
): Promise<StartedPayment> {
  // The key makes a double tap or a retry return this same payment, not a second one
  const response = await retryRequest(() =>
    http.post('/payments/paystack/start', toOrderDetailsBody(details), {
      timeout: PAYMENT_TIMEOUT_MS,
      headers: { 'Idempotency-Key': idempotencyKey }, // the same key on every try
    }),
  );
  const answer = readData(startAnswerSchema, response.data);
  if (!isPaystackAddress(answer.authorizationUrl)) {
    throw new Error('Unexpected payment page address');
  }
  return answer;
}

/**
 * STEP 2: after Paystack sends the customer back, the server checks the payment with Paystack
 * and, only if it succeeded, saves the order. Calling it twice returns the same order.
 */
export async function confirmCardPayment(reference: string): Promise<PlacedOrder> {
  // Safe to repeat: the server saves one order per payment reference
  const response = await retryRequest(() =>
    http.post('/payments/paystack/confirm', { reference }, { timeout: PAYMENT_TIMEOUT_MS }),
  );
  return toPlacedOrder(readData(orderSchema, response.data));
}
