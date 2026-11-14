import { FULFILLMENT_TYPES } from '@buka/shared';
import { z } from 'zod';

/*
 * Rules for the checkout FORM. They exist to help the customer fix mistakes quickly (UX only).
 * The server checks everything again, because anyone can bypass a browser form.
 */

/** Nigerian mobile numbers: 0801 234 5678, 08012345678, +234 801 234 5678, 2348012345678 */
const NG_PHONE = /^(?:\+234|234|0)[789][01]\d{8}$/;

function isValidPhone(value: string): boolean {
  return NG_PHONE.test(value.replace(/[\s-]/g, ''));
}

function isValidCardNumber(value: string): boolean {
  return /^\d{12,19}$/.test(value.replace(/\s/g, ''));
}

/** "MM/YY" and not in the past. A card works through the END of its expiry month. */
function isFutureExpiry(value: string): boolean {
  const match = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(value.trim());
  if (!match) return false;
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  const now = new Date();
  return year > now.getFullYear() || (year === now.getFullYear() && month >= now.getMonth() + 1);
}

/** The fields of the checkout form. Their rules are added by makeCheckoutSchema below. */
const checkoutFieldsSchema = z.object({
  fulfillment: z.enum(FULFILLMENT_TYPES),

  phone: z
    .string()
    .trim()
    .refine(isValidPhone, 'Enter a valid Nigerian phone number, for example 0801 234 5678'),

  // Required only for rider delivery (see makeCheckoutSchema)
  address: z.string().trim().max(200, 'Please keep the address under 200 characters'),
  deliveryNote: z.string().trim().max(200, 'Please keep this under 200 characters'),

  // DEMO payment fields: only checked when the server has no Paystack key, never sent anywhere, never stored.
  // With Paystack they are not shown at all: the card is typed on Paystack's own page.
  cardName: z.string().trim(),
  cardNumber: z.string().trim(),
  expiry: z.string().trim(),
  cvv: z.string().trim(),
});

/**
 * Builds the form rules. withDemoCard = true checks the four demo card boxes;
 * false (Paystack) skips them, because the card is never typed into this app.
 */
export function makeCheckoutSchema(withDemoCard: boolean) {
  return checkoutFieldsSchema.superRefine((data, ctx) => {
    const problem = (path: keyof CheckoutFormValues, message: string) => {
      ctx.addIssue({ code: 'custom', path: [path], message });
    };

    if (data.fulfillment === 'DELIVERY' && data.address.length < 8) {
      problem('address', 'Enter the address the rider should deliver to');
    }
    if (!withDemoCard) return;

    if (data.cardName.length < 2) problem('cardName', 'Enter the name on the card');
    else if (data.cardName.length > 80) problem('cardName', 'That name is too long');
    if (!isValidCardNumber(data.cardNumber)) {
      problem('cardNumber', 'Enter the card number (digits only)');
    }
    if (!isFutureExpiry(data.expiry)) {
      problem('expiry', 'Use MM/YY with a month that is not in the past');
    }
    if (!/^\d{3,4}$/.test(data.cvv)) problem('cvv', 'Enter the 3 or 4 digit security code');
  });
}

/** The demo-payment rules (kept under the old name for anything that still imports it) */
export const checkoutSchema = makeCheckoutSchema(true);

export type CheckoutFormValues = z.infer<typeof checkoutFieldsSchema>;

export const checkoutDefaults: CheckoutFormValues = {
  fulfillment: 'PICKUP',
  phone: '',
  address: '',
  deliveryNote: '',
  cardName: '',
  cardNumber: '',
  expiry: '',
  cvv: '',
};
