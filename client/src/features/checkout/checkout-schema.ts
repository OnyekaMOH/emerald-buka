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

export const checkoutSchema = z
  .object({
    fulfillment: z.enum(FULFILLMENT_TYPES),

    fullName: z.string().trim().min(2, 'Enter your full name').max(80, 'That name is too long'),
    phone: z
      .string()
      .trim()
      .refine(isValidPhone, 'Enter a valid Nigerian phone number, for example 0801 234 5678'),

    // Required only for rider delivery (see the refine below)
    address: z.string().trim().max(200, 'Please keep the address under 200 characters'),
    deliveryNote: z.string().trim().max(200, 'Please keep this under 200 characters'),

    // DEMO payment fields: checked for shape, never sent anywhere, never stored
    cardName: z
      .string()
      .trim()
      .min(2, 'Enter the name on the card')
      .max(80, 'That name is too long'),
    cardNumber: z.string().trim().refine(isValidCardNumber, 'Enter the card number (digits only)'),
    expiry: z
      .string()
      .trim()
      .refine(isFutureExpiry, 'Use MM/YY with a month that is not in the past'),
    cvv: z
      .string()
      .trim()
      .regex(/^\d{3,4}$/, 'Enter the 3 or 4 digit security code'),
  })
  .refine((data) => data.fulfillment === 'PICKUP' || data.address.length >= 8, {
    message: 'Enter the address the rider should deliver to',
    path: ['address'],
  });

export type CheckoutFormValues = z.infer<typeof checkoutSchema>;

export const checkoutDefaults: CheckoutFormValues = {
  fulfillment: 'PICKUP',
  fullName: '',
  phone: '',
  address: '',
  deliveryNote: '',
  cardName: '',
  cardNumber: '',
  expiry: '',
  cvv: '',
};
