import type { MealFilters } from '../../api/menu';

/** Filters as the page sees them (the category is the URL-friendly slug) */
export interface MenuUrlFilters {
  category?: string | undefined;
  q: string;
  maxPrice?: number | undefined;
  spicy: boolean;
  vegetarian: boolean;
  availableOnly: boolean;
}

export const EMPTY_FILTERS: MenuUrlFilters = {
  category: undefined,
  q: '',
  maxPrice: undefined,
  spicy: false,
  vegetarian: false,
  availableOnly: false,
};

/** The only price limits the dropdown offers (naira). Anything else in the URL is ignored. */
export const PRICE_LIMITS: readonly number[] = [1000, 2500, 3500];

/** URL -> filters. The address bar is untrusted: accept only known, bounded shapes. */
export function parseMenuFilters(params: URLSearchParams): MenuUrlFilters {
  const category = params.get('category') ?? '';
  const maxPrice = Number(params.get('maxPrice'));

  return {
    category: /^[a-z0-9-]{1,40}$/.test(category) ? category : undefined,
    q: (params.get('q') ?? '').trim().slice(0, 60),
    maxPrice: PRICE_LIMITS.includes(maxPrice) ? maxPrice : undefined,
    spicy: params.get('spicy') === '1',
    vegetarian: params.get('vegetarian') === '1',
    availableOnly: params.get('availableOnly') === '1',
  };
}

/** filters -> URL. Empty values are left out so the address stays short. */
export function toSearchParams(filters: MenuUrlFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.category) params.set('category', filters.category);
  if (filters.q) params.set('q', filters.q);
  if (filters.maxPrice) params.set('maxPrice', String(filters.maxPrice));
  if (filters.spicy) params.set('spicy', '1');
  if (filters.vegetarian) params.set('vegetarian', '1');
  if (filters.availableOnly) params.set('availableOnly', '1');
  return params;
}

/** page filters -> the filters the API function understands */
export function toApiFilters(filters: MenuUrlFilters, categoryId: string | undefined): MealFilters {
  return {
    categoryId,
    q: filters.q || undefined,
    maxPrice: filters.maxPrice,
    spicy: filters.spicy || undefined,
    vegetarian: filters.vegetarian || undefined,
    availableOnly: filters.availableOnly || undefined,
  };
}

/** How many filters (not counting the category tab) are switched on */
export function countActiveFilters(filters: MenuUrlFilters): number {
  return [
    filters.q !== '',
    filters.maxPrice !== undefined,
    filters.spicy,
    filters.vegetarian,
    filters.availableOnly,
  ].filter(Boolean).length;
}
