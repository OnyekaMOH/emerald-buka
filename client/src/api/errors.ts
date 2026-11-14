import axios from 'axios';

/*
 * The server always answers a problem in one shape:
 *   { success: false, error: { code: 'EMAIL_TAKEN', message: 'safe text', details?: [...] } }
 * These three helpers are the only place the app reads that shape.
 */

interface ErrorBody {
  error?: { code?: unknown; message?: unknown; details?: unknown };
}

function readErrorBody(error: unknown): ErrorBody['error'] {
  if (!axios.isAxiosError(error)) return undefined;
  const body: unknown = error.response?.data;
  if (typeof body !== 'object' || body === null) return undefined;
  return (body as ErrorBody).error;
}

/** The server's error code, for example "INVALID_CREDENTIALS". null when there is none. */
export function getApiErrorCode(error: unknown): string | null {
  const code = readErrorBody(error)?.code;
  return typeof code === 'string' ? code : null;
}

/** The first field-level explanation of a validation problem, when the server sent one */
export function getApiErrorDetail(error: unknown): string | null {
  const details = readErrorBody(error)?.details;
  if (!Array.isArray(details)) return null;
  const first: unknown = details[0];
  if (typeof first !== 'object' || first === null || !('message' in first)) return null;
  return typeof first.message === 'string' && first.message.length > 0 ? first.message : null;
}

/** The HTTP status, for example 404. null when the server never answered. */
export function getHttpStatus(error: unknown): number | null {
  return axios.isAxiosError(error) ? (error.response?.status ?? null) : null;
}

/**
 * Text that is safe to show a person. It is either the server's own safe message or a friendly
 * default, never raw technical text (security note B8.3).
 */
export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    if (error.code === 'ECONNABORTED') return 'The request took too long. Please try again.';
    if (!error.response) return 'Cannot reach the server. Check your connection and try again.';

    const message = readErrorBody(error)?.message;
    if (typeof message === 'string' && message.length > 0) return message;

    // No envelope at all: usually the server is not running and the proxy answered instead
    if (error.response.status >= 500) {
      return 'The server is not responding right now. Please try again shortly.';
    }
  }
  return 'Something went wrong. Please try again.';
}
