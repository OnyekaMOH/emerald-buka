import cookieParser from 'cookie-parser';
import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '../lib/prisma';
import { signAccessToken } from '../lib/tokens';
import { errorHandler } from './error-handler';
import { requireAuth } from './auth';

// The database is replaced by a stand-in, so these tests run without a real database.
vi.mock('../lib/prisma', () => ({
  prisma: { refreshToken: { findUnique: vi.fn() } },
}));

const HOUR = 60 * 60 * 1000;
const findSession = vi.mocked(prisma.refreshToken.findUnique);

function sessionRow(
  overrides: Partial<{
    userId: string;
    role: 'ADMIN' | 'CUSTOMER';
    revokedAt: Date | null;
    expiresAt: Date;
    lastUsedAt: Date;
  }> = {},
) {
  return {
    id: 'session-1',
    userId: 'user-1',
    revokedAt: null,
    expiresAt: new Date(Date.now() + 24 * HOUR),
    lastUsedAt: new Date(),
    user: { role: overrides.role ?? 'CUSTOMER' },
    ...overrides,
  };
}

const app = express();
app.use(cookieParser());
app.get('/protected', requireAuth, (_req, res) => {
  res.json({ ok: true });
});
app.use(errorHandler);

function tokenFor(role: 'ADMIN' | 'CUSTOMER' = 'CUSTOMER') {
  return signAccessToken('user-1', role, 'session-1');
}

describe('requireAuth', () => {
  beforeEach(() => {
    findSession.mockReset();
  });

  it('refuses a request with no access token', async () => {
    const res = await request(app).get('/protected');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
    expect(findSession).not.toHaveBeenCalled();
  });

  it('accepts an active customer session', async () => {
    findSession.mockResolvedValue(sessionRow() as never);
    const res = await request(app).get('/protected').set('Cookie', `access_token=${tokenFor()}`);
    expect(res.status).toBe(200);
  });

  it('refuses the access token straight after logout, before it expires', async () => {
    // Logout sets revokedAt on the session. The access token itself is still valid for 5 minutes.
    findSession.mockResolvedValue(sessionRow({ revokedAt: new Date() }) as never);
    const res = await request(app).get('/protected').set('Cookie', `access_token=${tokenFor()}`);
    expect(res.status).toBe(401);
  });

  it('refuses a session past its expiry', async () => {
    findSession.mockResolvedValue(sessionRow({ expiresAt: new Date(Date.now() - HOUR) }) as never);
    const res = await request(app).get('/protected').set('Cookie', `access_token=${tokenFor()}`);
    expect(res.status).toBe(401);
  });

  it('signs out an admin idle for 25 hours', async () => {
    findSession.mockResolvedValue(
      sessionRow({ role: 'ADMIN', lastUsedAt: new Date(Date.now() - 25 * HOUR) }) as never,
    );
    const res = await request(app)
      .get('/protected')
      .set('Cookie', `access_token=${tokenFor('ADMIN')}`);
    expect(res.status).toBe(401);
  });

  it('keeps an admin signed in at 23 hours idle', async () => {
    findSession.mockResolvedValue(
      sessionRow({ role: 'ADMIN', lastUsedAt: new Date(Date.now() - 23 * HOUR) }) as never,
    );
    const res = await request(app)
      .get('/protected')
      .set('Cookie', `access_token=${tokenFor('ADMIN')}`);
    expect(res.status).toBe(200);
  });

  it('never signs out a customer for inactivity', async () => {
    findSession.mockResolvedValue(
      sessionRow({
        lastUsedAt: new Date(Date.now() - 30 * 24 * HOUR),
        expiresAt: new Date(Date.now() + HOUR),
      }) as never,
    );
    const res = await request(app).get('/protected').set('Cookie', `access_token=${tokenFor()}`);
    expect(res.status).toBe(200);
  });

  it('refuses a session that belongs to a different person', async () => {
    findSession.mockResolvedValue(sessionRow({ userId: 'someone-else' }) as never);
    const res = await request(app).get('/protected').set('Cookie', `access_token=${tokenFor()}`);
    expect(res.status).toBe(401);
  });
});
