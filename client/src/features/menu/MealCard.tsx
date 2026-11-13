import { ArrowUpRight, Flame, Leaf } from 'lucide-react';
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
        'relative flex h-full flex-col overflow-hidden rounded-2xl border bg-card text-card-foreground shadow-soft transition-[box-shadow,border-color] duration-200 hover:border-input hover:shadow-lift',
        // show a focus ring around the whole card when the link is focused by keyboard
        'has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring',
        // the name of the tailwind group: lets the photo react when the card is hovered
        'group',
      )}
    >
      <div
        className={cn(
          'aspect-[4/3] w-full overflow-hidden bg-muted transition-transform duration-300 ease-out group-hover:scale-[1.03]',
          // Sold out: the photo is greyed, the text stays fully readable
          !meal.isAvailable && 'opacity-60 grayscale',
        )}
      >
        <MealImage
          src={meal.imageUrl}
          alt={meal.name}
          fixHint={`mocks/images.ts: add MEAL_IMAGES['${meal.slug}']`}
        />
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        {categoryName ? (
          <p className="text-xs font-semibold text-muted-foreground">{categoryName}</p>
        ) : null}

        <h3 className="text-lg font-bold leading-snug">
          {/* The ::after layer stretches this ONE link over the whole card (big tap target) */}
          <Link
            to={`/menu/${meal.slug}`}
            className="outline-none after:absolute after:inset-0 after:content-['']"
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

        <div className="mt-auto flex items-end justify-between gap-3 pt-1">
          <p className="font-display text-xl font-extrabold tabular-nums text-primary">
            {formatNaira(meal.price)}
          </p>
          <span
            aria-hidden="true"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground"
          >
            <ArrowUpRight className="size-4" />
          </span>
        </div>
      </div>
    </article>
  );
}
