import { randomUUID } from 'node:crypto';
import { FULFILLMENT_TYPES } from '@buka/shared';
import type { StartPaymentInput } from '@buka/shared';
import { z } from 'zod';
import { env } from '../config/env';
import { AppError } from '../lib/app-error';
import {
  cardPaymentOff,
  initializeTransaction,
  isCardPaymentEnabled,
  verifyTransaction,
} from '../lib/paystack';
import { prisma } from '../lib/prisma';
import { findOrderByPaymentReference, priceOrder, saveOrder } from './orders.service';
import type { OrderContact, PlacedOrderResult, PricedOrder } from './orders.service';

/*
 * Paystack card payments (test mode), in two steps:
 *
 * 1. START (customer presses "Pay"): we price the cart from the database, make a reference
 *    (EBP-<random>), and ask Paystack for a payment page. We send Paystack a SNAPSHOT of the priced
 *    order as "metadata". NO order is saved yet: closing the Paystack page leaves nothing behind.
 *
 * 2. CONFIRM (Paystack sends the customer back with ?reference=...): we ask Paystack, with our
 *    secret key, whether that payment succeeded and for how much. Only if Paystack says "success"
 *    for exactly the amount we asked for do we save the order, built from the snapshot.
 *
 * Why the snapshot? The customer pays for the prices they SAW. If the admin changes a price while
 * the customer is on the Paystack page, the order still matches the money that was paid.
 * Why can it be trusted? Only our server (holding the secret key) can create it, and only our
 * server (holding the secret key) can read it back from Paystack. The browser never touches it.
 */

/** "EBP-" + a random UUID. The browser can only send back a reference WE made. */
export const CARD_REFERENCE_PATTERN =
  /^EBP-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Paystack statuses that mean "not finished yet": the customer can check again shortly */
const STILL_PROCESSING = new Set(['ongoing', 'pending', 'processing', 'queued']);

/** The snapshot stored with the payment at Paystack. Checked field by field when it comes back. */
const orderSnapshotSchema = z.object({
  kind: z.literal('emerald-buka-order'),
  userId: z.string().min(1),
  amountKobo: z.number().int().positive(),
  contact: z.object({
    fulfillment: z.enum(FULFILLMENT_TYPES),
    contactPhone: z.string().min(1),
    deliveryAddress: z.string().nullable(),
    landmark: z.string().nullable(),
    note: z.string().nullable(),
  }),
  priced: z.object({
    subtotal: z.number().int().nonnegative(),
    deliveryFee: z.number().int().nonnegative(),
    lines: z
      .array(
        z.object({
          mealId: z.string().min(1),
          mealName: z.string().min(1),
          unitPrice: z.number().int().nonnegative(),
          quantity: z.number().int().positive(),
          note: z.string().nullable(),
          addOns: z.array(
            z.object({
              id: z.string(),
              name: z.string(),
              price: z.number().int().nonnegative(),
              // Snapshots saved before extras had quantities count as one
              quantity: z.number().int().positive().default(1),
            }),
          ),
        }),
      )
      .min(1),
  }),
});
type OrderSnapshot = z.infer<typeof orderSnapshotSchema>;

/** "Unknown", "not yours" and "made-up" all get the SAME answer, so references cannot be probed */
const paymentNotFound = () =>
  new AppError(404, 'PAYMENT_NOT_FOUND', 'We could not find that payment.');

/** Paystack keeps metadata as JSON. It normally comes back as an object; text is accepted too. */
function readSnapshot(metadata: unknown): OrderSnapshot | null {
  let value = metadata;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      return null;
    }
  }
  const parsed = orderSnapshotSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

function toKobo(priced: PricedOrder): number {
  return (priced.subtotal + priced.deliveryFee) * 100;
}

/** GET /payments/config: tells the checkout which payment to show */
export function getPaymentConfig(): { cardPayments: boolean } {
  return { cardPayments: isCardPaymentEnabled() };
}

/** STEP 1: price the cart and get a Paystack payment page. Saves NOTHING in our database. */
export async function startCardPayment(
  userId: string,
  input: StartPaymentInput,
): Promise<{ reference: string; authorizationUrl: string; accessCode: string }> {
  if (!isCardPaymentEnabled()) throw cardPaymentOff();

  // Paystack needs an email for its receipt. It comes from the account, never from the request.
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
  if (!user) throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in');

  // The same checks and prices as a normal order: sold out, hidden meals and foreign extras are
  // refused HERE, before the customer is sent to pay.
  const { contact, priced } = await priceOrder(input);

  const reference = `EBP-${randomUUID()}`;
  const amountKobo = toKobo(priced);
  const snapshot: OrderSnapshot = {
    kind: 'emerald-buka-order',
    userId,
    amountKobo,
    contact,
    priced,
  };

  const { authorizationUrl, accessCode } = await initializeTransaction({
    email: user.email,
    amountKobo,
    reference,
    callbackUrl: `${env.CLIENT_ORIGIN}/checkout/paystack-return`,
    metadata: snapshot,
  });
  return { reference, authorizationUrl, accessCode };
}

/** STEP 2: ask Paystack what happened, and save the order only for a confirmed, matching payment */
export async function confirmCardPayment(
  userId: string,
  reference: string,
): Promise<PlacedOrderResult> {
  if (!CARD_REFERENCE_PATTERN.test(reference)) throw paymentNotFound();

  // Already confirmed (the return page was opened twice, or reloaded): the same order, no second one
  const existing = await findOrderByPaymentReference(userId, reference);
  if (existing) return { order: existing, created: false };

  if (!isCardPaymentEnabled()) throw cardPaymentOff();

  const transaction = await verifyTransaction(reference);
  if (!transaction || transaction.reference !== reference) throw paymentNotFound();

  // Someone else's payment reference looks exactly like a reference that does not exist
  const snapshot = readSnapshot(transaction.metadata);
  if (!snapshot || snapshot.userId !== userId) throw paymentNotFound();

  if (STILL_PROCESSING.has(transaction.status)) {
    throw new AppError(
      409,
      'PAYMENT_PENDING',
      'Your payment is still being processed. Please wait a moment, then check again.',
    );
  }
  if (transaction.status !== 'success') {
    throw new AppError(
      409,
      'PAYMENT_NOT_COMPLETED',
      'The payment was not completed, so no order was placed. Your cart is still saved.',
    );
  }

  // The money must match EXACTLY what we asked for: right currency, right amount, right snapshot
  const expectedKobo = toKobo(snapshot.priced);
  if (
    transaction.currency !== 'NGN' ||
    transaction.amount !== snapshot.amountKobo ||
    snapshot.amountKobo !== expectedKobo
  ) {
    console.error(`Paystack amount mismatch for ${reference}`); // for the team; no personal data
    throw new AppError(
      409,
      'PAYMENT_MISMATCH',
      `This payment does not match the order. Please contact the restaurant and quote ${reference}.`,
    );
  }

  const contact: OrderContact = snapshot.contact;
  const priced: PricedOrder = snapshot.priced;
  return saveOrder(userId, contact, priced, reference);
}
