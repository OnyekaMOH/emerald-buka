import type { Meal } from '@buka/shared';

/** Most extras one meal may have. Same limit as the order rule (an order line holds at most 10). */
export const MAX_ADD_ONS_PER_MEAL = 10;

/** A meal as the restaurant team sees it: what customers see, plus whether it is hidden from the menu */
export interface AdminMeal extends Meal {
  isHidden: boolean;
}

/** Everything the meal form can change */
export interface MealFields {
  categoryId: string;
  name: string;
  description: string;
  price: number;
  /** Empty text means "no photo yet" */
  imageUrl: string;
  isSpicy: boolean;
  isVegetarian: boolean;
  isAvailable: boolean;
  isHidden: boolean;
}

export interface AddOnFields {
  name: string;
  price: number;
  isAvailable: boolean;
}

/** The two quick switches in the meal list */
export interface MealSwitches {
  isAvailable?: boolean;
  isHidden?: boolean;
}
