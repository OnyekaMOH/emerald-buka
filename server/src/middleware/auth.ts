import type { Role } from '@buka/shared';
import type { RequestHandler } from 'express';
import { AppError } from '../lib/app-error';
import { ACCESS_COOKIE } from '../lib/cookies';
import { verifyAccessToken } from '../lib/tokens';

/**
 * Put this on any route that needs a signed-in person. It reads the access cookie, checks the
 * signature and expiry, and records who it is on the request (req.auth).
 * The role comes from the token, so a role change takes effect when the token is renewed
 * (within 15 minutes). /auth/me always reads the database, so it is never stale.
 */
export const requireAuth: RequestHandler = (req, _res, next) => {
  const token: unknown = req.cookies?.[ACCESS_COOKIE];
  const claims = typeof token === 'string' ? verifyAccessToken(token) : null;

  if (!claims) {
    next(new AppError(401, 'UNAUTHENTICATED', 'Please sign in'));
    return;
  }

  req.auth = claims;
  next();
};

/**
 * Put this AFTER requireAuth on routes only some roles may use, for example requireRole('ADMIN').
 * 401 means "we do not know who you are"; 403 means "we know who you are, and the answer is no".
 */
export function requireRole(role: Role): RequestHandler {
  return (req, _res, next) => {
    if (req.auth?.role !== role) {
      next(new AppError(403, 'FORBIDDEN', 'You do not have permission to do this'));
      return;
    }
    next();
  };
}
