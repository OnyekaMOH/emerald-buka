import axios from 'axios';
import type { InternalAxiosRequestConfig } from 'axios';
import { DEFAULT_BACKOFF, backoffDelayMs } from '@buka/shared';
import { isRetryableRequestError } from './retry-policy';

/**
 * The one Axios instance for the whole app.
 * - baseURL "/api/v1": a path on the page's OWN address. In development Vite forwards it to the
 *   server (see vite.config.ts), so the login cookies belong to one origin.
 * - withCredentials: the browser attaches the httpOnly login cookies by itself.
 * - X-Requested-With: the server's CSRF guard refuses changing requests without it.
 * - timeout: never wait forever on a slow server.
 * - No Authorization header and nothing in localStorage: this file never sees a token.
 */
export const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api/v1',
  withCredentials: true,
  timeout: 10_000,
  headers: { 'X-Requested-With': 'XMLHttpRequest' },
});

// ---------- Expired login: one shared refresh, one retry (decision D229) ----------

/** These answer 401 for their own reasons (wrong password, for example): never refresh for them */
const NO_REFRESH_PATHS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout'];

type RetriableConfig = InternalAxiosRequestConfig & { _retried?: boolean; _attempts?: number };

const pause = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** renewed = carry on; expired = the server says the session is over; failed = could not ask */
type RefreshOutcome = 'renewed' | 'expired' | 'failed';

let refreshInFlight: Promise<RefreshOutcome> | null = null;
let sessionExpiredHandler: (() => void) | null = null;

/** The app registers what "signed out by the server" means (see app/query-client.ts) */
export function onSessionExpired(handler: () => void): void {
  sessionExpiredHandler = handler;
}

/**
 * Asks the server for a fresh 15-minute login. If five requests fail together, they all wait
 * for the SAME promise, so the server is asked once (each refresh token works exactly once).
 */
function refreshSession(): Promise<RefreshOutcome> {
  refreshInFlight ??= http
    .post('/auth/refresh')
    .then(
      (): RefreshOutcome => 'renewed',
      (error: unknown): RefreshOutcome =>
        axios.isAxiosError(error) && error.response?.status === 401 ? 'expired' : 'failed',
    )
    .finally(() => {
      refreshInFlight = null;
    });
  return refreshInFlight;
}

function skipsRefresh(url: string | undefined): boolean {
  return url === undefined || NO_REFRESH_PATHS.some((path) => url.endsWith(path));
}

http.interceptors.response.use(undefined, async (error: unknown) => {
  if (!axios.isAxiosError(error)) throw error;

  const config = error.config as RetriableConfig | undefined;

  // Reads (GET) are safe to repeat: a brief network or server problem is retried with back-off,
  // 0.5 s, then 1 s, then 2 s. Changing requests are retried only through retryRequest (with a key).
  if (
    config !== undefined &&
    config.method === 'get' &&
    isRetryableRequestError(error) &&
    (config._attempts ?? 0) < DEFAULT_BACKOFF.retries
  ) {
    config._attempts = (config._attempts ?? 0) + 1;
    await pause(backoffDelayMs(config._attempts));
    return http(config);
  }
  const shouldTryRefresh =
    error.response?.status === 401 &&
    config !== undefined &&
    !config._retried && // a request is repeated at most once, so this can never loop
    !skipsRefresh(config.url);
  if (!shouldTryRefresh) throw error;

  config._retried = true;
  const outcome = await refreshSession();
  if (outcome === 'renewed') return http(config); // same request again, now with fresh cookies
  if (outcome === 'expired') sessionExpiredHandler?.();
  throw error;
});
