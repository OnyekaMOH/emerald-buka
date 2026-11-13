/** Nigerian mobile numbers: 0801 234 5678, 08012345678, +234 801 234 5678, 2348012345678 */
const NG_PHONE = /^(?:\+234|234|0)[789][01]\d{8}$/;

/** "0801 234-5678" becomes "08012345678" (what is sent to the server) */
export function normalizePhone(value: string): string {
  return value.replace(/[\s-]/g, '');
}

export function isValidNigerianPhone(value: string): boolean {
  return NG_PHONE.test(normalizePhone(value));
}
