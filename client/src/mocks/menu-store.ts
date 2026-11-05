import { mealSchema } from '@buka/shared';
import type { Meal } from '@buka/shared';
import { z } from 'zod';
import { MOCK_CATEGORIES, MOCK_MEALS } from './menu';

/*
 * MOCK ONLY. This file stands in for the menu tables of the database.
 * Until the admin changes something, the menu is the sample menu from mocks/menu.ts.
 * After a change, the whole menu is kept in localStorage so it survives a refresh during your demo.
 * Everything read back is checked, because localStorage can be edited by anyone.
 */

const STORAGE_KEY = 'emerald-buka-mock-menu';

/** A meal plus the flag customers never see: is it hidden from the menu? */
const storedMealSchema = mealSchema.extend({ isHidden: z.boolean() });
export type StoredMeal = z.infer<typeof storedMealSchema>;
const storedMealsSchema = storedMealSchema.array();

/** Fallback if localStorage is blocked: changes still work until the tab is closed */
let memoryMeals: StoredMeal[] | null = null;

function sampleMeals(): StoredMeal[] {
  return MOCK_MEALS.map((meal) => ({ ...meal, isHidden: false }));
}

/** Every meal, hidden ones included (admin view). Invalid or missing saved data means "sample menu". */
export function loadMockMeals(): StoredMeal[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = storedMealsSchema.safeParse(JSON.parse(raw));
      if (parsed.success) return parsed.data;
    }
  } catch {
    // storage blocked, or the text was not valid JSON: fall through
  }
  return memoryMeals ?? sampleMeals();
}

export function saveMockMeals(meals: StoredMeal[]): void {
  memoryMeals = meals;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(meals));
  } catch {
    // Storage full or blocked: the in-memory copy above still works for this visit.
  }
}

/** Back to the sample menu */
export function resetMockMenu(): void {
  memoryMeals = null;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // nothing to do
  }
}

/**
 * The meals CUSTOMERS may see and order: hidden meals are left out, and the hidden flag is removed.
 * Menu, meal page, checkout and reorder all read the menu through this one function.
 */
export function getVisibleMockMeals(): Meal[] {
  return loadMockMeals()
    .filter((meal) => !meal.isHidden)
    .map((meal) => mealSchema.parse(meal)); // parse drops the isHidden key
}

/** Keeps meals grouped by category (in the category order). Meals inside a category keep their order. */
export function sortMealsByCategory<T extends { categoryId: string }>(meals: readonly T[]): T[] {
  const rank = (meal: T) =>
    MOCK_CATEGORIES.find((category) => category.id === meal.categoryId)?.sortOrder ?? 999;
  return [...meals].sort((a, b) => rank(a) - rank(b));
}
