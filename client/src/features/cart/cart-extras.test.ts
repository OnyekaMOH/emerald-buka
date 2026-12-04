import { describe, expect, it } from 'vitest';
import { parseCartLines } from './cart-storage';
import { getLineKey, getLineTotal } from './cart-types';
import type { CartLine } from './cart-types';

const line = (overrides: Partial<CartLine> = {}): CartLine => ({
  mealId: 'meal-rice',
  slug: 'fried-rice',
  name: 'Fried Rice',
  imageUrl: '',
  unitPrice: 2500,
  addOns: [],
  quantity: 1,
  note: '',
  ...overrides,
});

describe('getLineTotal with extra quantities', () => {
  it('multiplies each extra by its quantity', () => {
    const total = getLineTotal(
      line({
        addOns: [
          { id: 'coleslaw', name: 'Coleslaw', price: 400, quantity: 2 },
          { id: 'chicken', name: 'Extra chicken', price: 1500, quantity: 1 },
        ],
      }),
    );
    expect(total).toBe(2500 + 800 + 1500);
  });

  it('charges for the extras on every plate', () => {
    const total = getLineTotal(
      line({
        quantity: 2,
        addOns: [{ id: 'coleslaw', name: 'Coleslaw', price: 400, quantity: 2 }],
      }),
    );
    expect(total).toBe((2500 + 800) * 2);
  });
});

describe('getLineKey', () => {
  it('treats the same extras in a different order as one line', () => {
    const a = line({
      addOns: [
        { id: 'coleslaw', name: 'Coleslaw', price: 400, quantity: 1 },
        { id: 'chicken', name: 'Extra chicken', price: 1500, quantity: 2 },
      ],
    });
    const b = line({
      addOns: [
        { id: 'chicken', name: 'Extra chicken', price: 1500, quantity: 2 },
        { id: 'coleslaw', name: 'Coleslaw', price: 400, quantity: 1 },
      ],
    });
    expect(getLineKey(a)).toBe(getLineKey(b));
  });

  it('keeps 1 coleslaw and 2 coleslaw as different lines', () => {
    const one = line({ addOns: [{ id: 'coleslaw', name: 'Coleslaw', price: 400, quantity: 1 }] });
    const two = line({ addOns: [{ id: 'coleslaw', name: 'Coleslaw', price: 400, quantity: 2 }] });
    expect(getLineKey(one)).not.toBe(getLineKey(two));
  });
});

describe('parseCartLines', () => {
  const stored = (lines: unknown[]) => ({ version: 3, lines });
  const storedLine = (addOns: unknown[]) => ({
    mealId: 'meal-rice',
    slug: 'fried-rice',
    name: 'Fried Rice',
    imageUrl: '',
    unitPrice: 2500,
    addOns,
    quantity: 1,
    note: '',
  });

  it('keeps a valid extra with its quantity', () => {
    const [parsed] = parseCartLines(
      stored([storedLine([{ id: 'coleslaw', name: 'Coleslaw', price: 400, quantity: 3 }])]),
    );
    expect(parsed?.addOns[0]?.quantity).toBe(3);
  });

  it('drops a line whose extra has a quantity above the limit', () => {
    const parsed = parseCartLines(
      stored([storedLine([{ id: 'coleslaw', name: 'Coleslaw', price: 400, quantity: 6 }])]),
    );
    expect(parsed).toEqual([]);
  });

  it('drops a line whose extra has no quantity or a zero quantity', () => {
    const none = parseCartLines(
      stored([storedLine([{ id: 'coleslaw', name: 'Coleslaw', price: 400 }])]),
    );
    const zero = parseCartLines(
      stored([storedLine([{ id: 'coleslaw', name: 'Coleslaw', price: 400, quantity: 0 }])]),
    );
    expect(none).toEqual([]);
    expect(zero).toEqual([]);
  });

  it('discards a cart saved before extras had quantities', () => {
    const old = { version: 2, lines: [storedLine([])] };
    expect(parseCartLines(old)).toEqual([]);
  });
});
