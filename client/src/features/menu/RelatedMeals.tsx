import type { Meal } from '@buka/shared';
import { MealCard } from './MealCard';
import { useMeals } from './useMenu';

interface RelatedMealsProps {
  meal: Meal;
  categoryName: string | undefined;
}

export function RelatedMeals({ meal, categoryName }: RelatedMealsProps) {
  const query = useMeals({ categoryId: meal.categoryId });

  // While the new list loads, "previous data" could belong to another category. Show nothing then.
  if (query.isPlaceholderData) return null;

  const others = (query.data ?? []).filter((candidate) => candidate.id !== meal.id).slice(0, 3);
  if (others.length === 0) return null;

  return (
    <section aria-labelledby="related-heading" className="space-y-5">
      <h2 id="related-heading" className="text-2xl font-extrabold">
        {categoryName ? `More from ${categoryName}` : 'More to try'}
      </h2>
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {others.map((other) => (
          <li key={other.id}>
            <MealCard meal={other} />
          </li>
        ))}
      </ul>
    </section>
  );
}
