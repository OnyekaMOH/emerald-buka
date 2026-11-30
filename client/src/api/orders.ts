import { orderSchema } from '@buka/shared';
import type { OrderStatus } from '@buka/shared';
import { z } from 'zod';
import { readData } from './envelope';
import { getApiErrorDetail, getErrorMessage, getHttpStatus } from './errors';
import { newIdempotencyKey } from '../lib/idempotency';
import { retryRequest } from './retry-policy';
import { http } from './http';
import { CANCEL_REASON_MAX, CANCEL_REASON_MIN } from './order-types';
import type { CancelOrderInput, OrderInput, PlacedOrder } from './order-types';
import { ORDER_NUMBER_PATTERN, adminOrderSchema, toPlacedOrder } from './order-wire';

/*
 * The ONLY place the app talks about orders (decision D45).
 * The SERVER knows who is asking (the login cookie), checks ownership and the ADMIN role, and
 * calculates every price. The functions below only send the request and translate the answer.
 */

/** The server sends at most 50 orders per page. The lists show the newest 50. */
const LIST_PAGE_SIZE = 50;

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

// ---------- Helpers ----------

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

// ---------- Customer ----------

/**
 * Places an order with the DEMO payment (used only when the server has no Paystack key).
 * No price travels in the request: the server prices everything from its own menu.
 */
export async function placeOrder(input: OrderInput): Promise<PlacedOrder> {
  try {
    // 201 = a new order. 200 = this payment reference was used before: the server returns the
    // FIRST order, so a double click or a retry can never create a second one.
    const response = await http.post<unknown>('/orders', toOrderBody(input));
    return toPlacedOrder(readData(orderSchema, response.data));
  } catch (error) {
    throw toOrderError(error);
  }
}

/** One order by its number, for example "EB-000123". Customers see only their own. */
export async function getOrder(
  orderNumber: string,
  options: { asAdmin?: boolean } = {},
): Promise<PlacedOrder> {
  const number = safeOrderNumber(orderNumber);
  try {
    // The restaurant team reads ANY order through the admin address (the server checks the role).
    // Customers read only their own: someone else's order answers 404, like one that does not exist.
    if (options.asAdmin) {
      const response = await http.get<unknown>(`/admin/orders/${number}`);
      return toPlacedOrder(readData(adminOrderSchema, response.data));
    }
    const response = await http.get<unknown>(`/orders/${number}`);
    return toPlacedOrder(readData(orderSchema, response.data));
  } catch (error) {
    throw toOrderError(error);
  }
}

/** The signed-in customer's own orders, newest first */
export async function getMyOrders(): Promise<PlacedOrder[]> {
  try {
    const response = await http.get<unknown>('/orders', {
      params: { page: 1, pageSize: LIST_PAGE_SIZE },
    });
    return readData(z.array(orderSchema), response.data).map(toPlacedOrder);
  } catch (error) {
    throw toOrderError(error);
  }
}

// ---------- Admin (restaurant team) ----------

/** Every customer's orders, newest first. Admins only (the server checks). */
export async function getAllOrders(): Promise<PlacedOrder[]> {
  try {
    const response = await http.get<unknown>('/admin/orders', {
      params: { page: 1, pageSize: LIST_PAGE_SIZE },
    });
    return readData(z.array(adminOrderSchema), response.data).map(toPlacedOrder);
  } catch (error) {
    throw toOrderError(error);
  }
}

/**
 * Moves an order forward (for example Received to Preparing). Admins only.
 * The server applies the shared rule (getNextStatuses) inside one transaction, and credits the
 * loyalty points exactly once when the order becomes COMPLETED. Cancelling has its own action below.
 */
export async function advanceOrderStatus(input: {
  orderNumber: string;
  status: OrderStatus;
}): Promise<PlacedOrder> {
  const number = safeOrderNumber(input.orderNumber);
  try {
    // One key for the whole action, so a retry is the same action, not a second one
    const key = newIdempotencyKey();
    const response = await retryRequest(() =>
      http.patch<unknown>(
        `/admin/orders/${number}/status`,
        { status: input.status },
        { headers: { 'Idempotency-Key': key } },
      ),
    );
    return toPlacedOrder(readData(adminOrderSchema, response.data));
  } catch (error) {
    throw toOrderError(error);
  }
}

/**
 * Cancels an order, with the reason the customer will see. Admins only, and only while the order
 * is still RECEIVED (the server decides).
 */
export async function cancelOrder(input: CancelOrderInput): Promise<PlacedOrder> {
  const reason = input.reason.trim();
  // Checked here first so the message is friendly; the server checks the same limits again
  if (reason.length < CANCEL_REASON_MIN || reason.length > CANCEL_REASON_MAX) {
    throw new OrderRejectedError('Give a short reason for cancelling (3 to 200 characters).');
  }

  const number = safeOrderNumber(input.orderNumber);
  try {
    const key = newIdempotencyKey();
    const response = await retryRequest(() =>
      http.post<unknown>(
        `/admin/orders/${number}/cancel`,
        { reason },
        { headers: { 'Idempotency-Key': key } },
      ),
    );
    return toPlacedOrder(readData(adminOrderSchema, response.data));
  } catch (error) {
    throw toOrderError(error);
  }
}
