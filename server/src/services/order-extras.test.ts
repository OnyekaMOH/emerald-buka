import { beforeEach, describe, expect, it, vi } from 'vitest';
import { calcLineTotal, countExtras, MAX_EXTRAS_PER_PLATE } from '@buka/shared';
import { AppError } from '../lib/app-error';
import { prisma } from '../lib/prisma';
import { priceOrder } from './orders.service';

vi.mock('../lib/prisma', () => ({ prisma: { meal: { findMany: vi.fn() } } }));
const findMeals = vi.mocked(prisma.meal.findMany);

// One meal, 2,500 naira, with three extras (prices in naira)
const meal = {
  id: 'meal-rice',
  name: 'Fried Rice',
  price: 2500,
  isAvailable: true,
  archivedAt: null,
  addOns: [
    { id: 'coleslaw', name: 'Coleslaw', price: 400, isAvailable: true },
    { id: 'chicken', name: 'Extra chicken', price: 1500, isAvailable: true },
    { id: 'plantain', name: 'Fried plantain', price: 500, isAvailable: false },
  ],
};

const details = (addOns: { addOnId: string; quantity: number }[], quantity = 1) => ({
  fulfillment: 'PICKUP' as const,
  contactPhone: '08012345678',
  items: [{ mealId: 'meal-rice', quantity, addOns }],
});

beforeEach(() => {
  findMeals.mockReset();
  findMeals.mockResolvedValue([meal] as never);
});

describe('calcLineTotal with extra quantities', () => {
  it('multiplies each extra by how many of it there are', () => {
    // (2,500 + 2 x 400 + 1 x 1,500) x 1 plate
    expect(
      calcLineTotal(
        2500,
        [
          { price: 400, quantity: 2 },
          { price: 1500, quantity: 1 },
        ],
        1,
      ),
    ).toBe(4800);
  });

  it('counts the extras on a plate by quantity', () => {
    expect(countExtras([{ quantity: 2 }, { quantity: 3 }])).toBe(5);
  });

  it('keeps the old result when every extra is 1', () => {
    expect(calcLineTotal(2500, [{ price: 400, quantity: 1 }], 2)).toBe((2500 + 400) * 2);
  });
});

describe('priceOrder with extra quantities', () => {
  it('prices 2 coleslaw and 1 extra chicken on 2 plates', async () => {
    const { priced } = await priceOrder(
      details(
        [
          { addOnId: 'coleslaw', quantity: 2 },
          { addOnId: 'chicken', quantity: 1 },
        ],
        2,
      ),
    );
    // 2 plates x (2,500 + 2 x 400 + 1,500) = 2 x 4,800
    expect(priced.subtotal).toBe(9600);
    expect(priced.lines[0]?.addOns).toEqual([
      { id: 'coleslaw', name: 'Coleslaw', price: 400, quantity: 2 },
      { id: 'chicken', name: 'Extra chicken', price: 1500, quantity: 1 },
    ]);
  });

  it('refuses more than the most extras on one plate', async () => {
    const error = await priceOrder(
      details([
        { addOnId: 'coleslaw', quantity: 5 },
        { addOnId: 'chicken', quantity: 5 },
        { addOnId: 'chicken', quantity: 1 },
      ]),
    ).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).status).toBe(400);
    expect(MAX_EXTRAS_PER_PLATE).toBe(10);
  });

  it('refuses an extra listed twice in one request', async () => {
    const error = await priceOrder(
      details([
        { addOnId: 'coleslaw', quantity: 1 },
        { addOnId: 'coleslaw', quantity: 2 },
      ]),
    ).catch((e: unknown) => e);
    expect((error as AppError).status).toBe(400);
  });

  it('refuses an extra that is sold out', async () => {
    const error = await priceOrder(details([{ addOnId: 'plantain', quantity: 1 }])).catch(
      (e: unknown) => e,
    );
    expect((error as AppError).status).toBe(409);
  });

  it('refuses an extra that belongs to another meal', async () => {
    const error = await priceOrder(details([{ addOnId: 'not-here', quantity: 1 }])).catch(
      (e: unknown) => e,
    );
    expect((error as AppError).status).toBe(400);
  });
});
