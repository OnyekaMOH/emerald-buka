/** Pages that must never be the place we send someone back to after signing in */
const NEVER_REDIRECT_TO = new Set(['/login', '/register']);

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

  return from;
}
