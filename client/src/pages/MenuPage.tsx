import { SearchX } from 'lucide-react';
import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { getErrorMessage } from '../api/errors';
import { Container } from '../components/layout/Container';
import { Button } from '../components/ui/Button';
import { Skeleton } from '../components/ui/Skeleton';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { CategoryTabs } from '../features/menu/CategoryTabs';
import { FilterBar } from '../features/menu/FilterBar';
import { MealCard } from '../features/menu/MealCard';
import { MealCardSkeleton } from '../features/menu/MealCardSkeleton';
import {
  EMPTY_FILTERS,
  countActiveFilters,
  parseMenuFilters,
  toApiFilters,
  toSearchParams,
} from '../features/menu/menu-filters';
import type { MenuUrlFilters } from '../features/menu/menu-filters';
import { useCategories, useMeals } from '../features/menu/useMenu';
import { cn } from '../lib/cn';

export function MenuPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => parseMenuFilters(searchParams), [searchParams]);

  // 1) Categories (also needed to turn the URL's category slug into an id)
  const categoriesQuery = useCategories();
  const categories = categoriesQuery.data;
  const selectedCategory = categories?.find((category) => category.slug === filters.category);

  // If the URL names a category, wait until the list is loaded so we know its id
  const waitingForCategories = Boolean(filters.category) && !categories && !categoriesQuery.isError;

  // 2) Meals for the current filters
  const apiFilters = useMemo(
    () => toApiFilters(filters, selectedCategory?.id),
    [filters, selectedCategory?.id],
  );
  const mealsQuery = useMeals(apiFilters, !waitingForCategories);
  const meals = mealsQuery.data;

  const categoryNames = useMemo(
    () =>
      new Map<string, string>(categories?.map((category) => [category.id, category.name] as const)),
    [categories],
  );

  // Change some filters; keep the rest. `replace` stops every keystroke adding a history entry.
  const updateFilters = (patch: Partial<MenuUrlFilters>) => {
    setSearchParams((previous) => toSearchParams({ ...parseMenuFilters(previous), ...patch }), {
      replace: true,
    });
  };

  // Clear everything except the chosen category tab
  const clearFilters = () => {
    setSearchParams(toSearchParams({ ...EMPTY_FILTERS, category: filters.category }), {
      replace: true,
    });
  };

  const activeCount = countActiveFilters(filters);

  // ---- What to show in the results area ----
  let resultText = '';
  let content: ReactNode;

  if (mealsQuery.isError && !meals) {
    content = (
      <ErrorState
        message={getErrorMessage(mealsQuery.error)}
        onRetry={() => void mealsQuery.refetch()}
      />
    );
  } else if (!meals) {
    resultText = 'Loading meals…';
    content = (
      <ul aria-busy="true" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <li key={index}>
            <MealCardSkeleton />
          </li>
        ))}
      </ul>
    );
  } else if (meals.length === 0) {
    resultText = 'No meals found';
    content = (
      <EmptyState
        icon={SearchX}
        title="No meals match your filters"
        description="Try a different search, a higher price limit, or switch some filters off."
      >
        <Button onClick={clearFilters}>Clear filters</Button>
      </EmptyState>
    );
  } else {
    resultText = `${meals.length} ${meals.length === 1 ? 'meal' : 'meals'} found`;
    content = (
      <ul
        aria-busy={mealsQuery.isPlaceholderData}
        className={cn(
          'grid gap-5 transition-opacity sm:grid-cols-2 lg:grid-cols-3',
          mealsQuery.isPlaceholderData && 'opacity-60', // dimmed while new results load
        )}
      >
        {meals.map((meal) => (
          <li key={meal.id}>
            <MealCard
              meal={meal}
              categoryName={filters.category ? undefined : categoryNames.get(meal.categoryId)}
            />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <Container className="space-y-5 py-6 sm:space-y-8 sm:py-10">
      <header className="space-y-1 sm:space-y-2">
        <h1 className="text-3xl font-extrabold sm:text-4xl">Our menu</h1>
        <p className="text-sm text-muted-foreground sm:text-base">
          Add a meal straight to your cart, or open it to choose extras.
        </p>
      </header>

      {categories ? (
        // Stays under the top bar while the meals scroll, so switching category never needs a
        // scroll back to the top. The negative margins let its background reach the screen edges.
        <div className="sticky top-16 z-30 -mx-4 bg-background/95 px-4 py-2 supports-[backdrop-filter]:bg-background/80 supports-[backdrop-filter]:backdrop-blur-lg sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
          <CategoryTabs
            categories={categories}
            activeSlug={selectedCategory?.slug}
            onSelect={(slug) => updateFilters({ category: slug })}
          />
        </div>
      ) : categoriesQuery.isError ? (
        <p className="text-sm text-muted-foreground">Categories could not be loaded.</p>
      ) : (
        <Skeleton className="h-10 w-full max-w-xl" />
      )}

      <FilterBar
        filters={filters}
        activeCount={activeCount}
        onChange={updateFilters}
        onClear={clearFilters}
      />

      {/* aria-live: screen readers hear the result count when it changes */}
      <p aria-live="polite" className="text-sm text-muted-foreground">
        {resultText}
      </p>

      {content}
    </Container>
  );
}
