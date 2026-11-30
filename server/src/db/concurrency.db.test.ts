import { randomUUID } from 'node:crypto';
import { getNextStatuses, type OrderStatus, type RegisterInput } from '@buka/shared';
import cookieParser from 'cookie-parser';
import express from 'express';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '../lib/app-error';
import { prisma } from '../lib/prisma';
import { errorHandler } from '../middleware/error-handler';
import { requireIdempotencyKey } from '../middleware/idempotency';
import { advanceOrderStatus } from '../services/admin-orders.service';
import { register, refreshSession } from '../services/auth.service';
import { type OrderContact, type PricedOrder, saveOrder } from '../services/orders.service';

// Database tests never touch the real Firebase project: a stand-in creates the account instead
vi.mock('../lib/firebase-admin', () => ({
  firebaseAuth: () => ({
    createUser: async () => ({ uid: 'test-only' }),
  }),
}));

// SAFETY: these tests erase data. They may run only against the local test database.
const target = new URL(process.env.DATABASE_URL ?? '');
if (
  target.pathname !== '/emerald_buka_test' ||
  !['localhost', '127.0.0.1'].includes(target.hostname)
) {
  throw new Error('Database tests run only against the local emerald_buka_test database.');
}

async function erase() {
  await prisma.loyaltyTransaction.deleteMany();
  await prisma.orderStatusEvent.deleteMany();
  await prisma.orderItemAddOn.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.idempotencyRecord.deleteMany();
  await prisma.addOn.deleteMany();
  await prisma.meal.deleteMany();
  await prisma.category.deleteMany();
  await prisma.user.deleteMany();
}

async function makeMeal(price: number) {
  const category = await prisma.category.create({
    data: { slug: `c-${randomUUID()}`, name: 'Test rice', sortOrder: 1 },
  });
  return prisma.meal.create({
    data: {
      categoryId: category.id,
      name: 'Test meal',
      slug: `m-${randomUUID()}`,
      description: 'Test',
      price,
      imageUrl: '/test.jpg',
    },
  });
}

async function makeUser(role: 'CUSTOMER' | 'ADMIN' = 'CUSTOMER') {
  return prisma.user.create({
    data: {
      name: 'Test person',
      email: `${randomUUID()}@example.test`,
      phone: '08012345678',
      passwordHash: 'not-used-in-these-tests',
      role,
    },
  });
}

const contact: OrderContact = {
  fulfillment: 'PICKUP',
  contactPhone: '08012345678',
  deliveryAddress: null,
  landmark: null,
  note: null,
};

function pricedFor(mealId: string, mealName: string, unitPrice: number): PricedOrder {
  return {
    lines: [{ mealId, mealName, unitPrice, quantity: 1, note: null, addOns: [] }],
    subtotal: unitPrice,
    deliveryFee: 0,
  };
}

async function makeOrder(userId: string, unitPrice = 2500) {
  const meal = await makeMeal(unitPrice);
  const result = await saveOrder(
    userId,
    contact,
    pricedFor(meal.id, meal.name, unitPrice),
    `EBP-${randomUUID()}`,
  );
  return result.order;
}

beforeEach(erase);
afterAll(async () => {
  await erase();
  await prisma.$disconnect();
});

describe('many requests at the same moment (real database)', () => {
  it('two refreshes of the same login at once: exactly one succeeds, and the person stays signed in', async () => {
    const input: RegisterInput = {
      name: 'Refresh test',
      email: `${randomUUID()}@example.test`,
      phone: '08012345678',
      password: 'TestPass123',
    };
    const { refreshToken } = await register(input);

    const results = await Promise.allSettled([
      refreshSession(refreshToken),
      refreshSession(refreshToken),
    ]);

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    // The losing request did not end the other sessions: one active session remains
    expect(await prisma.refreshToken.count({ where: { revokedAt: null } })).toBe(1);
  });

  it('the same payment saved five times at once makes exactly one order', async () => {
    const user = await makeUser();
    const meal = await makeMeal(2500);
    const reference = `EBP-${randomUUID()}`;

    const results = await Promise.allSettled(
      Array.from({ length: 5 }, () =>
        saveOrder(user.id, contact, pricedFor(meal.id, meal.name, 2500), reference),
      ),
    );

    expect(results.every((r) => r.status === 'fulfilled')).toBe(true);
    const orderIds = new Set(
      results.flatMap((r) => (r.status === 'fulfilled' ? [r.value.order.id] : [])),
    );
    expect(orderIds.size).toBe(1);
    expect(await prisma.order.count({ where: { paymentReference: reference } })).toBe(1);
    const createdCount = results.filter((r) => r.status === 'fulfilled' && r.value.created).length;
    expect(createdCount).toBe(1);
  });

  it('two admins moving the same order at once: only one move happens', async () => {
    const customer = await makeUser();
    const admin = await makeUser('ADMIN');
    const order = await makeOrder(customer.id);

    const results = await Promise.allSettled([
      advanceOrderStatus(admin.id, order.orderNumber, { status: 'PREPARING' }),
      advanceOrderStatus(admin.id, order.orderNumber, { status: 'PREPARING' }),
    ]);

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const failed = results.find((r) => r.status === 'rejected');
    expect(failed?.status === 'rejected' && failed.reason).toBeInstanceOf(AppError);
    expect(failed?.status === 'rejected' && (failed.reason as AppError).status).toBe(409);
    // One record for placing the order, and one for the single move
    expect(await prisma.orderStatusEvent.count({ where: { orderId: order.id } })).toBe(2);
  });

  it('a completed order gives its loyalty points once, even when completed twice at once', async () => {
    const customer = await makeUser();
    const admin = await makeUser('ADMIN');
    const order = await makeOrder(customer.id, 50_000);

    // Walk the order forward to the step just before COMPLETED
    let status: OrderStatus = order.status;
    while (!getNextStatuses(order.fulfillment, status).includes('COMPLETED')) {
      const next = getNextStatuses(order.fulfillment, status).find((s) => s !== 'CANCELLED');
      if (!next) throw new Error('No next step found');
      await advanceOrderStatus(admin.id, order.orderNumber, {
        status: next as Exclude<OrderStatus, 'RECEIVED' | 'CANCELLED'>,
      });
      status = next;
    }

    const results = await Promise.allSettled([
      advanceOrderStatus(admin.id, order.orderNumber, { status: 'COMPLETED' }),
      advanceOrderStatus(admin.id, order.orderNumber, { status: 'COMPLETED' }),
    ]);

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const placed = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(placed.pointsEarned).toBeGreaterThan(0);
    const after = await prisma.user.findUniqueOrThrow({ where: { id: customer.id } });
    expect(after.loyaltyPoints).toBe(placed.pointsEarned);
    expect(
      await prisma.loyaltyTransaction.count({ where: { orderId: order.id, type: 'EARN' } }),
    ).toBe(1);
  });

  it('the same request sent five times at once runs only once', async () => {
    const app = express();
    app.use(express.json());
    app.use(cookieParser());
    app.use((req, _res, next) => {
      req.auth = { userId: 'race-user', role: 'CUSTOMER' };
      next();
    });
    let runs = 0;
    app.post('/action', requireIdempotencyKey(), async (_req, res) => {
      runs += 1;
      await new Promise((resolve) => setTimeout(resolve, 50)); // a slow action
      res.status(201).json({ success: true, data: { runs } });
    });
    app.use(errorHandler);

    const responses = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(app).post('/action').set('Idempotency-Key', 'race-key-000001').send({ amount: 1 }),
      ),
    );

    expect(runs).toBe(1);
    const statuses = responses.map((r) => r.status);
    expect(statuses.every((s) => s === 201 || s === 409)).toBe(true);
    expect(statuses.filter((s) => s === 201).length).toBeGreaterThanOrEqual(1);
  });
});
