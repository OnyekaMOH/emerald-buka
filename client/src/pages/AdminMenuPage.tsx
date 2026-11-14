import { Pencil, Plus, SearchX } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { AdminMeal } from '../api/admin-menu-types';
import { Container } from '../components/layout/Container';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { buttonStyles } from '../components/ui/button-styles';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Skeleton } from '../components/ui/Skeleton';
import { Switch } from '../components/ui/Switch';
import { adminErrorText } from '../features/admin/admin-errors';
import { inputClass } from '../features/admin/form-styles';
import { MealThumb } from '../features/admin/MealThumb';
import { USE_REAL_API } from '../api/api-mode';
import { useAdminMeals, useResetMenu, useSetMealSwitches } from '../features/admin/useAdminMenu';
import { useCategories } from '../features/menu/useMenu';
import { cn } from '../lib/cn';
import { formatNaira } from '../lib/format';
import { usePageTitle } from '../lib/use-page-title';

type StatusFilter = 'all' | 'soldOut' | 'hidden';

interface MealRowProps {
  meal: AdminMeal;
  categoryName: string | undefined;
  /** True while a switch for THIS meal is being saved */
  pending: boolean;
  onChange: (switches: { isAvailable?: boolean; isHidden?: boolean }) => void;
}

function MealRow({ meal, categoryName, pending, onChange }: MealRowProps) {
  return (
    <li
      className={cn(
        'flex flex-wrap items-center gap-4 rounded-2xl border bg-card p-4',
        meal.isHidden && 'opacity-70',
      )}
    >
      <MealThumb src={meal.imageUrl} />

      <div className="min-w-0 flex-1 basis-48 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-bold">{meal.name}</p>
          {!meal.isAvailable ? <Badge>Sold out</Badge> : null}
          {meal.isHidden ? <Badge>Hidden</Badge> : null}
        </div>
        <p className="text-sm text-muted-foreground">
          {categoryName ?? 'Unknown category'} · {formatNaira(meal.price)}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <div className="flex items-center gap-2">
          <Switch
            label={`In stock: ${meal.name}`}
            checked={meal.isAvailable}
            disabled={pending}
            onChange={(next) => onChange({ isAvailable: next })}
          />
          <span aria-hidden="true" className="text-sm">
            In stock
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Switch
            label={`On the menu: ${meal.name}`}
            checked={!meal.isHidden}
            disabled={pending}
            onChange={(next) => onChange({ isHidden: !next })}
          />
          <span aria-hidden="true" className="text-sm">
            On the menu
          </span>
        </div>
      </div>

      <Link
        to={`/admin/menu/${meal.id}/edit`}
        aria-label={`Edit ${meal.name}`}
        className={buttonStyles({ variant: 'secondary', size: 'sm' })}
      >
        <Pencil className="size-4" aria-hidden="true" />
        Edit
      </Link>
    </li>
  );
}

export function AdminMenuPage() {
  usePageTitle('Menu manager');
  const mealsQuery = useAdminMeals();
  const categoriesQuery = useCategories();
  const switches = useSetMealSwitches();
  const reset = useResetMenu();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [confirmingReset, setConfirmingReset] = useState(false);

  const meals = mealsQuery.data;
  const categories = categoriesQuery.data;

  const categoryNames = useMemo(
    () =>
      new Map<string, string>(categories?.map((category) => [category.id, category.name] as const)),
    [categories],
  );

  const shown = useMemo(() => {
    if (!meals) return [];
    const needle = search.trim().toLowerCase();
    return meals.filter((meal) => {
      if (categoryFilter !== 'all' && meal.categoryId !== categoryFilter) return false;
      if (needle !== '' && !meal.name.toLowerCase().includes(needle)) return false;
      if (statusFilter === 'soldOut' && meal.isAvailable) return false;
      if (statusFilter === 'hidden' && !meal.isHidden) return false;
      return true;
    });
  }, [meals, search, categoryFilter, statusFilter]);

  const clearFilters = () => {
    setSearch('');
    setCategoryFilter('all');
    setStatusFilter('all');
  };

  const filtersActive = search !== '' || categoryFilter !== 'all' || statusFilter !== 'all';
  const pendingId = switches.isPending ? switches.variables.id : undefined;

  let summary = '';
  if (meals) {
    const soldOut = meals.filter((meal) => !meal.isAvailable).length;
    const hidden = meals.filter((meal) => meal.isHidden).length;
    summary = `${meals.length} ${meals.length === 1 ? 'meal' : 'meals'} · ${soldOut} sold out · ${hidden} hidden`;
  }

  let content: ReactNode;
  if (mealsQuery.isError) {
    content = (
      <ErrorState
        message={adminErrorText(mealsQuery.error)}
        onRetry={() => void mealsQuery.refetch()}
      />
    );
  } else if (!meals) {
    content = (
      <ul aria-busy="true" className="space-y-3">
        {Array.from({ length: 5 }, (_, index) => (
          <li key={index}>
            <Skeleton className="h-24 w-full rounded-2xl" />
          </li>
        ))}
      </ul>
    );
  } else if (meals.length === 0) {
    content = (
      <EmptyState
        icon={Plus}
        title="No meals yet"
        description="Add your first meal to start building the menu."
      >
        <Link to="/admin/menu/new" className={buttonStyles()}>
          Add a meal
        </Link>
      </EmptyState>
    );
  } else if (shown.length === 0) {
    content = (
      <EmptyState
        icon={SearchX}
        title="No meals match"
        description="Try a different search, or switch the filters off."
      >
        <Button onClick={clearFilters}>Clear filters</Button>
      </EmptyState>
    );
  } else {
    content = (
      <ul className="space-y-3">
        {shown.map((meal) => (
          <MealRow
            key={meal.id}
            meal={meal}
            categoryName={categoryNames.get(meal.categoryId)}
            pending={pendingId === meal.id}
            onChange={(change) => switches.mutate({ id: meal.id, switches: change })}
          />
        ))}
      </ul>
    );
  }

  return (
    <Container className="py-10 sm:py-14">
      <div className="space-y-8">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-3xl font-extrabold">Menu manager</h1>
            <p aria-live="polite" className="text-sm text-muted-foreground">
              {summary}
            </p>
          </div>
          <Link to="/admin/menu/new" className={buttonStyles()}>
            <Plus className="size-4" aria-hidden="true" />
            Add a meal
          </Link>
        </header>

        <div role="search" aria-label="Filter meals" className="flex flex-col gap-3 sm:flex-row">
          <div className="flex-1">
            <label htmlFor="admin-meal-search" className="sr-only">
              Search meals by name
            </label>
            <input
              id="admin-meal-search"
              type="search"
              value={search}
              maxLength={60}
              autoComplete="off"
              placeholder="Search meals"
              onChange={(event) => setSearch(event.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="admin-category-filter" className="sr-only">
              Category
            </label>
            <select
              id="admin-category-filter"
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
              className={cn(inputClass, 'sm:w-48')}
            >
              <option value="all">All categories</option>
              {categories?.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="admin-status-filter" className="sr-only">
              Status
            </label>
            <select
              id="admin-status-filter"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
              className={cn(inputClass, 'sm:w-44')}
            >
              <option value="all">Any status</option>
              <option value="soldOut">Sold out</option>
              <option value="hidden">Hidden</option>
            </select>
          </div>
          {filtersActive ? (
            <Button variant="ghost" onClick={clearFilters}>
              Clear
            </Button>
          ) : null}
        </div>

        {switches.isError ? (
          <p role="alert" className="text-sm font-medium text-destructive">
            {adminErrorText(switches.error)}
          </p>
        ) : null}

        {content}

        {/* The sample-menu reset only exists in demo mode: the real menu lives in the database */}
        {USE_REAL_API ? null : (
          <section
            aria-labelledby="demo-data-heading"
            className="space-y-3 rounded-2xl border border-dashed p-5"
          >
            <h2 id="demo-data-heading" className="text-base font-bold">
              Demo data
            </h2>
            <p className="text-sm text-muted-foreground">
              Changes made here are saved in this browser only (a stand-in for the database). Reset
              puts back the sample meals from <code>shared/src/placeholder-menu.ts</code>. Use it
              after editing that file.
            </p>
            {confirmingReset ? (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-semibold">
                  Reset the menu? Your changes here will be lost.
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  loading={reset.isPending}
                  onClick={() =>
                    reset.mutate(undefined, { onSettled: () => setConfirmingReset(false) })
                  }
                >
                  Yes, reset
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirmingReset(false)}>
                  Cancel
                </Button>
              </div>
            ) : (
              <Button size="sm" variant="secondary" onClick={() => setConfirmingReset(true)}>
                Reset to sample menu
              </Button>
            )}
            {reset.isError ? (
              <p role="alert" className="text-sm font-medium text-destructive">
                {adminErrorText(reset.error)}
              </p>
            ) : null}
            {reset.isSuccess ? (
              <p role="status" className="text-sm text-muted-foreground">
                The sample menu is back.
              </p>
            ) : null}
          </section>
        )}
      </div>
    </Container>
  );
}
