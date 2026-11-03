import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getCategories, getMeals } from '../../api/menu';
import type { MealFilters } from '../../api/menu';

/** Query keys in one place so cache updates later can never mistype them */
export const menuKeys = {
  categories: ['categories'] as const,
  meals: (filters: MealFilters) => ['meals', filters] as const,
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
