import axios from 'axios';
import type { InternalAxiosRequestConfig } from 'axios';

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

type RetriableConfig = InternalAxiosRequestConfig & { _retried?: boolean };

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
