import { Prisma } from '@prisma/client';
import { categorySchema, mealSchema } from '@buka/shared';
import type { Category, Meal, MealQuery } from '@buka/shared';
import { AppError } from '../lib/app-error';
import { prisma } from '../lib/prisma';

/*
 * What customers may see of the menu. Two rules apply to EVERY query in this file:
 * 1. A meal with archivedAt set is "hidden" by the restaurant and is never returned.
 * 2. Everything leaves through the shared schemas (mealSchema, categorySchema). They list only the
 *    fields customers may see, and parse() drops everything else (archivedAt, createdAt, ...).
 */

/** Extras are returned with their availability flag, in a stable order */
const withAddOns = { addOns: { orderBy: { name: 'asc' as const } } };

export async function listCategories(): Promise<Category[]> {
  const rows = await prisma.category.findMany({ orderBy: { sortOrder: 'asc' } });
  return categorySchema.array().parse(rows);
}

export async function listMeals(query: MealQuery): Promise<{ meals: Meal[]; total: number }> {
  // Build the filter from the validated query. Prisma sends every value as a parameter,
  // never glued into SQL text, so a search such as ' OR 1=1 -- is just harmless text.
  const where: Prisma.MealWhereInput = {
    archivedAt: null,
    ...(query.categoryId ? { categoryId: query.categoryId } : {}),
    ...(query.q ? { name: { contains: query.q, mode: 'insensitive' as const } } : {}),
    ...(query.minPrice !== undefined || query.maxPrice !== undefined
      ? {
          price: {
            ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}),
            ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}),
          },
        }
      : {}),
    ...(query.spicy ? { isSpicy: true } : {}),
    ...(query.vegetarian ? { isVegetarian: true } : {}),
    ...(query.availableOnly ? { isAvailable: true } : {}),
  };

  // Count and fetch in ONE transaction so the total always matches the page
  const [total, rows] = await prisma.$transaction([
    prisma.meal.count({ where }),
    prisma.meal.findMany({
      where,
      include: withAddOns, // the extras come in the same round trip, not one query per meal
      orderBy: [{ category: { sortOrder: 'asc' } }, { name: 'asc' }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);

  return { meals: mealSchema.array().parse(rows), total };
}

/** One meal by its readable address name, for example "jollof-rice". Hidden meals count as not found. */
export async function getMealBySlug(slug: string): Promise<Meal> {
  const row = await prisma.meal.findFirst({
    where: { slug, archivedAt: null },
    include: withAddOns,
  });
  if (!row) throw new AppError(404, 'MEAL_NOT_FOUND', 'Meal not found');
  return mealSchema.parse(row);
}
