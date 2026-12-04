/** Pages that must never be the place we send someone back to after signing in */
const NEVER_REDIRECT_TO = new Set(['/login', '/register']);

/**
 * Private pages that belong to one person (their own order, their account, a payment that just
 * happened). Someone who signs in later on the same computer must never be sent to one of these:
 * they are sent to the menu instead.
 */
const PRIVATE_PAGES = [
  /^\/order-confirmation\//,
  /^\/orders(\/|$)/,
  /^\/account$/,
  /^\/checkout\/paystack-return$/,
];

/** The admin dashboard: where every admin lands after signing in */
export const ADMIN_HOME = '/admin';

/**
 * Where an admin goes after signing in, whatever page they were trying to reach. Customers keep
 * the normal rules in getSafeRedirect.
 */
export function getPostLoginPath(role: string | undefined, state: unknown): string {
  if (role === 'ADMIN') return ADMIN_HOME;
  return getSafeRedirect(state);
}

/**
 * Where to go after signing in. The guard stores the page the person wanted in the router's state
 * ({ from: '/checkout' }). We still check it: only an in-app path is accepted, so a crafted value
 * such as "//evil.com" can never send someone to another website (an "open redirect").
 */
export function getSafeRedirect(state: unknown): string {
  if (typeof state !== 'object' || state === null || !('from' in state)) return '/';

  const from: unknown = state.from;
  if (typeof from !== 'string') return '/';

  // One leading slash only; no "//host", no backslashes
  if (!from.startsWith('/') || from.startsWith('//') || from.includes('\\')) return '/';

  const path = from.split(/[?#]/)[0] ?? '/';
  if (NEVER_REDIRECT_TO.has(path)) return '/';
  if (PRIVATE_PAGES.some((pattern) => pattern.test(path))) return '/';

  return from;
}
