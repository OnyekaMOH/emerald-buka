import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import cookieParser from 'cookie-parser';
import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '../lib/app-error';
import { errorHandler } from './error-handler';
import { requestFingerprint, requireIdempotencyKey } from './idempotency';

// A stand-in for the idempotency table. It keeps the same rules the database enforces:
// one record per (scope, key), and a duplicate create fails with code P2002.
interface Row {
  id: string;
  scope: string;
  key: string;
  requestHash: string;
  responseStatus: number | null;
  responseBody: unknown;
  expiresAt: Date;
}
const rows: Row[] = [];

vi.mock('../lib/prisma', () => ({
  prisma: {
    idempotencyRecord: {
      findUnique: vi.fn(
        async ({ where }: { where: { scope_key: { scope: string; key: string } } }) => {
          const { scope, key } = where.scope_key;
          return rows.find((r) => r.scope === scope && r.key === key) ?? null;
        },
      ),
      create: vi.fn(
        async ({ data }: { data: Omit<Row, 'id' | 'responseStatus' | 'responseBody'> }) => {
          if (rows.some((r) => r.scope === data.scope && r.key === data.key)) {
            throw new Prisma.PrismaClientKnownRequestError('duplicate', {
              code: 'P2002',
              clientVersion: '6.19.3',
            });
          }
          const row: Row = { id: randomUUID(), responseStatus: null, responseBody: null, ...data };
          rows.push(row);
          return row;
        },
      ),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<Row> }) => {
        const row = rows.find((r) => r.id === where.id);
        if (!row) throw new Error('no such record');
        Object.assign(row, data);
        return row;
      }),
      deleteMany: vi.fn(async ({ where }: { where: { id?: string; responseStatus?: null } }) => {
        const before = rows.length;
        for (let i = rows.length - 1; i >= 0; i -= 1) {
          const r = rows[i]!;
          const matches =
            (where.id === undefined || r.id === where.id) &&
            (where.responseStatus !== null || r.responseStatus === null);
          if (matches && (where.id !== undefined || where.responseStatus === null))
            rows.splice(i, 1);
        }
        return { count: before - rows.length };
      }),
    },
  },
}));

let handlerRuns = 0;

const app = express();
app.use(express.json());
app.use(cookieParser());
// A stand-in for requireAuth: the person is read from a test header
app.use((req, _res, next) => {
  req.auth = {
    userId: req.get('x-test-user') ?? 'user-1',
    role: 'CUSTOMER',
  };
  next();
});
app.post('/action', requireIdempotencyKey(), (req, res, next) => {
  handlerRuns += 1;
  if (req.body?.fail) {
    next(new AppError(400, 'BAD_INPUT', 'Something is wrong with this action'));
    return;
  }
  res.status(201).json({ success: true, data: { run: handlerRuns, amount: req.body?.amount } });
});
app.use(errorHandler);

const KEY = 'order-attempt-0001';

beforeEach(() => {
  rows.length = 0;
  handlerRuns = 0;
});

describe('idempotency keys', () => {
  it('refuses an action with no key', async () => {
    const res = await request(app).post('/action').send({ amount: 100 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('IDEMPOTENCY_KEY_REQUIRED');
    expect(handlerRuns).toBe(0);
  });

  it('refuses a malformed key', async () => {
    const res = await request(app)
      .post('/action')
      .set('Idempotency-Key', 'short')
      .send({ amount: 100 });
    expect(res.status).toBe(400);
    expect(handlerRuns).toBe(0);
  });

  it('runs an action once when the same key is sent twice', async () => {
    const first = await request(app)
      .post('/action')
      .set('Idempotency-Key', KEY)
      .send({ amount: 100 });
    const second = await request(app)
      .post('/action')
      .set('Idempotency-Key', KEY)
      .send({ amount: 100 });

    expect(handlerRuns).toBe(1);
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(second.body).toEqual(first.body);
  });

  it('runs each action when the keys are different', async () => {
    await request(app).post('/action').set('Idempotency-Key', 'key-aaaaaaaa').send({ amount: 100 });
    await request(app).post('/action').set('Idempotency-Key', 'key-bbbbbbbb').send({ amount: 100 });
    expect(handlerRuns).toBe(2);
  });

  it('refuses a key that is reused for a different action', async () => {
    await request(app).post('/action').set('Idempotency-Key', KEY).send({ amount: 100 });
    const res = await request(app)
      .post('/action')
      .set('Idempotency-Key', KEY)
      .send({ amount: 999 });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('IDEMPOTENCY_KEY_REUSED');
    expect(handlerRuns).toBe(1);
  });

  it('keeps one person’s key separate from another person’s', async () => {
    await request(app)
      .post('/action')
      .set('Idempotency-Key', KEY)
      .set('x-test-user', 'user-1')
      .send({ amount: 100 });
    await request(app)
      .post('/action')
      .set('Idempotency-Key', KEY)
      .set('x-test-user', 'user-2')
      .send({ amount: 100 });
    expect(handlerRuns).toBe(2);
  });

  it('lets a failed action be tried again with the same key', async () => {
    const failed = await request(app)
      .post('/action')
      .set('Idempotency-Key', KEY)
      .send({ fail: true });
    expect(failed.status).toBe(400);
    expect(rows).toHaveLength(0);

    const retry = await request(app)
      .post('/action')
      .set('Idempotency-Key', KEY)
      .send({ amount: 100 });
    expect(retry.status).toBe(201);
    expect(handlerRuns).toBe(2);
  });

  it('answers 409 while the same action is still running', async () => {
    rows.push({
      id: randomUUID(),
      scope: 'user-1',
      key: KEY,
      requestHash: requestFingerprint('POST', '/action', { amount: 100 }),
      responseStatus: null,
      responseBody: null,
      expiresAt: new Date(Date.now() + 60_000),
    });

    const res = await request(app)
      .post('/action')
      .set('Idempotency-Key', KEY)
      .send({ amount: 100 });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('REQUEST_IN_PROGRESS');
    expect(handlerRuns).toBe(0);
  });

  it('treats a key older than 24 hours as new', async () => {
    rows.push({
      id: randomUUID(),
      scope: 'user-1',
      key: KEY,
      requestHash: requestFingerprint('POST', '/action', { amount: 100 }),
      responseStatus: 201,
      responseBody: { success: true, data: { run: 0 } },
      expiresAt: new Date(Date.now() - 1000),
    });

    const res = await request(app)
      .post('/action')
      .set('Idempotency-Key', KEY)
      .send({ amount: 100 });
    expect(res.status).toBe(201);
    expect(handlerRuns).toBe(1);
  });
});
