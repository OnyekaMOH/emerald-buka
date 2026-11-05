import { z } from 'zod';
import type { AdminMeal, MealFields } from '../../api/admin-menu-types';

const MAX_PRICE = 1_000_000;
const MAX_EXTRA_PRICE = 100_000;

/**
 * The meal form's rules. They give friendly messages while typing (for comfort only).
 * The "server" (api/admin-menu.ts) checks everything again with the shared rules.
 * Price is typed text here and turned into a number only when saving, so the form's input
 * and output types stay the same.
 */
export const mealFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Enter the meal name (at least 2 letters).')
    .max(80, 'Keep the name under 80 characters.'),
  categoryId: z.string().min(1, 'Choose a category.'),
  price: z
    .string()
    .trim()
    .regex(/^\d{1,7}$/, 'Enter the price in naira, digits only, for example 2500.')
    .refine((value) => Number(value) <= MAX_PRICE, 'That price is too high.'),
  description: z
    .string()
    .trim()
    .min(10, 'Write at least 10 characters.')
    .max(500, 'Keep the description under 500 characters.'),
  imageUrl: z
    .string()
    .trim()
    .max(500, 'That path is too long.')
    .refine(
      (value) => value === '' || value.startsWith('/images/') || /^https:\/\//i.test(value),
      'Use a path starting with /images/ or a link starting with https://, or leave it empty.',
    ),
  isSpicy: z.boolean(),
  isVegetarian: z.boolean(),
  isAvailable: z.boolean(),
  isVisible: z.boolean(),
});

export type MealFormValues = z.infer<typeof mealFormSchema>;

/** The small "add or edit an extra" form */
export const addOnFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Enter the extra name (at least 2 letters).')
    .max(60, 'Keep the name under 60 characters.'),
  price: z
    .string()
    .trim()
    .regex(/^\d{1,6}$/, 'Enter the price in naira, digits only. Use 0 for a free extra.')
    .refine((value) => Number(value) <= MAX_EXTRA_PRICE, 'That price is too high.'),
});

export const emptyMealFormValues: MealFormValues = {
  name: '',
  categoryId: '',
  price: '',
  description: '',
  imageUrl: '',
  isSpicy: false,
  isVegetarian: false,
  isAvailable: true,
  isVisible: true,
};

export function mealToFormValues(meal: AdminMeal): MealFormValues {
  return {
    name: meal.name,
    categoryId: meal.categoryId,
    price: String(meal.price),
    description: meal.description,
    imageUrl: meal.imageUrl,
    isSpicy: meal.isSpicy,
    isVegetarian: meal.isVegetarian,
    isAvailable: meal.isAvailable,
    isVisible: !meal.isHidden,
  };
}

export function formValuesToFields(values: MealFormValues): MealFields {
  return {
    categoryId: values.categoryId,
    name: values.name,
    description: values.description,
    price: Number(values.price),
    imageUrl: values.imageUrl,
    isSpicy: values.isSpicy,
    isVegetarian: values.isVegetarian,
    isAvailable: values.isAvailable,
    isHidden: !values.isVisible, // the form says "show on the menu"; the data says "hidden"
  };
}
