import { z } from 'zod';
import { FULFILLMENT_TYPES, ORDER_STATUSES } from '../constants';
import { MAX_EXTRA_QUANTITY } from '../order-rules';
import { idSchema, paginationQuerySchema } from './common';
import { phoneSchema } from './auth';

// Look at what is MISSING: no prices, no totals, no delivery fee, no points.
// The client never tells the server how much to charge.

/** WHAT the customer wants and where it goes. Shared by the demo order and the Paystack payment. */
const orderDetailsShape = {
  fulfillment: z.enum(FULFILLMENT_TYPES),
  items: z
    .array(
      z
        .object({
          mealId: idSchema,
          quantity: z.number().int().min(1).max(50),
          // Each extra with how many of it on ONE plate. Zero is not sent: leave the extra out.
          addOns: z
            .array(
              z
                .object({
                  addOnId: idSchema,
                  quantity: z.number().int().min(1).max(MAX_EXTRA_QUANTITY),
                })
                .strict(),
            )
            .max(10),
          note: z.string().trim().max(200).optional(),
        })
        .strict(),
    )
    .min(1)
    .max(30),
  contactPhone: phoneSchema,
  deliveryAddress: z.string().trim().min(5).max(300).optional(),
  landmark: z.string().trim().max(120).optional(),
  note: z.string().trim().max(300).optional(),
};

const deliveryNeedsAddress = {
  check: (o: { fulfillment: string; deliveryAddress?: string | undefined }) =>
    o.fulfillment === 'PICKUP' || !!o.deliveryAddress,
  message: 'Delivery address is required for delivery',
  path: ['deliveryAddress'],
};

/** POST /orders (demo payment): the order details plus the DEMO- reference */
export const createOrderSchema = z
  .object({ ...orderDetailsShape, paymentReference: z.string().trim().min(4).max(60) })
  .strict()
  .refine(deliveryNeedsAddress.check, {
    message: deliveryNeedsAddress.message,
    path: deliveryNeedsAddress.path,
  });

/**
 * POST /payments/paystack/start: the order details only. There is no reference field on purpose:
 * the SERVER makes the Paystack reference, so a browser can never reuse or guess one.
 */
export const startPaymentSchema = z
  .object(orderDetailsShape)
  .strict()
  .refine(deliveryNeedsAddress.check, {
    message: deliveryNeedsAddress.message,
    path: deliveryNeedsAddress.path,
  });

/** POST /payments/paystack/confirm: only the reference Paystack sent back to the browser */
export const confirmPaymentSchema = z
  .object({ reference: z.string().trim().min(4).max(60) })
  .strict();

// Admin "move forward" endpoint. CANCELLED is not allowed here; it has its own endpoint.
export const updateOrderStatusSchema = z
  .object({
    status: z.enum(['PREPARING', 'READY_FOR_PICKUP', 'OUT_FOR_DELIVERY', 'COMPLETED']),
  })
  .strict();

export const cancelOrderSchema = z.object({ reason: z.string().trim().min(3).max(200) }).strict();

export const adminOrderQuerySchema = paginationQuerySchema.extend({
  status: z.enum(ORDER_STATUSES).optional(),
  fulfillment: z.enum(FULFILLMENT_TYPES).optional(),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type StartPaymentInput = z.infer<typeof startPaymentSchema>;
export type ConfirmPaymentInput = z.infer<typeof confirmPaymentSchema>;
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;
export type CancelOrderInput = z.infer<typeof cancelOrderSchema>;
export type AdminOrderQuery = z.infer<typeof adminOrderQuerySchema>;
