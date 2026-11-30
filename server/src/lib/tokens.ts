import { createHash, randomBytes } from 'node:crypto';
import { ROLES } from '@buka/shared';
import type { Role } from '@buka/shared';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env';

/*
 * Two kinds of token:
 * - ACCESS token: a signed JWT, valid 15 minutes, proves who you are on each request.
 *   Short life = a stolen one stops working quickly.
 * - REFRESH token: a random secret, valid 7 days, only used to get a new access token.
 *   Not a JWT: the server stores a HASH of it, so it can be revoked (logout, theft).
 */

// "sid" is the id of the session (the refresh-token record) this access token belongs to.
// The server checks that session on every request, so logging out ends access at once.
const accessPayloadSchema = z.object({
  sub: z.string().min(1),
  role: z.enum(ROLES),
  sid: z.string().min(1),
});

export interface AccessTokenClaims {
  userId: string;
  role: Role;
  sessionId: string;
}

export function signAccessToken(userId: string, role: Role, sessionId: string): string {
  return jwt.sign({ role, sid: sessionId }, env.JWT_ACCESS_SECRET, {
    algorithm: 'HS256',
    subject: userId,
    expiresIn: env.ACCESS_TOKEN_TTL_MINUTES * 60, // seconds
  });
}

/** Returns who the token belongs to, or null if it is forged, expired or malformed. */
export function verifyAccessToken(token: string): AccessTokenClaims | null {
  try {
    // Naming the allowed algorithm blocks "algorithm confusion" attacks
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] });
    const parsed = accessPayloadSchema.safeParse(decoded);
    return parsed.success
      ? { userId: parsed.data.sub, role: parsed.data.role, sessionId: parsed.data.sid }
      : null;
  } catch {
    return null;
  }
}

/** 32 random bytes = 256 bits: impossible to guess. Shown to the browser once, then only its hash is kept. */
export function generateRefreshToken(): string {
  return randomBytes(32).toString('base64url');
}

/**
 * SHA-256 is right for THIS job because the token is already random and long. (Passwords are short
 * and guessable, which is why they need the slow argon2 instead.)
 */
export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
