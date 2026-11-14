import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import {
  addMealAddOn,
  createMeal,
  getAdminMeal,
  getAdminMeals,
  removeMealAddOn,
  resetMenu,
  setMealSwitches,
  updateMeal,
  updateMealAddOn,
} from '../../api/admin-menu';
import type { AddOnFields, MealFields, MealSwitches } from '../../api/admin-menu-types';
import { MealNotFoundError } from '../../api/menu';

export const adminMenuKeys = {
  meals: ['admin', 'meals'] as const,
  meal: (id: string) => ['admin', 'meal', id] as const,
};

export function useAdminMeals() {
  return useQuery({ queryKey: adminMenuKeys.meals, queryFn: getAdminMeals });
}

export function useAdminMeal(id: string | undefined) {
  return useQuery({
    queryKey: adminMenuKeys.meal(id ?? ''),
    queryFn: () => getAdminMeal(id ?? ''),
    enabled: Boolean(id),
    // "Not found" will not fix itself, so do not retry it. Real failures get one retry.
    retry: (failureCount, error) => !(error instanceof MealNotFoundError) && failureCount < 1,
  });
}

/**
 * After ANY menu change, refresh the admin lists AND what customers see.
 * ['meals'] and ['meal'] are the customer menu and meal page (see useMenu.ts).
 * Returning the promise makes the button wait until the fresh data has arrived.
 */
function refreshMenu(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ['admin', 'meals'] }),
    queryClient.invalidateQueries({ queryKey: ['admin', 'meal'] }),
    queryClient.invalidateQueries({ queryKey: ['meals'] }),
    queryClient.invalidateQueries({ queryKey: ['meal'] }),
    queryClient.invalidateQueries({ queryKey: ['orders', 'dashboard'] }), // its menu numbers
  ]);
}

export function useSetMealSwitches() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; switches: MealSwitches }) =>
      setMealSwitches(input.id, input.switches),
    onSuccess: () => refreshMenu(queryClient),
  });
}

export function useCreateMeal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (fields: MealFields) => createMeal(fields),
    onSuccess: () => refreshMenu(queryClient),
  });
}

export function useUpdateMeal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; fields: MealFields }) => updateMeal(input.id, input.fields),
    onSuccess: () => refreshMenu(queryClient),
  });
}

export function useAddAddOn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { mealId: string; fields: AddOnFields }) =>
      addMealAddOn(input.mealId, input.fields),
    onSuccess: () => refreshMenu(queryClient),
  });
}

export function useUpdateAddOn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { mealId: string; addOnId: string; fields: AddOnFields }) =>
      updateMealAddOn(input.mealId, input.addOnId, input.fields),
    onSuccess: () => refreshMenu(queryClient),
  });
}

export function useRemoveAddOn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { mealId: string; addOnId: string }) =>
      removeMealAddOn(input.mealId, input.addOnId),
    onSuccess: () => refreshMenu(queryClient),
  });
}

export function useResetMenu() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => resetMenu(),
    onSuccess: () => refreshMenu(queryClient),
  });
}
