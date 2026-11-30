import { Prisma } from '@prisma/client';
import type { User } from '@prisma/client';
import { userSchema } from '@buka/shared';
import type { LoginInput, RegisterInput, User as PublicUser } from '@buka/shared';
import { env } from '../config/env';
import { AppError } from '../lib/app-error';
import { hashPassword, verifyPassword } from '../lib/passwords';
import { isIdleTooLong } from '../lib/session-rules';
import { prisma } from '../lib/prisma';
import { generateRefreshToken, hashRefreshToken, signAccessToken } from '../lib/tokens';

/*
 * The business rules for accounts. This file knows nothing about HTTP (no req, no res):
 * it takes plain values and returns plain values or throws AppError. That is what makes it testable.
 */

/** What every successful sign-in produces. The controller turns the two tokens into cookies. */
export interface AuthResult {
  user: PublicUser;
  accessToken: string;
  refreshToken: string;
}

/** A refresh token that was already used is replayed within this many seconds: treat it as a harmless race, not theft */
const REUSE_GRACE_SECONDS = 10;

function unauthenticated(): AppError {
  return new AppError(401, 'UNAUTHENTICATED', 'Please sign in');
}

/**
 * The only way a user leaves the server. userSchema has no passwordHash, and parse() drops every
 * field the schema does not list, so the hash can never leak, even through a future mistake.
 */
export function toPublicUser(user: User): PublicUser {
  return userSchema.parse(user);
}

/** Creates a session (a refresh-token record storing only its HASH) and signs an access token for it. */
async function startSession(user: User): Promise<AuthResult> {
  const refreshToken = generateRefreshToken();
  const session = await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: hashRefreshToken(refreshToken),
      expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000),
    },
  });

  return {
    user: toPublicUser(user),
    accessToken: signAccessToken(user.id, user.role, session.id),
    refreshToken,
  };
}

export async function register(input: RegisterInput): Promise<AuthResult> {
  const passwordHash = await hashPassword(input.password);

  try {
    // No "role" here: the schema forbids it and the database default is CUSTOMER.
    const user = await prisma.user.create({
      data: { name: input.name, email: input.email, phone: input.phone, passwordHash },
    });
    return await startSession(user);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
    }
    throw error;
  }
}

export async function login(input: LoginInput): Promise<AuthResult> {
  const user = await prisma.user.findUnique({ where: { email: input.email } });

  // verifyPassword takes the same time whether or not the user exists (see lib/passwords.ts)
  const passwordOk = await verifyPassword(user?.passwordHash ?? null, input.password);

  // ONE message for both "no such email" and "wrong password"
  if (!user || !passwordOk) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect');
  }

  return startSession(user);
}

/**
 * Swaps a valid refresh token for a NEW one (rotation) and a fresh access token.
 * Each refresh token works exactly once. If an old one shows up again, someone may have copied it,
 * so every session of that user is ended.
 */
export async function refreshSession(rawToken: string | undefined): Promise<AuthResult> {
  if (!rawToken) throw unauthenticated();

  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash: hashRefreshToken(rawToken) },
    include: { user: true },
  });
  if (!stored) throw unauthenticated();

  const now = new Date();

  if (stored.revokedAt) {
    const secondsSinceRevoked = (now.getTime() - stored.revokedAt.getTime()) / 1000;
    if (secondsSinceRevoked > REUSE_GRACE_SECONDS) {
      // An OLD token is being used again: a copy may be in the wrong hands. End every session.
      await prisma.refreshToken.updateMany({
        where: { userId: stored.userId, revokedAt: null },
        data: { revokedAt: now },
      });
    }
    // Within the grace window it is most likely two tabs refreshing at once: refuse, but do not punish
    throw unauthenticated();
  }

  if (stored.expiresAt <= now) throw unauthenticated();

  // An admin session that has been idle too long is ended here, and cannot be renewed
  if (isIdleTooLong(stored.user.role, stored.lastUsedAt, now)) {
    await prisma.refreshToken.updateMany({
      where: { id: stored.id, revokedAt: null },
      data: { revokedAt: now },
    });
    throw unauthenticated();
  }

  // Rotate inside one transaction. The update only matches while revokedAt is still empty, so if two
  // requests race, exactly ONE of them wins (count === 1) and the other is refused.
  const newRefreshToken = generateRefreshToken();
  const session = await prisma.$transaction(async (tx) => {
    const revoked = await tx.refreshToken.updateMany({
      where: { id: stored.id, revokedAt: null },
      data: { revokedAt: now },
    });
    if (revoked.count !== 1) return null;

    return tx.refreshToken.create({
      data: {
        userId: stored.userId,
        tokenHash: hashRefreshToken(newRefreshToken),
        expiresAt: new Date(now.getTime() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000),
        lastUsedAt: now, // a refresh counts as activity
      },
    });
  });
  if (!session) throw unauthenticated();

  return {
    user: toPublicUser(stored.user),
    accessToken: signAccessToken(stored.user.id, stored.user.role, session.id),
    refreshToken: newRefreshToken,
  };
}

/** Revokes the refresh token of THIS browser. Always succeeds, even if the token is unknown. */
export async function logout(rawToken: string | undefined): Promise<void> {
  if (!rawToken) return;
  await prisma.refreshToken.updateMany({
    where: { tokenHash: hashRefreshToken(rawToken), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

/** Always reads the database, so a role or points change shows up at once. */
export async function getMe(userId: string): Promise<PublicUser> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw unauthenticated(); // the account was deleted after the token was issued
  return toPublicUser(user);
}
