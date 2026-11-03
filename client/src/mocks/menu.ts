import { ADDON_TEMPLATES, PLACEHOLDER_CATEGORIES, PLACEHOLDER_MEALS } from '@buka/shared';
import type { Category, Meal } from '@buka/shared';
import { MOCK_SOLD_OUT_SLUGS } from './config';
import { MEAL_IMAGES } from './images';

// In mock data the readable slug doubles as the id. The real database will use UUIDs.
export const MOCK_CATEGORIES: Category[] = PLACEHOLDER_CATEGORIES.map((category) => ({
  id: category.slug,
  name: category.name,
  slug: category.slug,
  sortOrder: category.sortOrder,
}));

export const MOCK_MEALS: Meal[] = PLACEHOLDER_MEALS.map((meal) => ({
  id: meal.slug,
  categoryId: meal.categorySlug,
  name: meal.name,
  slug: meal.slug,
  description: meal.description,
  price: meal.price,
  imageUrl: MEAL_IMAGES[meal.slug] ?? '', // empty = show the placeholder box
  isSpicy: meal.isSpicy,
  isVegetarian: meal.isVegetarian,
  isAvailable: !MOCK_SOLD_OUT_SLUGS.includes(meal.slug),
  addOns: (ADDON_TEMPLATES[meal.categorySlug] ?? []).map((addOn, index) => ({
    id: `${meal.slug}-addon-${index + 1}`,
    name: addOn.name,
    price: addOn.price,
    isAvailable: true,
  })),
}));
