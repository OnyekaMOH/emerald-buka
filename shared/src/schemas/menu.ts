import { z } from 'zod';
import { idSchema, paginationQuerySchema, queryBoolean } from './common';

// Only local images (/images/...), https:// links, or an EMPTY text meaning "no photo yet".
// Blocks javascript: and data: addresses.
const imageUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === '' || v.startsWith('/images/') || /^https:\/\//i.test(v), {
    message: 'Image must be empty, or start with /images/ or https://',
  });

// Solution to the optional exercise (try writing it yourself first, then compare).
export const categoryInputSchema = z
  .object({
    name: z.string().trim().min(2).max(40),
    sortOrder: z.number().int().min(0).max(999),
  })
  .strict();
export const categoryUpdateSchema = categoryInputSchema.partial();

export const mealInputSchema = z
  .object({
    categoryId: idSchema,
    name: z.string().trim().min(2).max(80),
    description: z.string().trim().min(10).max(500),
    price: z.number().int().min(0).max(1_000_000), // naira
    imageUrl,
    isSpicy: z.boolean(),
    isVegetarian: z.boolean(),
    isAvailable: z.boolean(),
  })
  .strict();

// PATCH = every field optional. No defaults in the base schema, so .partial() is safe.
export const mealUpdateSchema = mealInputSchema.partial();

// The Hide / Show switch. Only this one field, nothing else can sneak in.
export const mealVisibilitySchema = z.object({ isHidden: z.boolean() }).strict();

export const addOnInputSchema = z
  .object({
    name: z.string().trim().min(2).max(60),
    price: z.number().int().min(0).max(100_000),
    isAvailable: z.boolean(),
  })
  .strict();
export const addOnUpdateSchema = addOnInputSchema.partial();

export const mealQuerySchema = paginationQuerySchema.extend({
  categoryId: idSchema.optional(),
  q: z.string().trim().max(60).optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  spicy: queryBoolean.optional(),
  vegetarian: queryBoolean.optional(),
  availableOnly: queryBoolean.optional(),
});

export type CategoryInput = z.infer<typeof categoryInputSchema>;
export type MealInput = z.infer<typeof mealInputSchema>;
export type MealUpdateInput = z.infer<typeof mealUpdateSchema>;
export type MealVisibilityInput = z.infer<typeof mealVisibilitySchema>;
export type AddOnInput = z.infer<typeof addOnInputSchema>;
export type AddOnUpdateInput = z.infer<typeof addOnUpdateSchema>;
export type MealQuery = z.infer<typeof mealQuerySchema>;
