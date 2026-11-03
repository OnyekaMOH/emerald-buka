import { ORDER_STATUSES, calcDeliveryFee, calcLineTotal, calcPoints } from '@buka/shared';
import type { OrderStatus } from '@buka/shared';
import { MOCK_DELAY_MS, MOCK_FORCE_ERROR } from '../mocks/config';
import { MOCK_MEALS } from '../mocks/menu';
import { findMockOrder, saveMockOrder } from '../mocks/orders';
import { mockDelay } from './mock-delay';
import type { OrderInput, PlacedOrder, PlacedOrderItem } from './order-types';

/** Same limit as the real server's order-item rule (the cart itself stops at 20) */
const SERVER_MAX_QUANTITY = 50;
const ORDER_NUMBER_PATTERN = /^EB-\d{6}$/;

/** A new order starts at the FIRST status in the shared list (RECEIVED). */
const INITIAL_STATUS: OrderStatus = ORDER_STATUSES[0];

/** The order cannot be accepted (sold out, removed meal, empty cart...). The message is safe to show. */
export class OrderRejectedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OrderRejectedError';
  }
}

/** Thrown when no order has that number. The page shows a friendly "not found" screen. */
export class OrderNotFoundError extends Error {
  constructor() {
    super('Order not found');
    this.name = 'OrderNotFoundError';
  }
}

/** Mock only: the real server will use the database id. */
function createOrderNumber(): string {
  let candidate: string;
  do {
    candidate = `EB-${Math.floor(100_000 + Math.random() * 900_000)}`;
  } while (findMockOrder(candidate));
  return candidate;
}

/**
 * Places an order.
 * The mock behaves like the real server will: it IGNORES any prices from the browser and
 * recalculates everything from its own menu data using the shared rules.
 */
export async function placeOrder(input: OrderInput): Promise<PlacedOrder> {
  await mockDelay(MOCK_DELAY_MS * 2);
  if (MOCK_FORCE_ERROR) throw new Error('Mock failure');

  if (input.items.length === 0) throw new OrderRejectedError('Your cart is empty.');
  if (input.fulfillment === 'DELIVERY' && !input.address) {
    throw new OrderRejectedError('A delivery address is required for rider delivery.');
  }

  const items: PlacedOrderItem[] = [];
  for (const item of input.items) {
    const meal = MOCK_MEALS.find((candidate) => candidate.id === item.mealId);
    if (!meal) {
      throw new OrderRejectedError(
        'One of the meals in your cart is no longer on the menu. Please remove it.',
      );
    }
    if (!meal.isAvailable) {
      throw new OrderRejectedError(
        `${meal.name} is sold out right now. Please remove it from your cart.`,
      );
    }
    if (
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > SERVER_MAX_QUANTITY
    ) {
      throw new OrderRejectedError(`The quantity for ${meal.name} is not allowed.`);
    }

    // Every add-on must really belong to THIS meal and be available
    const wantedIds = new Set(item.addOnIds);
    const chosen = meal.addOns.filter((addOn) => wantedIds.has(addOn.id));
    if (chosen.length !== wantedIds.size) {
      throw new OrderRejectedError(
        `An extra for ${meal.name} is no longer offered. Please re-add the meal.`,
      );
    }
    if (chosen.some((addOn) => !addOn.isAvailable)) {
      throw new OrderRejectedError(`An extra for ${meal.name} is unavailable right now.`);
    }

    items.push({
      name: meal.name,
      quantity: item.quantity,
      addOnNames: chosen.map((addOn) => addOn.name),
      note: item.note.slice(0, 200),
      lineTotal: calcLineTotal(
        meal.price,
        chosen.map((addOn) => addOn.price),
        item.quantity,
      ),
    });
  }

  const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const deliveryFee = calcDeliveryFee(input.fulfillment);

  const order: PlacedOrder = {
    orderNumber: createOrderNumber(),
    status: INITIAL_STATUS,
    fulfillment: input.fulfillment,
    fullName: input.fullName,
    address: input.fulfillment === 'DELIVERY' ? input.address : null,
    items,
    subtotal,
    deliveryFee,
    total: subtotal + deliveryFee,
    pointsToEarn: calcPoints(subtotal), // points use the FOOD subtotal only, never the delivery fee
    placedAt: new Date().toISOString(),
  };

  saveMockOrder(order);
  return order;

  // REAL API LATER (integration step): replace the body above with
  //   const response = await http.post('/orders', input);
  //   return response.data.data;
  // and send the "Idempotency-Key" header so a double click can never create two orders.
}

/** One order by its number, for example "EB-123456" */
export async function getOrder(orderNumber: string): Promise<PlacedOrder> {
  await mockDelay(MOCK_DELAY_MS / 2);
  if (MOCK_FORCE_ERROR) throw new Error('Mock failure');

  // The number comes from the address bar, so it is untrusted: accept only the expected shape.
  if (!ORDER_NUMBER_PATTERN.test(orderNumber)) throw new OrderNotFoundError();

  const order = findMockOrder(orderNumber);
  if (!order) throw new OrderNotFoundError();
  return order;

  // REAL API LATER: the server must also check that this order BELONGS to the logged-in customer
  // (otherwise anyone could read other people's orders by guessing numbers: an "IDOR" bug).
}
