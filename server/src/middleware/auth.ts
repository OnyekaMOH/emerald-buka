import type { Role } from '@buka/shared';
import type { RequestHandler } from 'express';
import { AppError } from '../lib/app-error';
import { ACCESS_COOKIE } from '../lib/cookies';
import { isSessionUsable } from '../lib/session-rules';
import { prisma } from '../lib/prisma';
import { verifyAccessToken } from '../lib/tokens';

function unauthenticated(): AppError {
  return new AppError(401, 'UNAUTHENTICATED', 'Please sign in');
}

/**
 * Put this on any route that needs a signed-in person. It checks the signature and expiry of the
 * access token, then checks the SESSION on the server: a signed-out or expired session is refused
 * at once, even if its access token has not expired yet. Admin sessions idle for too long are refused too.
 * It records who it is on the request (req.auth).
 */
export const requireAuth: RequestHandler = async (req, _res, next) => {
  try {
    const token: unknown = req.cookies?.[ACCESS_COOKIE];
    const claims = typeof token === 'string' ? verifyAccessToken(token) : null;
    if (!claims) throw unauthenticated();

    const session = await prisma.refreshToken.findUnique({
      where: { id: claims.sessionId },
      include: { user: { select: { role: true } } },
    });
    if (
      !session ||
      session.userId !== claims.userId ||
      !isSessionUsable(
        {
          role: session.user.role,
          revokedAt: session.revokedAt,
          expiresAt: session.expiresAt,
          lastUsedAt: session.lastUsedAt,
        },
        new Date(),
      )
    ) {
      throw unauthenticated();
    }

    req.auth = claims;
    next();
  } catch (error) {
    next(error);
  }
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
