import {
  MAX_EXTRAS_PER_PLATE,
  calcDeliveryFee,
  calcLineTotal,
  calcPoints,
  countExtras,
} from '@buka/shared';
import type { CreateOrderInput, FulfillmentType, Order } from '@buka/shared';
import { Prisma } from '@prisma/client';
import { AppError } from '../lib/app-error';
import { isCardPaymentEnabled } from '../lib/paystack';
import { prisma } from '../lib/prisma';

/*
 * The rules for CUSTOMER orders. Controllers only translate HTTP; everything that decides what an
 * order costs, and who may see it, is decided HERE.
 *
 * The big idea: the browser tells us WHAT it wants (which meals, which extras, how many). It never
 * tells us a price. We look every price up in the database and calculate the totals ourselves,
 * using the shared rules, so nobody can change what they pay by editing the request.
 *
 * Two ways to pay lead here (B8d part 2):
 *   - demo payment: POST /orders with a DEMO- reference (only while Paystack is NOT set up)
 *   - Paystack:     payments.service.ts prices the cart with priceOrder(), and once Paystack confirms
 *                   the money arrived it saves the order with saveOrder()
 * Both end in the SAME saveOrder(), so an order looks the same however it was paid.
 */

/** An order above this subtotal (in naira) is refused. It also keeps the sums far from the database's integer limit. */
const MAX_ORDER_SUBTOTAL = 10_000_000;

/**
 * There is no real payment gateway. The demo payment step makes a reference that starts with DEMO-
 * and the server accepts only that shape, so nothing that looks like a real card or gateway
 * reference is ever stored.
 */
const DEMO_REFERENCE_PATTERN = /^DEMO-[A-Za-z0-9-]+$/;

/** Always load an order together with its lines, extras and status history, in a fixed order */
export const orderInclude = {
  items: {
    orderBy: [{ mealName: 'asc' }, { id: 'asc' }],
    include: { addOns: { orderBy: [{ name: 'asc' }, { id: 'asc' }] } },
  },
  events: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
} satisfies Prisma.OrderInclude;
export type OrderWithRelations = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

type MealWithAddOns = Prisma.MealGetPayload<{ include: { addOns: true } }>;

/** One order line after the server has checked it and priced it */
export interface PricedLine {
  mealId: string;
  mealName: string;
  unitPrice: number;
  quantity: number;
  note: string | null;
  addOns: { id: string; name: string; price: number; quantity: number }[];
}

/** The order details without any payment reference (what POST /payments/paystack/start receives) */
export type OrderDetails = Omit<CreateOrderInput, 'paymentReference'>;

/** Who to contact and where it goes, already cleaned (a pickup order keeps no address) */
export interface OrderContact {
  fulfillment: FulfillmentType;
  contactPhone: string;
  deliveryAddress: string | null;
  landmark: string | null;
  note: string | null;
}

/** Every line priced by the server, with the totals */
export interface PricedOrder {
  lines: PricedLine[];
  subtotal: number;
  deliveryFee: number;
}

export interface PlacedOrderResult {
  order: Order;
  /** false when the same payment reference was used before: we return the first order, no second one */
  created: boolean;
}

const badRequest = (path: string, message: string) =>
  new AppError(400, 'VALIDATION_ERROR', 'Invalid input', [{ path, message }]);

export const orderNotFound = () => new AppError(404, 'NOT_FOUND', 'Order not found');

function emptyToNull(value: string | undefined): string | null {
  return value === undefined || value === '' ? null : value;
}

/**
 * Turns a database row into the shape the screens expect.
 * We list the fields one by one (instead of passing the row along) so a column added to the
 * database later is never sent to the browser by accident. Note what is NOT here: the customer's
 * id, and who changed a status.
 */
export function toOrder(order: OrderWithRelations): Order {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    fulfillment: order.fulfillment,
    subtotal: order.subtotal,
    deliveryFee: order.deliveryFee,
    total: order.total,
    contactPhone: order.contactPhone,
    deliveryAddress: order.deliveryAddress,
    landmark: order.landmark,
    note: order.note,
    paymentStatus: order.paymentStatus,
    paymentReference: order.paymentReference,
    pointsEarned: order.pointsEarned,
    cancelReason: order.cancelReason,
    placedAt: order.placedAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
    items: order.items.map((item) => ({
      id: item.id,
      mealId: item.mealId,
      mealName: item.mealName,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      note: item.note,
      addOns: item.addOns.map((addOn) => ({
        id: addOn.id,
        name: addOn.name,
        price: addOn.price,
        quantity: addOn.quantity,
      })),
    })),
    events: order.events.map((event) => ({
      id: event.id,
      fromStatus: event.fromStatus,
      toStatus: event.toStatus,
      createdAt: event.createdAt.toISOString(),
    })),
  };
}

function findByPaymentReference(userId: string, paymentReference: string) {
  return prisma.order.findFirst({
    where: { userId, paymentReference },
    include: orderInclude,
  });
}

/** The customer's order that was paid with this reference, or null (used by the Paystack confirm step) */
export async function findOrderByPaymentReference(
  userId: string,
  paymentReference: string,
): Promise<Order | null> {
  const order = await findByPaymentReference(userId, paymentReference);
  return order ? toOrder(order) : null;
}

/**
 * Checks one requested line against the CURRENT menu and prices it.
 * - a meal that does not exist, or is hidden, is "not on the menu" (the same answer for both,
 *   so nobody can probe for pulled meals)
 * - a sold-out meal or extra is a 409: the request is fine, the kitchen just cannot do it right now
 * - every extra must really belong to THIS meal
 */
function priceLine(
  item: CreateOrderInput['items'][number],
  index: number,
  meal: MealWithAddOns | undefined,
): PricedLine {
  if (!meal || meal.archivedAt !== null) {
    throw badRequest(`items.${index}.mealId`, 'This meal is not on the menu.');
  }
  if (!meal.isAvailable) {
    throw new AppError(409, 'MEAL_UNAVAILABLE', `${meal.name} is sold out right now.`);
  }
  if (new Set(item.addOns.map((addOn) => addOn.addOnId)).size !== item.addOns.length) {
    throw badRequest(`items.${index}.addOns`, 'Choose each extra only once.');
  }
  if (countExtras(item.addOns) > MAX_EXTRAS_PER_PLATE) {
    throw badRequest(`items.${index}.addOns`, 'There are too many extras on one plate.');
  }

  const addOns: PricedLine['addOns'] = [];
  for (const chosen of item.addOns) {
    const addOn = meal.addOns.find((candidate) => candidate.id === chosen.addOnId);
    if (!addOn) {
      throw badRequest(`items.${index}.addOns`, 'One of the extras is not offered with this meal.');
    }
    if (!addOn.isAvailable) {
      throw new AppError(
        409,
        'MEAL_UNAVAILABLE',
        `An extra for ${meal.name} is unavailable right now.`,
      );
    }
    addOns.push({
      id: addOn.id,
      name: addOn.name,
      price: addOn.price, // the price of ONE, today
      quantity: chosen.quantity,
    });
  }

  return {
    mealId: meal.id,
    mealName: meal.name, // a COPY: renaming the meal later never changes this order
    unitPrice: meal.price, // a COPY of today's price
    quantity: item.quantity,
    note: emptyToNull(item.note),
    addOns,
  };
}

/**
 * Checks every requested line against TODAY's menu and prices the whole order with the SHARED rules.
 * The browser never sends a price. Used by the demo order AND by the Paystack start step.
 */
export async function priceOrder(
  input: OrderDetails,
): Promise<{ contact: OrderContact; priced: PricedOrder }> {
  // Load every requested meal (with its extras) in ONE query
  const mealIds = [...new Set(input.items.map((item) => item.mealId))];
  const meals = await prisma.meal.findMany({
    where: { id: { in: mealIds } },
    include: { addOns: true },
  });
  const mealById = new Map(meals.map((meal) => [meal.id, meal]));

  const lines: PricedLine[] = [];
  let subtotal = 0;
  for (const [index, item] of input.items.entries()) {
    const line = priceLine(item, index, mealById.get(item.mealId));
    subtotal += calcLineTotal(line.unitPrice, line.addOns, line.quantity);
    lines.push(line);
  }
  if (subtotal > MAX_ORDER_SUBTOTAL) {
    throw badRequest('items', 'This order is too large. Please split it into smaller orders.');
  }

  const isDelivery = input.fulfillment === 'DELIVERY';
  return {
    contact: {
      fulfillment: input.fulfillment,
      contactPhone: input.contactPhone,
      // Pickup orders keep no address, whatever the browser sent
      deliveryAddress: isDelivery ? emptyToNull(input.deliveryAddress) : null,
      landmark: isDelivery ? emptyToNull(input.landmark) : null,
      note: emptyToNull(input.note),
    },
    priced: { lines, subtotal, deliveryFee: calcDeliveryFee(input.fulfillment) },
  };
}

/**
 * Saves a PAID order. Called only after the payment is settled: at once for the demo payment, and
 * after Paystack has confirmed the money for a card payment.
 *
 * Double-click protection: one payment reference = one order. If the same reference arrives again
 * (a double click, a retry, the Paystack return page opened twice), the first order comes back and
 * no second one is made. The database enforces it too (a unique rule on customer + reference), so
 * even two requests at the very same instant create one order.
 */
export async function saveOrder(
  userId: string,
  contact: OrderContact,
  priced: PricedOrder,
  paymentReference: string,
): Promise<PlacedOrderResult> {
  try {
    // One create with nested rows: the order, its lines, its extras and its first status event are
    // saved together or not at all.
    const created = await prisma.order.create({
      data: {
        userId, // from the login cookie, NEVER from the request
        fulfillment: contact.fulfillment,
        subtotal: priced.subtotal,
        deliveryFee: priced.deliveryFee,
        total: priced.subtotal + priced.deliveryFee,
        contactPhone: contact.contactPhone,
        deliveryAddress: contact.deliveryAddress,
        landmark: contact.landmark,
        note: contact.note,
        paymentStatus: 'PAID', // saveOrder is only ever called once the payment is settled
        paymentReference,
        // The points this order WILL earn, fixed now (food only, delivery fee excluded).
        // They are added to the customer's balance at COMPLETED, never here.
        pointsEarned: calcPoints(priced.subtotal),
        items: {
          create: priced.lines.map((line) => ({
            mealId: line.mealId,
            mealName: line.mealName,
            unitPrice: line.unitPrice,
            quantity: line.quantity,
            note: line.note,
            addOns: {
              create: line.addOns.map((addOn) => ({
                addOnId: addOn.id,
                name: addOn.name,
                price: addOn.price,
                quantity: addOn.quantity,
              })),
            },
          })),
        },
        events: { create: { fromStatus: null, toStatus: 'RECEIVED', changedById: userId } },
      },
      include: orderInclude,
    });
    return { order: toOrder(created), created: true };
  } catch (error) {
    // Two identical requests at the same instant: the database let only one in. Return that one.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      const winner = await findByPaymentReference(userId, paymentReference);
      if (winner) return { order: toOrder(winner), created: false };
    }
    throw error;
  }
}

/**
 * The DEMO payment: places an order straight away with a DEMO- reference.
 * When Paystack is set up this door is CLOSED, otherwise anyone could skip paying by sending a
 * made-up DEMO- reference to this address.
 */
export async function placeOrder(
  userId: string,
  input: CreateOrderInput,
): Promise<PlacedOrderResult> {
  if (isCardPaymentEnabled()) {
    throw new AppError(
      409,
      'CARD_PAYMENT_REQUIRED',
      'Please pay by card. Refresh the checkout page and try again.',
    );
  }
  if (!DEMO_REFERENCE_PATTERN.test(input.paymentReference)) {
    throw badRequest('paymentReference', 'This payment reference is not valid.');
  }

  const earlier = await findByPaymentReference(userId, input.paymentReference);
  if (earlier) return { order: toOrder(earlier), created: false };

  const { paymentReference, ...details } = input;
  const { contact, priced } = await priceOrder(details);
  return saveOrder(userId, contact, priced, paymentReference);
}

/** The customer's own orders, newest first, one page at a time */
export async function listMyOrders(
  userId: string,
  page: number,
  pageSize: number,
): Promise<{ orders: Order[]; total: number }> {
  const where = { userId };
  const [total, rows] = await prisma.$transaction([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: [{ placedAt: 'desc' }, { orderNumber: 'desc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: orderInclude,
    }),
  ]);
  return { orders: rows.map(toOrder), total };
}

/**
 * One of the customer's own orders. Someone else's order, and an order that does not exist, give
 * the SAME answer (404), so nobody can learn which order numbers are real.
 */
export async function getMyOrder(userId: string, orderNumber: number): Promise<Order> {
  const order = await prisma.order.findFirst({
    where: { orderNumber, userId },
    include: orderInclude,
  });
  if (!order) throw orderNotFound();
  return toOrder(order);
}
