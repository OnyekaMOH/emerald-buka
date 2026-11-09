import { AppError } from './app-error';

/**
 * Accepts "123" or the screen format "EB-000123" and returns 123.
 * Anything else is a 400 before we touch the database. At most 9 digits, so the number always fits
 * the database's integer.
 */
const ORDER_NUMBER_PATTERN = /^(?:EB-)?0*(\d{1,9})$/;

export function readOrderNumber(value: unknown): number {
  const digits = typeof value === 'string' ? ORDER_NUMBER_PATTERN.exec(value)?.[1] : undefined;
  const orderNumber = digits === undefined ? 0 : Number.parseInt(digits, 10);
  if (orderNumber < 1) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid input', [
      { path: 'orderNumber', message: 'That is not a valid order number' },
    ]);
  }
  return orderNumber;
}
