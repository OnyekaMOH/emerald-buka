import { addOnInputSchema, mealInputSchema, placeholderImageUrl } from '@buka/shared';
import type { MealInput } from '@buka/shared';
import { mockCurrentUser } from '../mocks/auth';
import { MOCK_DELAY_MS, MOCK_FORCE_ERROR } from '../mocks/config';
import { MOCK_CATEGORIES } from '../mocks/menu';
import {
  loadMockMeals,
  resetMockMenu,
  saveMockMeals,
  sortMealsByCategory,
} from '../mocks/menu-store';
import type { StoredMeal } from '../mocks/menu-store';
import { MAX_ADD_ONS_PER_MEAL } from './admin-menu-types';
import type { AddOnFields, AdminMeal, MealFields, MealSwitches } from './admin-menu-types';
import { MealNotFoundError } from './menu';
import { mockDelay } from './mock-delay';

/** A change that cannot be accepted (not allowed, duplicate name, invalid...). The message is safe to show. */
export class MenuRejectedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MenuRejectedError';
  }
}

const ID_PATTERN = /^[a-z0-9-]{1,120}$/;

/*
 * Every function below does the same three things first, like the real server will:
 * 1) wait (fake network), 2) check the person is signed in AND is an admin, 3) validate every field.
 * The role check is repeated in EVERY function: hiding the admin pages in the browser is only comfort.
 */
async function begin(): Promise<void> {
  await mockDelay(MOCK_DELAY_MS / 2);
  if (MOCK_FORCE_ERROR) throw new Error('Mock failure');

  const user = await mockCurrentUser();
  if (!user) throw new MenuRejectedError('Please log in to continue.');
  if (user.role !== 'ADMIN') throw new MenuRejectedError('You do not have permission to do that.');
}

function findMeal(meals: readonly StoredMeal[], id: string): StoredMeal {
  // The id can come from the address bar, so it is untrusted: accept only the expected shape.
  if (!ID_PATTERN.test(id)) throw new MealNotFoundError();
  const meal = meals.find((candidate) => candidate.id === id);
  if (!meal) throw new MealNotFoundError();
  return meal;
}

function replaceMeal(meals: readonly StoredMeal[], updated: StoredMeal): StoredMeal[] {
  return meals.map((meal) => (meal.id === updated.id ? updated : meal));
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

/** The page address of a NEW meal. If it is taken, add -2, -3... It never changes after that. */
function makeUniqueSlug(name: string, meals: readonly StoredMeal[]): string {
  const base = slugify(name) || 'meal';
  const taken = new Set(meals.map((meal) => meal.slug));
  if (!taken.has(base)) return base;
  let counter = 2;
  while (taken.has(`${base}-${counter}`)) counter += 1;
  return `${base}-${counter}`;
}

function ensureNameIsFree(
  name: string,
  meals: readonly StoredMeal[],
  exceptId: string | null,
): void {
  const wanted = name.trim().toLowerCase();
  if (meals.some((meal) => meal.id !== exceptId && meal.name.toLowerCase() === wanted)) {
    throw new MenuRejectedError('A meal with this name already exists.');
  }
}

/** Validates with the SAME shared rules the real server uses. An empty photo path means "no photo yet". */
function checkMealFields(fields: MealFields, slug: string): MealInput {
  const noPhoto = fields.imageUrl.trim() === '';
  const result = mealInputSchema.safeParse({
    categoryId: fields.categoryId,
    name: fields.name,
    description: fields.description,
    price: fields.price,
    imageUrl: noPhoto ? placeholderImageUrl(slug) : fields.imageUrl,
    isSpicy: fields.isSpicy,
    isVegetarian: fields.isVegetarian,
    isAvailable: fields.isAvailable,
  });
  if (!result.success) {
    throw new MenuRejectedError(result.error.issues[0]?.message ?? 'Some details are not valid.');
  }
  if (!MOCK_CATEGORIES.some((category) => category.id === result.data.categoryId)) {
    throw new MenuRejectedError('Choose a category from the list.');
  }
  return result.data;
}

function checkAddOnFields(fields: AddOnFields): AddOnFields {
  const result = addOnInputSchema.safeParse(fields);
  if (!result.success) {
    throw new MenuRejectedError(result.error.issues[0]?.message ?? 'Some details are not valid.');
  }
  return result.data;
}

/**
 * An extra's id is unique and is NEVER reused, even after the extra is removed.
 * (If an id were reused, an old order could point at a different extra.) The real database uses UUIDs.
 */
function makeAddOnId(mealId: string): string {
  return `${mealId}-addon-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function ensureAddOnNameIsFree(meal: StoredMeal, name: string, exceptId: string | null): void {
  const wanted = name.trim().toLowerCase();
  if (meal.addOns.some((addOn) => addOn.id !== exceptId && addOn.name.toLowerCase() === wanted)) {
    throw new MenuRejectedError('This meal already has an extra with that name.');
  }
}

// ---------- Reading ----------

/** Every meal, including hidden ones. Admins only. */
export async function getAdminMeals(): Promise<AdminMeal[]> {
  await begin();
  return sortMealsByCategory(loadMockMeals());

  // REAL API LATER: GET /admin/meals  (role ADMIN required, checked on the server; includes hidden meals)
}

export async function getAdminMeal(id: string): Promise<AdminMeal> {
  await begin();
  return findMeal(loadMockMeals(), id);

  // REAL API LATER: GET /admin/meals/:id
}

// ---------- Meals ----------

export async function createMeal(fields: MealFields): Promise<AdminMeal> {
  await begin();
  const meals = loadMockMeals();
  const slug = makeUniqueSlug(fields.name, meals);
  const valid = checkMealFields(fields, slug);
  ensureNameIsFree(valid.name, meals, null);

  const meal: StoredMeal = {
    id: slug, // in the mock the slug doubles as the id; the real database uses a UUID
    slug,
    categoryId: valid.categoryId,
    name: valid.name,
    description: valid.description,
    price: valid.price,
    imageUrl: fields.imageUrl.trim() === '' ? '' : valid.imageUrl,
    isSpicy: valid.isSpicy,
    isVegetarian: valid.isVegetarian,
    isAvailable: valid.isAvailable,
    addOns: [],
    isHidden: fields.isHidden,
  };
  saveMockMeals([...meals, meal]);
  return meal;

  // REAL API LATER: POST /meals  with the fields (the server makes the slug and the id)
}

export async function updateMeal(id: string, fields: MealFields): Promise<AdminMeal> {
  await begin();
  const meals = loadMockMeals();
  const existing = findMeal(meals, id);
  const valid = checkMealFields(fields, existing.slug);
  ensureNameIsFree(valid.name, meals, existing.id);

  const updated: StoredMeal = {
    ...existing, // keeps the id, the slug (page address) and the extras
    categoryId: valid.categoryId,
    name: valid.name,
    description: valid.description,
    price: valid.price,
    imageUrl: fields.imageUrl.trim() === '' ? '' : valid.imageUrl,
    isSpicy: valid.isSpicy,
    isVegetarian: valid.isVegetarian,
    isAvailable: valid.isAvailable,
    isHidden: fields.isHidden,
  };
  saveMockMeals(replaceMeal(meals, updated));
  return updated;

  // REAL API LATER: PATCH /meals/:id  (hide/show uses isHidden, stored as "archivedAt" in the database)
}

/** The two quick switches in the list: sold out or back, hidden or shown */
export async function setMealSwitches(id: string, switches: MealSwitches): Promise<AdminMeal> {
  await begin();
  const meals = loadMockMeals();
  const existing = findMeal(meals, id);

  const updated: StoredMeal = {
    ...existing,
    isAvailable: switches.isAvailable ?? existing.isAvailable,
    isHidden: switches.isHidden ?? existing.isHidden,
  };
  saveMockMeals(replaceMeal(meals, updated));
  return updated;

  // REAL API LATER: PATCH /meals/:id  with { isAvailable } or { isHidden }
}

// ---------- Extras (add-ons) ----------

export async function addMealAddOn(mealId: string, fields: AddOnFields): Promise<AdminMeal> {
  await begin();
  const meals = loadMockMeals();
  const meal = findMeal(meals, mealId);
  const valid = checkAddOnFields(fields);

  if (meal.addOns.length >= MAX_ADD_ONS_PER_MEAL) {
    throw new MenuRejectedError(`A meal can have at most ${MAX_ADD_ONS_PER_MEAL} extras.`);
  }
  ensureAddOnNameIsFree(meal, valid.name, null);

  const updated: StoredMeal = {
    ...meal,
    addOns: [...meal.addOns, { id: makeAddOnId(meal.id), ...valid }],
  };
  saveMockMeals(replaceMeal(meals, updated));
  return updated;

  // REAL API LATER: POST /meals/:id/add-ons
}

export async function updateMealAddOn(
  mealId: string,
  addOnId: string,
  fields: AddOnFields,
): Promise<AdminMeal> {
  await begin();
  const meals = loadMockMeals();
  const meal = findMeal(meals, mealId);
  const valid = checkAddOnFields(fields);

  if (!meal.addOns.some((addOn) => addOn.id === addOnId)) {
    throw new MenuRejectedError('That extra no longer exists.');
  }
  ensureAddOnNameIsFree(meal, valid.name, addOnId);

  const updated: StoredMeal = {
    ...meal,
    addOns: meal.addOns.map((addOn) => (addOn.id === addOnId ? { id: addOn.id, ...valid } : addOn)),
  };
  saveMockMeals(replaceMeal(meals, updated));
  return updated;

  // REAL API LATER: PATCH /add-ons/:id
}

export async function removeMealAddOn(mealId: string, addOnId: string): Promise<AdminMeal> {
  await begin();
  const meals = loadMockMeals();
  const meal = findMeal(meals, mealId);

  if (!meal.addOns.some((addOn) => addOn.id === addOnId)) {
    throw new MenuRejectedError('That extra no longer exists.');
  }
  const updated: StoredMeal = {
    ...meal,
    addOns: meal.addOns.filter((addOn) => addOn.id !== addOnId),
  };
  saveMockMeals(replaceMeal(meals, updated));
  return updated;

  // REAL API LATER: DELETE /add-ons/:id
  // Old orders are not affected: they keep their own copy of the extra's name and price.
}

// ---------- Demo tool (mock only) ----------

/** Puts the sample menu back. Only exists in the mock; the real server has nothing like it. */
export async function resetMenu(): Promise<void> {
  await begin();
  resetMockMenu();
}
