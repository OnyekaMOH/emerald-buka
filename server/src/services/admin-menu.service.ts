import type {
  AddOnInput,
  AddOnUpdateInput,
  AdminMeal,
  MealInput,
  MealUpdateInput,
} from '@buka/shared';
import type { Prisma } from '@prisma/client';
import { AppError } from '../lib/app-error';
import { prisma } from '../lib/prisma';

/*
 * The menu-writing rules. Controllers only translate HTTP; everything the restaurant team may do
 * to the menu is decided HERE. The admin check itself (requireAuth + requireRole) is applied once
 * on the whole admin router, before any of this runs.
 *
 * Nothing here deletes a meal. "Sold out" is isAvailable = false. "Hidden" is archivedAt being set.
 */

/** Same limit as the admin screens and as the order rule (an order line holds at most 10 extras) */
const MAX_ADD_ONS_PER_MEAL = 10;

/** Always load a meal together with its extras, in a fixed order (by name) */
const mealInclude = { addOns: { orderBy: { name: 'asc' } } } satisfies Prisma.MealInclude;
type MealWithAddOns = Prisma.MealGetPayload<{ include: typeof mealInclude }>;

const mealNotFound = () => new AppError(404, 'NOT_FOUND', 'Meal not found');
const addOnNotFound = () => new AppError(404, 'NOT_FOUND', 'Extra not found');

/**
 * Turns a database row into the shape the admin screens expect.
 * We list the fields one by one (instead of passing the row along) so a column added to the
 * database later is never sent to the browser by accident.
 */
function toAdminMeal(meal: MealWithAddOns): AdminMeal {
  return {
    id: meal.id,
    categoryId: meal.categoryId,
    name: meal.name,
    slug: meal.slug,
    description: meal.description,
    price: meal.price,
    imageUrl: meal.imageUrl,
    isSpicy: meal.isSpicy,
    isVegetarian: meal.isVegetarian,
    isAvailable: meal.isAvailable,
    isHidden: meal.archivedAt !== null,
    addOns: meal.addOns.map((addOn) => ({
      id: addOn.id,
      name: addOn.name,
      price: addOn.price,
      isAvailable: addOn.isAvailable,
    })),
  };
}

/** "Egusi Soup & Pounded Yam" becomes "egusi-soup-pounded-yam" */
function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 60)
    .replace(/-$/, '');
}

/**
 * The page address of a NEW meal. If it is taken we add -2, -3 and so on.
 * Two admins adding the same name at the same moment could still pick the same address:
 * the database's unique rule stops the second one, and the error handler answers 409.
 */
async function makeUniqueSlug(name: string): Promise<string> {
  const base = slugify(name) || 'meal';
  const rows = await prisma.meal.findMany({
    where: { slug: { startsWith: base } },
    select: { slug: true },
  });
  const taken = new Set(rows.map((row) => row.slug));
  if (!taken.has(base)) return base;

  let counter = 2;
  while (taken.has(`${base}-${counter}`)) counter += 1;
  return `${base}-${counter}`;
}

async function assertCategoryExists(categoryId: string): Promise<void> {
  const category = await prisma.category.findUnique({
    where: { id: categoryId },
    select: { id: true },
  });
  if (!category) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid input', [
      { path: 'categoryId', message: 'Choose a category from the list.' },
    ]);
  }
}

/** Two meals may not share a name (compared without caring about capital letters) */
async function assertNameIsFree(name: string, exceptMealId: string | null): Promise<void> {
  const clash = await prisma.meal.findFirst({
    where: {
      name: { equals: name, mode: 'insensitive' },
      ...(exceptMealId ? { id: { not: exceptMealId } } : {}),
    },
    select: { id: true },
  });
  if (clash) throw new AppError(409, 'CONFLICT', 'A meal with this name already exists.');
}

async function loadAdminMeal(id: string): Promise<AdminMeal> {
  const meal = await prisma.meal.findUnique({ where: { id }, include: mealInclude });
  if (!meal) throw mealNotFound();
  return toAdminMeal(meal);
}

// ---------- Meals ----------

/** One meal for the edit screen, hidden or not */
export async function getMeal(id: string): Promise<AdminMeal> {
  return loadAdminMeal(id);
}

/** Every meal, hidden ones included, grouped by category */
export async function listMeals(): Promise<AdminMeal[]> {
  const meals = await prisma.meal.findMany({
    include: mealInclude,
    orderBy: [{ category: { sortOrder: 'asc' } }, { createdAt: 'asc' }, { id: 'asc' }],
  });
  return meals.map(toAdminMeal);
}

export async function createMeal(input: MealInput): Promise<AdminMeal> {
  await assertCategoryExists(input.categoryId);
  await assertNameIsFree(input.name, null);
  const slug = await makeUniqueSlug(input.name);

  // New meals start visible (archivedAt stays empty). Hiding is a separate action.
  const meal = await prisma.meal.create({ data: { ...input, slug }, include: mealInclude });
  return toAdminMeal(meal);
}

/** Edits details. The slug and the hidden state can NOT be changed here. */
export async function updateMeal(id: string, patch: MealUpdateInput): Promise<AdminMeal> {
  const existing = await prisma.meal.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw mealNotFound();

  if (patch.categoryId !== undefined) await assertCategoryExists(patch.categoryId);
  if (patch.name !== undefined) await assertNameIsFree(patch.name, id);

  const meal = await prisma.meal.update({ where: { id }, data: patch, include: mealInclude });
  return toAdminMeal(meal);
}

/** The Hide / Show switch. Hiding twice keeps the first date. */
export async function setVisibility(id: string, isHidden: boolean): Promise<AdminMeal> {
  const existing = await prisma.meal.findUnique({ where: { id }, select: { archivedAt: true } });
  if (!existing) throw mealNotFound();

  const archivedAt = isHidden ? (existing.archivedAt ?? new Date()) : null;
  const meal = await prisma.meal.update({
    where: { id },
    data: { archivedAt },
    include: mealInclude,
  });
  return toAdminMeal(meal);
}

// ---------- Extras (add-ons) ----------

export async function addAddOn(mealId: string, input: AddOnInput): Promise<AdminMeal> {
  const meal = await prisma.meal.findUnique({
    where: { id: mealId },
    select: { id: true, addOns: { select: { name: true } } },
  });
  if (!meal) throw mealNotFound();

  if (meal.addOns.length >= MAX_ADD_ONS_PER_MEAL) {
    throw new AppError(409, 'CONFLICT', `A meal can have at most ${MAX_ADD_ONS_PER_MEAL} extras.`);
  }
  const wanted = input.name.toLowerCase();
  if (meal.addOns.some((addOn) => addOn.name.toLowerCase() === wanted)) {
    throw new AppError(409, 'CONFLICT', 'This meal already has an extra with that name.');
  }

  await prisma.addOn.create({ data: { mealId, ...input } });
  return loadAdminMeal(mealId);
}

export async function updateAddOn(addOnId: string, patch: AddOnUpdateInput): Promise<AdminMeal> {
  const existing = await prisma.addOn.findUnique({
    where: { id: addOnId },
    select: { mealId: true },
  });
  if (!existing) throw addOnNotFound();

  if (patch.name !== undefined) {
    const siblings = await prisma.addOn.findMany({
      where: { mealId: existing.mealId, id: { not: addOnId } },
      select: { name: true },
    });
    const wanted = patch.name.toLowerCase();
    if (siblings.some((addOn) => addOn.name.toLowerCase() === wanted)) {
      throw new AppError(409, 'CONFLICT', 'This meal already has an extra with that name.');
    }
  }

  await prisma.addOn.update({ where: { id: addOnId }, data: patch });
  return loadAdminMeal(existing.mealId);
}

/**
 * Removes an extra. This is safe: an order keeps its own copy of the extra's name and price,
 * so old orders are untouched (and Reorder simply leaves a removed extra out, with a notice).
 */
export async function removeAddOn(addOnId: string): Promise<AdminMeal> {
  const existing = await prisma.addOn.findUnique({
    where: { id: addOnId },
    select: { mealId: true },
  });
  if (!existing) throw addOnNotFound();

  await prisma.addOn.delete({ where: { id: addOnId } });
  return loadAdminMeal(existing.mealId);
}
