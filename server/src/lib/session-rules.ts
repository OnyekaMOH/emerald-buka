import type { Role } from '@buka/shared';

/**
 * Admin accounts are signed out after this many hours without activity. Customers have no
 * inactivity rule: their sessions still end at logout or when the refresh token expires (7 days).
 */
export const ADMIN_IDLE_LIMIT_HOURS = 24;
const ADMIN_IDLE_LIMIT_MS = ADMIN_IDLE_LIMIT_HOURS * 60 * 60 * 1000;

export interface SessionState {
  role: Role;
  revokedAt: Date | null;
  expiresAt: Date;
  lastUsedAt: Date;
}

/** True when this role must be signed out because the session has been idle too long */
export function isIdleTooLong(role: Role, lastUsedAt: Date, now: Date): boolean {
  return role === 'ADMIN' && now.getTime() - lastUsedAt.getTime() > ADMIN_IDLE_LIMIT_MS;
}

/** True only when the session has not been signed out, has not expired, and is not idle too long */
export function isSessionUsable(session: SessionState, now: Date): boolean {
  if (session.revokedAt) return false;
  if (session.expiresAt <= now) return false;
  return !isIdleTooLong(session.role, session.lastUsedAt, now);
}
