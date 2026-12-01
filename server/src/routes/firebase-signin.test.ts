import cookieParser from 'cookie-parser';
import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { firebaseAuth } from '../lib/firebase-admin';
import { prisma } from '../lib/prisma';
import { errorHandler } from '../middleware/error-handler';
import { authRouter } from './auth.routes';

vi.mock('../lib/prisma', () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    refreshToken: { create: vi.fn(async () => ({ id: 'session-1' })) },
  },
}));
vi.mock('../lib/firebase-admin', () => ({ firebaseAuth: vi.fn() }));

const findUser = vi.mocked(prisma.user.findUnique);
const getFirebase = vi.mocked(firebaseAuth);

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api/v1/auth', authRouter);
app.use(errorHandler);

const TOKEN = 'a-firebase-id-token-that-is-long-enough-to-pass-validation';
const headers = { 'X-Requested-With': 'XMLHttpRequest', Origin: 'http://localhost:5173' };

beforeEach(() => {
  findUser.mockReset();
  getFirebase.mockReset();
});

describe('sign-in through Firebase', () => {
  it('starts a session for a valid Firebase token', async () => {
    getFirebase.mockReturnValue({
      verifyIdToken: vi.fn(async () => ({ email: 'ada@example.test', email_verified: true })),
    } as never);
    findUser.mockResolvedValue({
      id: 'user-1',
      name: 'Ada',
      email: 'ada@example.test',
      phone: '08012345678',
      role: 'CUSTOMER',
      loyaltyPoints: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as never);

    const res = await request(app)
      .post('/api/v1/auth/firebase-login')
      .set(headers)
      .send({ idToken: TOKEN });

    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe('ada@example.test');
    const cookies = res.headers['set-cookie'] as unknown as string[];
    expect(cookies.some((c) => c.startsWith('access_token='))).toBe(true);
  });

  it('refuses a token Firebase does not accept, with the same message as a wrong password', async () => {
    getFirebase.mockReturnValue({
      verifyIdToken: vi.fn(async () => {
        throw new Error('invalid token');
      }),
    } as never);

    const res = await request(app)
      .post('/api/v1/auth/firebase-login')
      .set(headers)
      .send({ idToken: TOKEN });

    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Incorrect email or password.');
  });

  it('refuses a valid Firebase account that has no profile here', async () => {
    getFirebase.mockReturnValue({
      verifyIdToken: vi.fn(async () => ({ email: 'stranger@example.test', email_verified: true })),
    } as never);
    findUser.mockResolvedValue(null);

    const res = await request(app)
      .post('/api/v1/auth/firebase-login')
      .set(headers)
      .send({ idToken: TOKEN });
    expect(res.status).toBe(401);
  });

  it('says sign-in is unavailable when Firebase is not set up', async () => {
    getFirebase.mockReturnValue(null);
    const res = await request(app)
      .post('/api/v1/auth/firebase-login')
      .set(headers)
      .send({ idToken: TOKEN });
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('SIGNIN_UNAVAILABLE');
  });

  it('no longer accepts a password on the old sign-in route', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .set(headers)
      .send({ email: 'ada@example.test', password: 'TestPass123' });
    expect(res.status).toBe(404);
  });

  it('refuses a session until the email address is confirmed', async () => {
    getFirebase.mockReturnValue({
      verifyIdToken: vi.fn(async () => ({ email: 'ada@example.test', email_verified: false })),
    } as never);

    const res = await request(app)
      .post('/api/v1/auth/firebase-login')
      .set(headers)
      .send({ idToken: TOKEN });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('EMAIL_NOT_CONFIRMED');
    expect(res.headers['set-cookie']).toBeUndefined();
  });
});
