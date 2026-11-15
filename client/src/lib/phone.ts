/** Nigerian mobile numbers: 0801 234 5678, 08012345678, +234 801 234 5678, 2348012345678 */
const NG_PHONE = /^(?:\+234|234|0)[789][01]\d{8}$/;

/** "0801 234-5678" becomes "08012345678" (what is sent to the server) */
export function normalizePhone(value: string): string {
  return value.replace(/[\s-]/g, '');
}

export function isValidNigerianPhone(value: string): boolean {
  return NG_PHONE.test(normalizePhone(value));
}

/**
 * A "tap to call" address for a phone number, or null when the text is not a plain phone number.
 * The number was typed by a customer, so it is UNTRUSTED: only digits (and one leading +) may go
 * into the link. Anything else gets no link at all, just plain text.
 */
export function toTelHref(value: string): string | null {
  const digits = normalizePhone(value);
  return /^\+?\d{7,15}$/.test(digits) ? `tel:${digits}` : null;
}
