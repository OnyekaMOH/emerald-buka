import axios from 'axios';
import { withRetry } from '@buka/shared';
import { getApiErrorCode } from './errors';

/** Answers that mean "busy or briefly down, try again" */
const RETRY_STATUSES = new Set([429, 502, 503, 504]);

/**
 * True when trying the same request again is worth it:
 * - no answer at all (no connection, or the request timed out)
 * - the server says it is busy or briefly down (429, 502, 503, 504)
 * - the same action is still running on the server (409 REQUEST_IN_PROGRESS), so a moment later
 *   the first answer is ready
 * Any other answer (a wrong input, a refusal) is never retried.
 */
export function isRetryableRequestError(error: unknown): boolean {
  if (!axios.isAxiosError(error)) return false;
  if (!error.response) return true;
  if (RETRY_STATUSES.has(error.response.status)) return true;
  return error.response.status === 409 && getApiErrorCode(error) === 'REQUEST_IN_PROGRESS';
}

/**
 * Runs a request and tries again with back-off when it is worth it. Use it only for requests that
 * are safe to repeat: reads, and actions that carry an Idempotency-Key (the same key gives the
 * same answer, so nothing is done twice).
 */
export function retryRequest<T>(request: () => Promise<T>): Promise<T> {
  return withRetry(request, isRetryableRequestError);
}
