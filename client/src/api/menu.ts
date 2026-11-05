import { categorySchema, mealSchema } from '@buka/shared';
import type { Category, Meal } from '@buka/shared';
import { MOCK_DELAY_MS, MOCK_FORCE_ERROR } from '../mocks/config';
import { MOCK_CATEGORIES } from '../mocks/menu';
import { getVisibleMockMeals, sortMealsByCategory } from '../mocks/menu-store';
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

/** Thrown when a meal does not exist. The page shows a friendly "not found" screen for it. */
export class MealNotFoundError extends Error {
  constructor() {
    super('Meal not found');
    this.name = 'MealNotFoundError';
  }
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

  // Hidden meals are not on the customer menu (the real server will not send them either)
  const result = sortMealsByCategory(
    getVisibleMockMeals().filter((meal) => matchesFilters(meal, filters)),
  );
  return mealSchema.array().parse(result);

  // REAL API LATER (integration step): replace the lines above with
  //   const response = await http.get('/meals', { params: filters });
  //   return mealSchema.array().parse(response.data.data);
  // (The real endpoint is paginated; 20 meals fit on one page of up to 50.)
}

/** One meal by its readable address name ("slug"), for example "jollof-rice" */
export async function getMeal(slug: string): Promise<Meal> {
  await mockDelay(MOCK_DELAY_MS);
  if (MOCK_FORCE_ERROR) throw new Error('Mock failure');

  // The slug comes from the address bar, so it is untrusted: accept only a safe shape.
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) throw new MealNotFoundError();

  // A hidden meal looks exactly like a meal that does not exist
  const meal = getVisibleMockMeals().find((candidate) => candidate.slug === slug);
  if (!meal) throw new MealNotFoundError();
  return mealSchema.parse(meal);

  // REAL API LATER (integration step): look the meal up on the server, and turn a 404 answer
  // into `throw new MealNotFoundError()` (check with axios.isAxiosError(error) and error.response?.status).
  // See Open Question OQ21 about slug versus id.
}
