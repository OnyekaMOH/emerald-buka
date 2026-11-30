import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import { env } from '../config/env';
import { signAccessToken, verifyAccessToken } from './tokens';

describe('access tokens', () => {
  it('carries who the person is and which session it belongs to', () => {
    const token = signAccessToken('user-1', 'CUSTOMER', 'session-9');
    expect(verifyAccessToken(token)).toEqual({
      userId: 'user-1',
      role: 'CUSTOMER',
      sessionId: 'session-9',
    });
  });

  it('lasts 5 minutes', () => {
    const token = signAccessToken('user-1', 'ADMIN', 'session-9');
    const claims = jwt.decode(token) as { iat: number; exp: number };
    expect(env.ACCESS_TOKEN_TTL_MINUTES).toBe(5);
    expect(claims.exp - claims.iat).toBe(5 * 60);
  });

  it('refuses a token that was not signed by us', () => {
    const forged = jwt.sign(
      { role: 'ADMIN', sid: 'session-9' },
      'not-our-secret-at-all-1234567890',
      {
        subject: 'user-1',
      },
    );
    expect(verifyAccessToken(forged)).toBeNull();
  });

  it('refuses a token without a session id', () => {
    const noSession = jwt.sign({ role: 'ADMIN' }, env.JWT_ACCESS_SECRET, { subject: 'user-1' });
    expect(verifyAccessToken(noSession)).toBeNull();
  });
});
