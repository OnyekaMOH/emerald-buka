import cookieParser from 'cookie-parser';
import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { firebaseAuth } from '../lib/firebase-admin';
import { errorHandler } from '../middleware/error-handler';
import { authRouter } from './auth.routes';

vi.mock('../lib/prisma', () => ({
  prisma: {
    user: {
      create: vi.fn(async () => ({
        id: 'user-new',
        name: 'Ada',
        email: 'ada@example.test',
        phone: '08012345678',
        role: 'CUSTOMER',
        loyaltyPoints: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      })),
      delete: vi.fn(async () => ({})),
    },
    refreshToken: { create: vi.fn(async () => ({ id: 'session-new' })) },
  },
}));
vi.mock('../lib/firebase-admin', () => ({ firebaseAuth: vi.fn() }));

const getFirebase = vi.mocked(firebaseAuth);

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api/v1/auth', authRouter);
app.use(errorHandler);

beforeEach(() => {
  getFirebase.mockReset();
  getFirebase.mockReturnValue({
    createUser: vi.fn(async () => ({ uid: 'uid-new' })),
  } as never);
});

describe('registration waits for the email to be confirmed', () => {
  it('creates the account but gives no login cookies', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .set({ 'X-Requested-With': 'XMLHttpRequest', Origin: 'http://localhost:5173' })
      .send({
        name: 'Ada Test',
        email: 'ada@example.test',
        phone: '08012345678',
        password: 'TestPass123',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.email).toBe('ada@example.test');
    expect(res.headers['set-cookie']).toBeUndefined();
  });
});
