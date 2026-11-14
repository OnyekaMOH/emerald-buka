import { categorySchema, mealSchema } from '@buka/shared';
import type { Category, Meal } from '@buka/shared';
import { z } from 'zod';
import { toDisplayImageUrl } from '../lib/meal-image';
import { MOCK_DELAY_MS, MOCK_FORCE_ERROR } from '../mocks/config';
import { MOCK_CATEGORIES } from '../mocks/menu';
import { getVisibleMockMeals, sortMealsByCategory } from '../mocks/menu-store';
import { USE_REAL_API } from './api-mode';
import { readData } from './envelope';
import { getHttpStatus } from './errors';
import { http } from './http';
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

/** The address name of a meal, for example "jollof-rice". Same shape the server accepts. */
const SLUG_PATTERN = /^[a-z0-9-]{1,80}$/;

// ---------- Real server helpers ----------

/** The server sends at most 50 meals per page, so we ask page by page until we have them all */
const PAGE_SIZE = 50;
/** A safety stop: 10 pages is 500 meals, far more than one buka sells */
const MAX_PAGES = 10;

const pageMetaSchema = z.object({ meta: z.object({ total: z.number().int().min(0) }) });

/** Only the filters that are switched on travel in the address; the server rejects unknown values */
function toQuery(filters: MealFilters, page: number): Record<string, string | number> {
  const query: Record<string, string | number> = { page, pageSize: PAGE_SIZE };
  if (filters.categoryId) query.categoryId = filters.categoryId;
  if (filters.q) query.q = filters.q.slice(0, 60); // the server's limit for a search
  if (filters.minPrice !== undefined) query.minPrice = filters.minPrice;
  if (filters.maxPrice !== undefined) query.maxPrice = filters.maxPrice;
  if (filters.spicy) query.spicy = 'true';
  if (filters.vegetarian) query.vegetarian = 'true';
  if (filters.availableOnly) query.availableOnly = 'true';
  return query;
}

/** Applies the "no photo yet" rule to a meal that came from the server */
function withDisplayImage(meal: Meal): Meal {
  return { ...meal, imageUrl: toDisplayImageUrl(meal.imageUrl) };
}

/** The mock does the filtering here; in real mode the server does it. */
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

// ---------- What the app calls ----------

export async function getCategories(): Promise<Category[]> {
  if (USE_REAL_API) {
    const response = await http.get<unknown>('/categories');
    return readData(categorySchema.array(), response.data); // already sorted by the server
  }

  await mockDelay(MOCK_DELAY_MS / 2);
  if (MOCK_FORCE_ERROR) throw new Error('Mock failure');

  const sorted = [...MOCK_CATEGORIES].sort((a, b) => a.sortOrder - b.sortOrder);
  return categorySchema.array().parse(sorted);
}

export async function getMeals(filters: MealFilters = {}): Promise<Meal[]> {
  if (USE_REAL_API) {
    // The server filters, sorts (category, then name) and never sends hidden meals
    const meals: Meal[] = [];
    for (let page = 1; page <= MAX_PAGES; page += 1) {
      const response = await http.get<unknown>('/meals', { params: toQuery(filters, page) });
      const pageMeals = readData(mealSchema.array(), response.data);
      meals.push(...pageMeals);

      const { total } = pageMetaSchema.parse(response.data).meta;
      if (meals.length >= total || pageMeals.length === 0) break;
    }
    return meals.map(withDisplayImage);
  }

  await mockDelay(MOCK_DELAY_MS);
  if (MOCK_FORCE_ERROR) throw new Error('Mock failure');

  // Hidden meals are not on the customer menu
  const result = sortMealsByCategory(
    getVisibleMockMeals().filter((meal) => matchesFilters(meal, filters)),
  );
  return mealSchema.array().parse(result);
}

/** One meal by its readable address name ("slug"), for example "jollof-rice" */
export async function getMeal(slug: string): Promise<Meal> {
  // The slug comes from the address bar, so it is untrusted: accept only a safe shape.
  // (This also keeps odd characters out of the request address.)
  if (!SLUG_PATTERN.test(slug)) throw new MealNotFoundError();

  if (USE_REAL_API) {
    try {
      const response = await http.get<unknown>(`/meals/${slug}`);
      return withDisplayImage(readData(mealSchema, response.data));
    } catch (error) {
      // A hidden meal answers 404 too: it looks exactly like a meal that does not exist
      if (getHttpStatus(error) === 404) throw new MealNotFoundError();
      throw error;
    }
  }

  await mockDelay(MOCK_DELAY_MS);
  if (MOCK_FORCE_ERROR) throw new Error('Mock failure');

  const meal = getVisibleMockMeals().find((candidate) => candidate.slug === slug);
  if (!meal) throw new MealNotFoundError();
  return mealSchema.parse(meal);
}
