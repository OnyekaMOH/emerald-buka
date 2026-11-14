import { adminMealSchema } from '@buka/shared';
import { toDisplayImageUrl } from '../lib/meal-image';
import type { AddOnFields, AdminMeal, MealFields, MealSwitches } from './admin-menu-types';
import { readData } from './envelope';
import { getApiErrorDetail, getErrorMessage, getHttpStatus } from './errors';
import { http } from './http';
import { MealNotFoundError } from './menu';

/** A change that cannot be accepted (not allowed, duplicate name, invalid...). The message is safe to show. */
export class MenuRejectedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MenuRejectedError';
  }
}

// ---------- Helpers ----------
// The SERVER checks the login, the ADMIN role and every field (requireAuth, requireRole and the
// shared Zod rules). The functions below only send the request and translate the answer.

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

// ---------- Reading ----------

/** Every meal, including hidden ones. Admins only. */
export async function getAdminMeals(): Promise<AdminMeal[]> {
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

export async function getAdminMeal(id: string): Promise<AdminMeal> {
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

// ---------- Meals ----------

export async function createMeal(fields: MealFields): Promise<AdminMeal> {
  // The server makes the id and the page address (slug). New meals start visible.
  const created = await send(
    () => http.post<unknown>('/admin/meals', toMealPayload(fields)),
    'meal',
  );
  return fields.isHidden ? setVisibility(created.id, true) : created;
}

export async function updateMeal(id: string, fields: MealFields): Promise<AdminMeal> {
  const updated = await send(
    () => http.patch<unknown>(`/admin/meals/${id}`, toMealPayload(fields)),
    'meal',
  );
  return updated.isHidden === fields.isHidden ? updated : setVisibility(id, fields.isHidden);
}

/** The two quick switches in the list: sold out or back, hidden or shown */
export async function setMealSwitches(id: string, switches: MealSwitches): Promise<AdminMeal> {
  let meal: AdminMeal | null = null;
  if (switches.isAvailable !== undefined) {
    const isAvailable = switches.isAvailable;
    meal = await send(() => http.patch<unknown>(`/admin/meals/${id}`, { isAvailable }), 'meal');
  }
  if (switches.isHidden !== undefined) meal = await setVisibility(id, switches.isHidden);
  if (!meal) throw new MenuRejectedError('Nothing to change.');
  return meal;
}

// ---------- Extras (add-ons) ----------

export async function addMealAddOn(mealId: string, fields: AddOnFields): Promise<AdminMeal> {
  return send(
    () => http.post<unknown>(`/admin/meals/${mealId}/add-ons`, toAddOnPayload(fields)),
    'meal',
  );
}

/** The server finds the meal from the extra's own id, so no meal id is needed */
export async function updateMealAddOn(addOnId: string, fields: AddOnFields): Promise<AdminMeal> {
  return send(
    () => http.patch<unknown>(`/admin/add-ons/${addOnId}`, toAddOnPayload(fields)),
    'extra',
  );
}

export async function removeMealAddOn(addOnId: string): Promise<AdminMeal> {
  // Old orders are not affected: they keep their own copy of the extra's name and price
  return send(() => http.delete<unknown>(`/admin/add-ons/${addOnId}`), 'extra');
}
