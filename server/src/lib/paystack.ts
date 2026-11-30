import { z } from 'zod';
import { env } from '../config/env';
import { AppError } from './app-error';
import { withRetry } from '@buka/shared';

/*
 * The ONLY file that talks to Paystack. It knows two calls:
 *   1. initialize: "a customer wants to pay this much": Paystack answers with a payment page address
 *   2. verify:     "did the payment with this reference really succeed, and for how much?"
 *
 * The secret key goes in the Authorization header of these server-to-server calls and NOWHERE
 * else: never in a log, never in an answer to the browser, never in the client code.
 */

const PAYSTACK_API = 'https://api.paystack.co';

/** Never wait forever on Paystack: after 10 seconds the customer gets a clear "try again" */
const TIMEOUT_MS = 10_000;

/** Card payment is on only when the server has a Paystack test key in server/.env */
export function isCardPaymentEnabled(): boolean {
  return env.PAYSTACK_SECRET_KEY !== undefined;
}

export const cardPaymentOff = () =>
  new AppError(503, 'CARD_PAYMENT_OFF', 'Card payment is not set up on this server.');

const providerDown = () =>
  new AppError(
    502,
    'PAYMENT_PROVIDER_ERROR',
    'The card payment service is not answering right now. Please try again in a moment.',
  );

function secretKey(): string {
  const key = env.PAYSTACK_SECRET_KEY;
  if (!key) throw cardPaymentOff();
  return key;
}

/** Paystack's own explanation of a refusal (safe to log: it never contains the key) */
function paystackMessage(body: unknown): string {
  if (typeof body === 'object' && body !== null && 'message' in body) {
    const message = (body as { message: unknown }).message;
    if (typeof message === 'string') return message.slice(0, 200);
  }
  return 'no message';
}

async function callPaystack(
  path: string,
  method: 'GET' | 'POST',
  payload?: unknown,
): Promise<{ httpStatus: number; body: unknown }> {
  const key = secretKey(); // throws "card payment is off" BEFORE any network call
  let response: Response;
  try {
    response = await fetch(`${PAYSTACK_API}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${key}`,
        Accept: 'application/json',
        ...(payload === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    // No answer at all: no internet, DNS failure or the 10-second timeout
    console.error(
      `Paystack ${method} ${path} failed:`,
      error instanceof Error ? error.name : error,
    );
    throw providerDown();
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    body = null; // not JSON: treated as a refusal below
  }
  return { httpStatus: response.status, body };
}

// ---------- 1. Initialize ----------

const initializeAnswerSchema = z.object({
  status: z.literal(true),
  data: z.object({
    authorization_url: z.string().url(),
    // Identifies THIS payment to Paystack's pop-up form. Not a key: it cannot change the amount.
    access_code: z.string().min(1).max(200),
    reference: z.string(),
  }),
});

export interface InitializeInput {
  email: string;
  /** Paystack counts in kobo: ₦1 = 100 kobo */
  amountKobo: number;
  reference: string;
  /** Where Paystack sends the customer back after paying (it adds ?reference=...) */
  callbackUrl: string;
  /** Our own data, stored by Paystack with the payment and returned by verify */
  metadata: unknown;
}

export interface InitializedTransaction {
  /** Paystack's own payment page for this payment (used when the pop-up cannot open) */
  authorizationUrl: string;
  /** Lets Paystack's pop-up form continue this payment inside our checkout page */
  accessCode: string;
}

export async function initializeTransaction(
  input: InitializeInput,
): Promise<InitializedTransaction> {
  const { httpStatus, body } = await callPaystack('/transaction/initialize', 'POST', {
    email: input.email,
    amount: input.amountKobo,
    currency: 'NGN',
    reference: input.reference,
    callback_url: input.callbackUrl,
    metadata: input.metadata,
  });

  const parsed = initializeAnswerSchema.safeParse(body);
  if (httpStatus !== 200 || !parsed.success) {
    // For example a wrong key (401). Logged for us; the customer gets a general message.
    console.error(`Paystack initialize refused (${httpStatus}): ${paystackMessage(body)}`);
    throw providerDown();
  }
  return {
    authorizationUrl: parsed.data.data.authorization_url,
    accessCode: parsed.data.data.access_code,
  };
}

// ---------- 2. Verify ----------

const verifyAnswerSchema = z.object({
  status: z.literal(true),
  data: z.object({
    /** "success", "failed", "abandoned", "ongoing", "pending", ... */
    status: z.string(),
    reference: z.string(),
    /** In kobo */
    amount: z.number().int(),
    currency: z.string(),
    metadata: z.unknown(),
  }),
});

export type VerifiedTransaction = z.infer<typeof verifyAnswerSchema>['data'];

/** True for the "not answering" error, which is the only one worth another try */
const isProviderDown = (error: unknown): boolean =>
  error instanceof AppError && error.code === 'PAYMENT_PROVIDER_ERROR';

/** Asks Paystack what happened to a payment. null = Paystack has never heard of this reference. */
export async function verifyTransaction(reference: string): Promise<VerifiedTransaction | null> {
  // Checking a payment can be repeated safely, so a short Paystack problem is retried with back-off.
  // Starting a payment is NOT retried: each try would set up another payment.
  const { httpStatus, body } = await withRetry(async () => {
    const answer = await callPaystack(
      `/transaction/verify/${encodeURIComponent(reference)}`,
      'GET',
    );
    if (answer.httpStatus >= 500) throw providerDown(); // Paystack is having a problem: try again
    return answer;
  }, isProviderDown);

  if (httpStatus === 400 || httpStatus === 404) return null; // "Transaction reference not found"

  const parsed = verifyAnswerSchema.safeParse(body);
  if (httpStatus !== 200 || !parsed.success) {
    console.error(`Paystack verify refused (${httpStatus}): ${paystackMessage(body)}`);
    throw providerDown();
  }
  return parsed.data.data;
}
