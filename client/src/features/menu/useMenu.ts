import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { MealNotFoundError, getCategories, getMeal, getMeals } from '../../api/menu';
import type { MealFilters } from '../../api/menu';

/** Query keys in one place so cache updates later can never mistype them */
export const menuKeys = {
  categories: ['categories'] as const,
  meals: (filters: MealFilters) => ['meals', filters] as const,
  meal: (slug: string) => ['meal', slug] as const,
};

export function useCategories() {
  return useQuery({
    queryKey: menuKeys.categories,
    queryFn: getCategories,
    staleTime: 5 * 60_000, // categories rarely change: fresh for 5 minutes
  });
}

export function useMeals(filters: MealFilters, enabled = true) {
  return useQuery({
    queryKey: menuKeys.meals(filters),
    queryFn: () => getMeals(filters),
    placeholderData: keepPreviousData, // keep showing the old meals while new ones load
    enabled,
  });
}

export function useMeal(slug: string | undefined) {
  return useQuery({
    queryKey: menuKeys.meal(slug ?? ''),
    queryFn: () => getMeal(slug ?? ''),
    enabled: Boolean(slug),
    // "Not found" will not fix itself, so do not retry it. Real failures get one retry.
    retry: (failureCount, error) => !(error instanceof MealNotFoundError) && failureCount < 1,
  });
}
