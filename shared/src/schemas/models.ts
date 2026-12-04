import { z } from 'zod';
import { FULFILLMENT_TYPES, ORDER_STATUSES, ROLES } from '../constants';

const iso = z.string(); // dates travel as ISO strings in JSON

export const userSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  phone: z.string(),
  role: z.enum(ROLES),
  loyaltyPoints: z.number().int(),
}); // note: no passwordHash. It must never leave the server.

export const categorySchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  sortOrder: z.number().int(),
});

export const addOnSchema = z.object({
  id: z.string(),
  name: z.string(),
  price: z.number().int(),
  isAvailable: z.boolean(),
});

export const mealSchema = z.object({
  id: z.string(),
  categoryId: z.string(),
  name: z.string(),
  slug: z.string(),
  description: z.string(),
  price: z.number().int(),
  imageUrl: z.string(),
  isSpicy: z.boolean(),
  isVegetarian: z.boolean(),
  isAvailable: z.boolean(),
  addOns: z.array(addOnSchema),
});

// What ONLY the restaurant team receives: a meal plus whether it is hidden from the customer menu.
// (In the database, "hidden" means the meal's archivedAt date is set.)
export const adminMealSchema = mealSchema.extend({ isHidden: z.boolean() });

export const orderItemSchema = z.object({
  id: z.string(),
  mealId: z.string(),
  mealName: z.string(),
  unitPrice: z.number().int(),
  quantity: z.number().int(),
  note: z.string().nullable(),
  addOns: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      price: z.number().int(),
      quantity: z.number().int().min(1),
    }),
  ),
});

export const orderSchema = z.object({
  id: z.string(),
  orderNumber: z.number().int(),
  status: z.enum(ORDER_STATUSES),
  fulfillment: z.enum(FULFILLMENT_TYPES),
  subtotal: z.number().int(),
  deliveryFee: z.number().int(),
  total: z.number().int(),
  contactPhone: z.string(),
  deliveryAddress: z.string().nullable(),
  landmark: z.string().nullable(),
  note: z.string().nullable(),
  paymentStatus: z.enum(['PENDING', 'PAID']),
  paymentReference: z.string(),
  pointsEarned: z.number().int(),
  cancelReason: z.string().nullable(),
  placedAt: iso,
  updatedAt: iso,
  items: z.array(orderItemSchema),
  events: z.array(
    z.object({
      id: z.string(),
      fromStatus: z.enum(ORDER_STATUSES).nullable(),
      toStatus: z.enum(ORDER_STATUSES),
      createdAt: iso,
    }),
  ),
});

export type User = z.infer<typeof userSchema>;
export type Category = z.infer<typeof categorySchema>;
export type AddOn = z.infer<typeof addOnSchema>;
export type Meal = z.infer<typeof mealSchema>;
export type AdminMeal = z.infer<typeof adminMealSchema>;
export type Order = z.infer<typeof orderSchema>;
export type OrderItem = z.infer<typeof orderItemSchema>;
