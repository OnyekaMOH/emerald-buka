import { Link } from 'react-router';
import { formatNaira } from '../../lib/format';
import { useMeals } from './useMenu';

const HOW_MANY = 5;

/**
 * The home page's opening picture: a buka-style price board, written from the LIVE menu.
 * Every line is a real meal with its real price, and each one links to that meal.
 * (It uses the same request as "Popular right now", so the menu is only fetched once.)
 */
export function MenuBoard() {
  const query = useMeals({ availableOnly: true });
  const meals = query.data?.slice(0, HOW_MANY);

  return (
    <section
      aria-labelledby="board-heading"
      className="relative rounded-3xl bg-board p-6 text-board-foreground shadow-lift ring-1 ring-white/10 sm:p-8"
    >
      <div className="flex items-baseline justify-between gap-4 border-b border-white/15 pb-4">
        <h2 id="board-heading" className="text-2xl font-extrabold sm:text-3xl">
          On the fire today
        </h2>
        <p className="hidden shrink-0 text-sm text-board-muted sm:block">Prices in naira</p>
      </div>

      {meals === undefined ? (
        query.isError ? (
          <p className="py-8 text-board-muted">
            The board could not load just now. The full menu is one tap away.
          </p>
        ) : (
          <div aria-busy="true" className="space-y-5 py-6">
            <p role="status" className="sr-only">
              Loading today's meals
            </p>
            {Array.from({ length: HOW_MANY }, (_, index) => (
              <div
                key={index}
                aria-hidden="true"
                className="h-5 animate-pulse rounded-md bg-white/10"
              />
            ))}
          </div>
        )
      ) : meals.length === 0 ? (
        <p className="py-8 text-board-muted">The kitchen is updating the menu. Check back soon.</p>
      ) : (
        <ul className="divide-y divide-white/10">
          {meals.map((meal) => (
            <li key={meal.id}>
              <Link
                to={`/menu/${meal.slug}`}
                className="group -mx-2 flex min-h-12 items-baseline gap-3 rounded-lg px-2 py-3 outline-offset-0 transition-colors hover:bg-white/5"
              >
                <span className="min-w-0 font-display text-lg font-bold leading-snug underline-offset-4 group-hover:underline">
                  {meal.name}
                </span>
                {/* The dotted line that runs from the name to the price, like a printed menu */}
                <span
                  aria-hidden="true"
                  className="mb-1 min-w-4 flex-1 self-end border-b-2 border-dotted border-white/25"
                />
                <span className="shrink-0 font-display text-lg font-extrabold tabular-nums text-board-price">
                  {formatNaira(meal.price)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Link
        to="/menu"
        className="mt-5 inline-flex h-11 items-center rounded-xl bg-board-foreground px-5 text-sm font-semibold text-board transition-opacity hover:opacity-90"
      >
        See the full menu
      </Link>
    </section>
  );
}
