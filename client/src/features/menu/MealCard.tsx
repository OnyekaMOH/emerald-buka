import { Flame, Leaf } from 'lucide-react';
import { Link } from 'react-router';
import type { Meal } from '@buka/shared';
import { Badge } from '../../components/ui/Badge';
import { cn } from '../../lib/cn';
import { formatNaira } from '../../lib/format';
import { MealImage } from './MealImage';

interface MealCardProps {
  meal: Meal;
  categoryName?: string | undefined;
}

export function MealCard({ meal, categoryName }: MealCardProps) {
  const hasBadges =
    meal.isSpicy || meal.isVegetarian || !meal.isAvailable || meal.addOns.length > 0;

  return (
    <article
      className={cn(
        // "relative" is needed so the stretched link below covers THIS card only
        'relative flex h-full flex-col overflow-hidden rounded-2xl border bg-card text-card-foreground shadow-soft transition-shadow hover:shadow-lg',
        // show a focus ring around the whole card when the link is focused by keyboard
        'has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring',
        !meal.isAvailable && 'opacity-75',
      )}
    >
      <div className="aspect-[4/3] w-full overflow-hidden bg-muted">
        <MealImage
          src={meal.imageUrl}
          alt={meal.name}
          fixHint={`mocks/images.ts: add MEAL_IMAGES['${meal.slug}']`}
        />
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        {categoryName ? (
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {categoryName}
          </p>
        ) : null}

        <h3 className="text-lg font-bold leading-snug">
          {/* The ::after layer stretches this ONE link over the whole card (big tap target) */}
          <Link
            to={`/menu/${meal.slug}`}
            className="after:absolute after:inset-0 after:content-['']"
          >
            {meal.name}
          </Link>
        </h3>

        <p className="line-clamp-2 text-sm text-muted-foreground">{meal.description}</p>

        {hasBadges ? (
          <ul className="flex flex-wrap gap-1.5">
            {!meal.isAvailable ? (
              <li>
                <Badge>Sold out</Badge>
              </li>
            ) : null}
            {meal.isSpicy ? (
              <li>
                <Badge tone="accent">
                  <Flame className="size-3.5" aria-hidden="true" />
                  Spicy
                </Badge>
              </li>
            ) : null}
            {meal.isVegetarian ? (
              <li>
                <Badge tone="primary">
                  <Leaf className="size-3.5" aria-hidden="true" />
                  Vegetarian
                </Badge>
              </li>
            ) : null}
            {meal.addOns.length > 0 ? (
              <li>
                <Badge>Customisable</Badge>
              </li>
            ) : null}
          </ul>
        ) : null}

        <div className="mt-auto flex items-end justify-between pt-1">
          <p className="font-display text-xl font-extrabold text-primary">
            {formatNaira(meal.price)}
          </p>
          <span aria-hidden="true" className="text-sm font-semibold text-primary">
            View meal
          </span>
        </div>
      </div>
    </article>
  );
}
