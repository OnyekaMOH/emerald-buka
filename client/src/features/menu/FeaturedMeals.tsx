import { UtensilsCrossed } from 'lucide-react';
import { Link } from 'react-router';
import type { Meal } from '@buka/shared';
import { getErrorMessage } from '../../api/errors';
import { Container } from '../../components/layout/Container';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { MealCard } from './MealCard';
import { MealCardSkeleton } from './MealCardSkeleton';
import { useMeals } from './useMenu';

const HOW_MANY = 4;

/** Up to four meals, preferring a different category each, so the home page shows variety. */
function pickFeatured(meals: Meal[]): Meal[] {
  const picked: Meal[] = [];
  const seenCategories = new Set<string>();

  for (const meal of meals) {
    if (picked.length === HOW_MANY) break;
    if (seenCategories.has(meal.categoryId)) continue;
    seenCategories.add(meal.categoryId);
    picked.push(meal);
  }
  for (const meal of meals) {
    if (picked.length === HOW_MANY) break;
    if (!picked.includes(meal)) picked.push(meal);
  }
  return picked;
}

/** The "Popular right now" strip on the home page. Real menu data: it follows the admin's changes. */
export function FeaturedMeals() {
  // availableOnly: a sold-out meal is never promoted on the front page
  const query = useMeals({ availableOnly: true });

  return (
    <section aria-labelledby="featured-heading" className="py-14 sm:py-20">
      <Container className="space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-2">
            <h2 id="featured-heading" className="text-3xl font-extrabold sm:text-4xl">
              Popular right now
            </h2>
            <p className="text-muted-foreground">A taste of what is on the menu today.</p>
          </div>
          <Link
            to="/menu"
            className="inline-flex h-11 items-center text-sm font-semibold text-primary underline-offset-4 hover:underline"
          >
            See the full menu
          </Link>
        </div>

        {query.isError ? (
          <ErrorState message={getErrorMessage(query.error)} onRetry={() => void query.refetch()} />
        ) : query.data === undefined ? (
          <div aria-busy="true" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <p role="status" className="sr-only">
              Loading meals
            </p>
            {Array.from({ length: HOW_MANY }, (_, index) => (
              <MealCardSkeleton key={index} />
            ))}
          </div>
        ) : query.data.length === 0 ? (
          <EmptyState
            icon={UtensilsCrossed}
            title="The menu is being updated"
            description="Please check back in a little while."
          />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {pickFeatured(query.data).map((meal) => (
              <li key={meal.id}>
                <MealCard meal={meal} />
              </li>
            ))}
          </ul>
        )}
      </Container>
    </section>
  );
}
