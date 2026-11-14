import {
  addOnInputSchema,
  adminMealSchema,
  mealInputSchema,
  placeholderImageUrl,
} from '@buka/shared';
import type { MealInput } from '@buka/shared';
import { toDisplayImageUrl } from '../lib/meal-image';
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
import { USE_REAL_API } from './api-mode';
import { readData } from './envelope';
import { getApiErrorDetail, getErrorMessage, getHttpStatus } from './errors';
import { http } from './http';
import { MealNotFoundError } from './menu';
import { mockDelay } from './mock-delay';

/** A change that cannot be accepted (not allowed, duplicate name, invalid...). The message is safe to show. */
export class MenuRejectedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MenuRejectedError';
  }
}

// ---------- Real server helpers ----------
// In real mode the SERVER checks the login, the ADMIN role and every field (requireAuth, requireRole
// and the shared Zod rules). The functions below only send the request and translate the answer.

/** Checks the server's answer and applies the "no photo yet" rule */
function toAdminMeal(body: unknown): AdminMeal {
  const meal = readData(adminMealSchema, body);
  return { ...meal, imageUrl: toDisplayImageUrl(meal.imageUrl) };
}

/** The eight fields the server's meal rule allows. "Hidden" has its own request (see setVisibility). */
function toMealPayload(fields: MealFields) {
  return {
    categoryId: fields.categoryId,
    name: fields.name,
    description: fields.description,
    price: fields.price,
    imageUrl: fields.imageUrl.trim(), // empty text is the server's "no photo yet"
    isSpicy: fields.isSpicy,
    isVegetarian: fields.isVegetarian,
    isAvailable: fields.isAvailable,
  };
}

/** Turns the server's refusals into the two errors the admin screens already understand */
function toMenuError(error: unknown, missing: 'meal' | 'extra'): unknown {
  switch (getHttpStatus(error)) {
    case 400: // a field the server did not accept: show its explanation when it gave one
      return new MenuRejectedError(getApiErrorDetail(error) ?? 'Some details are not valid.');
    case 401:
      return new MenuRejectedError('Please log in to continue.');
    case 403:
      return new MenuRejectedError('You do not have permission to do that.');
    case 404:
      return missing === 'meal'
        ? new MealNotFoundError()
        : new MenuRejectedError('That extra no longer exists.');
    case 409: // a duplicate name, or too many extras: the server's message says which
      return new MenuRejectedError(getErrorMessage(error));
    default:
      return error;
  }
}

/** Runs one admin request and translates a refusal */
async function send(request: () => Promise<{ data: unknown }>, missing: 'meal' | 'extra') {
  try {
    const response = await request();
    return toAdminMeal(response.data);
  } catch (error) {
    throw toMenuError(error, missing);
  }
}

function toAddOnPayload(fields: AddOnFields) {
  return { name: fields.name, price: fields.price, isAvailable: fields.isAvailable };
}

/** The Hide / Show switch has its own address on the server */
function setVisibility(id: string, isHidden: boolean): Promise<AdminMeal> {
  return send(() => http.patch<unknown>(`/admin/meals/${id}/visibility`, { isHidden }), 'meal');
}

// ---------- Mock helpers ----------

const ID_PATTERN = /^[a-z0-9-]{1,120}$/;

/*
 * MOCK MODE: every function below does the same three things first, like the real server does:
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
  if (USE_REAL_API) {
    try {
      const response = await http.get<unknown>('/admin/meals');
      return readData(adminMealSchema.array(), response.data).map((meal) => ({
        ...meal,
        imageUrl: toDisplayImageUrl(meal.imageUrl),
      }));
    } catch (error) {
      throw toMenuError(error, 'meal');
    }
  }

  await begin();
  return sortMealsByCategory(loadMockMeals());
}

export async function getAdminMeal(id: string): Promise<AdminMeal> {
  if (USE_REAL_API) {
    try {
      // encodeURIComponent: the id comes from the address bar, so it must not change the request path
      const response = await http.get<unknown>(`/admin/meals/${encodeURIComponent(id)}`);
      return toAdminMeal(response.data);
    } catch (error) {
      // An id with the wrong shape (400) is simply a meal that does not exist
      if (getHttpStatus(error) === 400) throw new MealNotFoundError();
      throw toMenuError(error, 'meal');
    }
  }

  await begin();
  return findMeal(loadMockMeals(), id);
}

// ---------- Meals ----------

export async function createMeal(fields: MealFields): Promise<AdminMeal> {
  if (USE_REAL_API) {
    // The server makes the id and the page address (slug). New meals start visible.
    const created = await send(
      () => http.post<unknown>('/admin/meals', toMealPayload(fields)),
      'meal',
    );
    return fields.isHidden ? setVisibility(created.id, true) : created;
  }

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
}

export async function updateMeal(id: string, fields: MealFields): Promise<AdminMeal> {
  if (USE_REAL_API) {
    const updated = await send(
      () => http.patch<unknown>(`/admin/meals/${id}`, toMealPayload(fields)),
      'meal',
    );
    return updated.isHidden === fields.isHidden ? updated : setVisibility(id, fields.isHidden);
  }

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
}

/** The two quick switches in the list: sold out or back, hidden or shown */
export async function setMealSwitches(id: string, switches: MealSwitches): Promise<AdminMeal> {
  if (USE_REAL_API) {
    let meal: AdminMeal | null = null;
    if (switches.isAvailable !== undefined) {
      const isAvailable = switches.isAvailable;
      meal = await send(() => http.patch<unknown>(`/admin/meals/${id}`, { isAvailable }), 'meal');
    }
    if (switches.isHidden !== undefined) meal = await setVisibility(id, switches.isHidden);
    if (!meal) throw new MenuRejectedError('Nothing to change.');
    return meal;
  }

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
}

// ---------- Extras (add-ons) ----------

export async function addMealAddOn(mealId: string, fields: AddOnFields): Promise<AdminMeal> {
  if (USE_REAL_API) {
    return send(
      () => http.post<unknown>(`/admin/meals/${mealId}/add-ons`, toAddOnPayload(fields)),
      'meal',
    );
  }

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
}

export async function updateMealAddOn(
  mealId: string,
  addOnId: string,
  fields: AddOnFields,
): Promise<AdminMeal> {
  if (USE_REAL_API) {
    // The server finds the meal from the extra's own id, so mealId is not needed in the address
    return send(
      () => http.patch<unknown>(`/admin/add-ons/${addOnId}`, toAddOnPayload(fields)),
      'extra',
    );
  }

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
}

export async function removeMealAddOn(mealId: string, addOnId: string): Promise<AdminMeal> {
  if (USE_REAL_API) {
    // Old orders are not affected: they keep their own copy of the extra's name and price
    return send(() => http.delete<unknown>(`/admin/add-ons/${addOnId}`), 'extra');
  }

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
}

// ---------- Demo tool (mock only) ----------

/** Puts the sample menu back. Only exists in the mock; the real server has nothing like it. */
export async function resetMenu(): Promise<void> {
  if (USE_REAL_API) {
    throw new MenuRejectedError('The sample-menu reset only exists in demo mode.');
  }

  await begin();
  resetMockMenu();
}
