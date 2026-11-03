import axios from 'axios';

export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    if (error.code === 'ECONNABORTED') return 'The request took too long. Please try again.';
    if (!error.response) return 'Cannot reach the server. Check your connection and try again.';
    const message = (error.response.data as { error?: { message?: unknown } } | undefined)?.error
      ?.message;
    if (typeof message === 'string' && message.length > 0) return message;
  }
  return 'Something went wrong. Please try again.';
}
