import {
  ORDER_STATUSES,
  calcDeliveryFee,
  calcLineTotal,
  calcPoints,
  getNextStatuses,
  orderSchema,
} from '@buka/shared';
import type { OrderStatus } from '@buka/shared';
import { z } from 'zod';
import { mockCurrentUser } from '../mocks/auth';
import { MOCK_DELAY_MS, MOCK_FORCE_ERROR } from '../mocks/config';
import { getVisibleMockMeals } from '../mocks/menu-store';
import { findMockOrder, loadMockOrders, saveMockOrder, updateMockOrder } from '../mocks/orders';
import type { StoredOrder } from '../mocks/orders';
import { USE_REAL_API } from './api-mode';
import type { AuthUser } from './auth-types';
import { readData } from './envelope';
import { getApiErrorDetail, getErrorMessage, getHttpStatus } from './errors';
import { http } from './http';
import { mockDelay } from './mock-delay';
import { CANCEL_REASON_MAX, CANCEL_REASON_MIN } from './order-types';
import type { CancelOrderInput, OrderInput, PlacedOrder, PlacedOrderItem } from './order-types';
import { ORDER_NUMBER_PATTERN, adminOrderSchema, toPlacedOrder as fromServer } from './order-wire';

/** Same limit as the real server's order-item rule (the cart itself stops at 20) */
const SERVER_MAX_QUANTITY = 50;

/** The server sends at most 50 orders per page. The lists show the newest 50. */
const LIST_PAGE_SIZE = 50;

/** A new order starts at the FIRST status in the shared list (RECEIVED). */
const INITIAL_STATUS: OrderStatus = ORDER_STATUSES[0];

/** The request cannot be accepted (sold out, not allowed, wrong step...). The message is safe to show. */
export class OrderRejectedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OrderRejectedError';
  }
}

/** Thrown when no order has that number, or the order is not yours. The page shows "not found". */
export class OrderNotFoundError extends Error {
  constructor() {
    super('Order not found');
    this.name = 'OrderNotFoundError';
  }
}

// ---------- Real server helpers ----------
// In real mode the SERVER knows who is asking (the login cookie), checks ownership and the ADMIN
// role, and calculates every price. The functions below only send the request and translate the answer.

/** Turns the server's refusals into the two errors the screens already understand */
function toOrderError(error: unknown): unknown {
  switch (getHttpStatus(error)) {
    case 400: // a detail the server did not accept: show its explanation when it gave one
      return new OrderRejectedError(
        getApiErrorDetail(error) ?? 'Please check the details and try again.',
      );
    case 401:
      return new OrderRejectedError('Please log in to continue.');
    case 403:
      return new OrderRejectedError('You do not have permission to do that.');
    case 404: // "not yours" and "does not exist" are the same answer on purpose
      return new OrderNotFoundError();
    case 409: // sold out, or a status change that is no longer allowed: the server's message says which
      return new OrderRejectedError(getErrorMessage(error));
    default:
      return error;
  }
}

/** Refuses anything that does not look like an order number BEFORE it is put into a request address */
function safeOrderNumber(orderNumber: string): string {
  if (!ORDER_NUMBER_PATTERN.test(orderNumber)) throw new OrderNotFoundError();
  return orderNumber;
}

/**
 * The order details exactly as the server's strict rule allows them, with no price and no reference.
 * Shared by POST /orders (demo payment) and POST /payments/paystack/start (see api/payments.ts).
 */
export function toOrderDetailsBody(input: Omit<OrderInput, 'paymentReference'>) {
  const isDelivery = input.fulfillment === 'DELIVERY';
  return {
    fulfillment: input.fulfillment,
    items: input.items.map((item) => ({
      mealId: item.mealId,
      quantity: item.quantity,
      addOnIds: item.addOnIds,
      ...(item.note ? { note: item.note } : {}),
    })),
    contactPhone: input.phone,
    ...(isDelivery && input.address ? { deliveryAddress: input.address } : {}),
    ...(isDelivery && input.deliveryNote ? { note: input.deliveryNote } : {}),
  };
}

/** The body for POST /orders: the details plus the DEMO- payment reference */
function toOrderBody(input: OrderInput) {
  return { ...toOrderDetailsBody(input), paymentReference: input.paymentReference };
}

// ---------- Mock: who is asking, and what may they do ----------
// On the real server this comes from the login cookie. The mock reads its stand-in session.

async function requireUser(): Promise<AuthUser> {
  const user = await mockCurrentUser();
  if (!user) throw new OrderRejectedError('Please log in to continue.');
  return user;
}

function requireAdmin(user: AuthUser): void {
  if (user.role !== 'ADMIN') throw new OrderRejectedError('You do not have permission to do that.');
}

/** Finds an order the person is allowed to see: their own, or any order for an admin */
function findVisibleOrder(orderNumber: string, user: AuthUser): StoredOrder {
  // The number can come from the address bar, so it is untrusted: accept only the expected shape.
  if (!ORDER_NUMBER_PATTERN.test(orderNumber)) throw new OrderNotFoundError();

  const order = findMockOrder(orderNumber);
  // "Not yours" must look exactly like "does not exist", so nobody can learn which numbers are real
  // (otherwise anyone could read other people's orders by guessing numbers: an "IDOR" bug).
  if (!order || (user.role !== 'ADMIN' && order.ownerId !== user.id))
    throw new OrderNotFoundError();
  return order;
}

/** What the browser may see: everything except the owner id */
function toPlacedOrder(order: StoredOrder): PlacedOrder {
  return {
    orderNumber: order.orderNumber,
    status: order.status,
    fulfillment: order.fulfillment,
    fullName: order.fullName,
    address: order.address,
    items: order.items,
    subtotal: order.subtotal,
    deliveryFee: order.deliveryFee,
    total: order.total,
    pointsToEarn: order.pointsToEarn,
    placedAt: order.placedAt,
    statusHistory: order.statusHistory,
    cancelReason: order.cancelReason ?? null,
  };
}

function newestFirst(orders: StoredOrder[]): StoredOrder[] {
  return [...orders].sort((a, b) => Date.parse(b.placedAt) - Date.parse(a.placedAt));
}

/** Mock only: the real server will use the database id. */
function createOrderNumber(): string {
  let candidate: string;
  do {
    candidate = `EB-${Math.floor(100_000 + Math.random() * 900_000)}`;
  } while (findMockOrder(candidate));
  return candidate;
}

/** Saves the new status and adds it to the order's history */
function applyStatus(order: StoredOrder, status: OrderStatus, cancelReason?: string): PlacedOrder {
  const updated: StoredOrder = {
    ...order,
    status,
    ...(cancelReason !== undefined ? { cancelReason } : {}),
    statusHistory: [...order.statusHistory, { status, at: new Date().toISOString() }],
  };
  updateMockOrder(updated);
  return toPlacedOrder(updated);
}

// ---------- Customer ----------

/**
 * Places an order for the signed-in customer.
 * The mock behaves like the real server will: it IGNORES any prices from the browser and
 * recalculates everything from its own menu data using the shared rules.
 */
export async function placeOrder(input: OrderInput): Promise<PlacedOrder> {
  if (USE_REAL_API) {
    try {
      // 201 = a new order. 200 = this payment reference was used before: the server returns the
      // FIRST order, so a double click or a retry can never create a second one.
      const response = await http.post<unknown>('/orders', toOrderBody(input));
      return fromServer(readData(orderSchema, response.data));
    } catch (error) {
      throw toOrderError(error);
    }
  }

  await mockDelay(MOCK_DELAY_MS * 2);
  if (MOCK_FORCE_ERROR) throw new Error('Mock failure');
  const user = await requireUser();

  if (input.items.length === 0) throw new OrderRejectedError('Your cart is empty.');
  if (input.fulfillment === 'DELIVERY' && !input.address) {
    throw new OrderRejectedError('A delivery address is required for rider delivery.');
  }

  const items: PlacedOrderItem[] = [];
  for (const item of input.items) {
    const meal = getVisibleMockMeals().find((candidate) => candidate.id === item.mealId);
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
      mealId: meal.id,
      addOnIds: chosen.map((addOn) => addOn.id),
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
  const placedAt = new Date().toISOString();

  const order: StoredOrder = {
    ownerId: user.id, // set by the server from the login, NEVER taken from the browser
    orderNumber: createOrderNumber(),
    status: INITIAL_STATUS,
    fulfillment: input.fulfillment,
    fullName: user.fullName, // the signed-in account, like the real server
    address: input.fulfillment === 'DELIVERY' ? input.address : null,
    items,
    subtotal,
    deliveryFee,
    total: subtotal + deliveryFee,
    pointsToEarn: calcPoints(subtotal), // points use the FOOD subtotal only, never the delivery fee
    placedAt,
    statusHistory: [{ status: INITIAL_STATUS, at: placedAt }],
  };

  saveMockOrder(order);
  return toPlacedOrder(order);
}

/** One order by its number, for example "EB-123456". Customers see only their own. */
export async function getOrder(
  orderNumber: string,
  options: { asAdmin?: boolean } = {},
): Promise<PlacedOrder> {
  if (USE_REAL_API) {
    const number = safeOrderNumber(orderNumber);
    try {
      // The restaurant team reads ANY order through the admin address (the server checks the role).
      // Customers read only their own: someone else's order answers 404, like one that does not exist.
      if (options.asAdmin) {
        const response = await http.get<unknown>(`/admin/orders/${number}`);
        return fromServer(readData(adminOrderSchema, response.data));
      }
      const response = await http.get<unknown>(`/orders/${number}`);
      return fromServer(readData(orderSchema, response.data));
    } catch (error) {
      throw toOrderError(error);
    }
  }

  await mockDelay(MOCK_DELAY_MS / 2);
  if (MOCK_FORCE_ERROR) throw new Error('Mock failure');
  const user = await requireUser();
  return toPlacedOrder(findVisibleOrder(orderNumber, user));
}

/** The signed-in customer's own orders, newest first */
export async function getMyOrders(): Promise<PlacedOrder[]> {
  if (USE_REAL_API) {
    try {
      const response = await http.get<unknown>('/orders', {
        params: { page: 1, pageSize: LIST_PAGE_SIZE },
      });
      return readData(z.array(orderSchema), response.data).map(fromServer);
    } catch (error) {
      throw toOrderError(error);
    }
  }

  await mockDelay(MOCK_DELAY_MS / 2);
  if (MOCK_FORCE_ERROR) throw new Error('Mock failure');
  const user = await requireUser();
  return newestFirst(loadMockOrders().filter((order) => order.ownerId === user.id)).map(
    toPlacedOrder,
  );
}

// ---------- Admin (restaurant team) ----------

/** Every customer's orders, newest first. Admins only. */
export async function getAllOrders(): Promise<PlacedOrder[]> {
  if (USE_REAL_API) {
    try {
      const response = await http.get<unknown>('/admin/orders', {
        params: { page: 1, pageSize: LIST_PAGE_SIZE },
      });
      return readData(z.array(adminOrderSchema), response.data).map(fromServer);
    } catch (error) {
      throw toOrderError(error);
    }
  }

  await mockDelay(MOCK_DELAY_MS / 2);
  if (MOCK_FORCE_ERROR) throw new Error('Mock failure');
  const user = await requireUser();
  requireAdmin(user);
  return newestFirst(loadMockOrders()).map(toPlacedOrder);
}

/**
 * Moves an order forward (for example Received to Preparing). Admins only.
 * Which moves are allowed comes ONLY from the shared rule getNextStatuses, so the browser
 * and the server can never disagree. Cancelling has its own action below.
 */
export async function advanceOrderStatus(input: {
  orderNumber: string;
  status: OrderStatus;
}): Promise<PlacedOrder> {
  if (USE_REAL_API) {
    const number = safeOrderNumber(input.orderNumber);
    try {
      // The server applies the same shared rule (getNextStatuses) again, inside one transaction,
      // and credits the loyalty points exactly once when the order becomes COMPLETED.
      const response = await http.patch<unknown>(`/admin/orders/${number}/status`, {
        status: input.status,
      });
      return fromServer(readData(adminOrderSchema, response.data));
    } catch (error) {
      throw toOrderError(error);
    }
  }

  await mockDelay(MOCK_DELAY_MS);
  if (MOCK_FORCE_ERROR) throw new Error('Mock failure');
  const user = await requireUser();
  requireAdmin(user);

  const order = findVisibleOrder(input.orderNumber, user);
  if (
    !(ORDER_STATUSES as readonly string[]).includes(input.status) ||
    input.status === 'CANCELLED'
  ) {
    throw new OrderRejectedError('That status change is not allowed.');
  }
  if (!getNextStatuses(order.fulfillment, order.status).includes(input.status)) {
    throw new OrderRejectedError('That status change is not allowed for this order right now.');
  }
  return applyStatus(order, input.status);
}

/**
 * Cancels an order, with the reason the customer will see. Admins only, and only while the order
 * is still RECEIVED (the shared rule decides).
 */
export async function cancelOrder(input: CancelOrderInput): Promise<PlacedOrder> {
  const reason = input.reason.trim();
  // Checked here first so the message is friendly; the server checks the same limits again
  if (reason.length < CANCEL_REASON_MIN || reason.length > CANCEL_REASON_MAX) {
    throw new OrderRejectedError('Give a short reason for cancelling (3 to 200 characters).');
  }

  if (USE_REAL_API) {
    const number = safeOrderNumber(input.orderNumber);
    try {
      const response = await http.post<unknown>(`/admin/orders/${number}/cancel`, { reason });
      return fromServer(readData(adminOrderSchema, response.data));
    } catch (error) {
      throw toOrderError(error);
    }
  }

  await mockDelay(MOCK_DELAY_MS);
  if (MOCK_FORCE_ERROR) throw new Error('Mock failure');
  const user = await requireUser();
  requireAdmin(user);

  const order = findVisibleOrder(input.orderNumber, user);
  if (!getNextStatuses(order.fulfillment, order.status).includes('CANCELLED')) {
    throw new OrderRejectedError('An order can only be cancelled while it is still Received.');
  }
  return applyStatus(order, 'CANCELLED', reason);
}
