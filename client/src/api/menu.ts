import { categorySchema, mealSchema } from '@buka/shared';
import type { Category, Meal } from '@buka/shared';
import { MOCK_DELAY_MS, MOCK_FORCE_ERROR } from '../mocks/config';
import { MOCK_CATEGORIES, MOCK_MEALS } from '../mocks/menu';
import { mockDelay } from './mock-delay';

/** Same names as the server's GET /meals query (see the shared mealQuerySchema) */
export interface MealFilters {
  categoryId?: string | undefined;
  q?: string | undefined;
  minPrice?: number | undefined;
  maxPrice?: number | undefined;
  spicy?: boolean | undefined;
  vegetarian?: boolean | undefined;
  availableOnly?: boolean | undefined;
}

/** The real server will do this filtering. The mock does it here so the page behaves the same. */
function matchesFilters(meal: Meal, filters: MealFilters): boolean {
  if (filters.categoryId && meal.categoryId !== filters.categoryId) return false;
  if (filters.q && !meal.name.toLowerCase().includes(filters.q.toLowerCase())) return false;
  if (filters.minPrice !== undefined && meal.price < filters.minPrice) return false;
  if (filters.maxPrice !== undefined && meal.price > filters.maxPrice) return false;
  if (filters.spicy && !meal.isSpicy) return false;
  if (filters.vegetarian && !meal.isVegetarian) return false;
  if (filters.availableOnly && !meal.isAvailable) return false;
  return true;
}

export async function getCategories(): Promise<Category[]> {
  await mockDelay(MOCK_DELAY_MS / 2);
  if (MOCK_FORCE_ERROR) throw new Error('Mock failure');

  const sorted = [...MOCK_CATEGORIES].sort((a, b) => a.sortOrder - b.sortOrder);
  return categorySchema.array().parse(sorted); // validates the shape, like we will with the real server

  // REAL API LATER (integration step): replace the lines above with
  //   const response = await http.get('/categories');
  //   return categorySchema.array().parse(response.data.data);
}

export async function getMeals(filters: MealFilters = {}): Promise<Meal[]> {
  await mockDelay(MOCK_DELAY_MS);
  if (MOCK_FORCE_ERROR) throw new Error('Mock failure');

  const result = MOCK_MEALS.filter((meal) => matchesFilters(meal, filters));
  return mealSchema.array().parse(result);

  // REAL API LATER (integration step): replace the lines above with
  //   const response = await http.get('/meals', { params: filters });
  //   return mealSchema.array().parse(response.data.data);
  // (The real endpoint is paginated; 20 meals fit on one page of up to 50.)
}
