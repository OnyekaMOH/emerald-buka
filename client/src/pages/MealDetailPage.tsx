import { ArrowLeft, Flame, Leaf, SearchX } from 'lucide-react';
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { getErrorMessage } from '../api/errors';
import { MealNotFoundError } from '../api/menu';
import { Container } from '../components/layout/Container';
import { Badge } from '../components/ui/Badge';
import { buttonStyles } from '../components/ui/button-styles';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Skeleton } from '../components/ui/Skeleton';
import { MealCustomiser } from '../features/menu/MealCustomiser';
import { MealImage } from '../features/menu/MealImage';
import { RelatedMeals } from '../features/menu/RelatedMeals';
import { useCategories, useMeal } from '../features/menu/useMenu';
import { formatNaira } from '../lib/format';

export function MealDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const mealQuery = useMeal(slug);
  const categoriesQuery = useCategories();
  const meal = mealQuery.data;
  const categoryName = categoriesQuery.data?.find(
    (category) => category.id === meal?.categoryId,
  )?.name;

  // Put the meal's name in the browser tab, and restore the old title when leaving the page
  useEffect(() => {
    if (!meal) return;
    const previousTitle = document.title;
    document.title = `${meal.name} | Emerald Buka`;
    return () => {
      document.title = previousTitle;
    };
  }, [meal]);

  // "default" means this page was the first one opened, so there is nowhere to go back to
  const goBack = () => {
    if (location.key !== 'default') navigate(-1);
    else navigate('/menu');
  };

  let content: ReactNode;

  if (mealQuery.isError) {
    content =
      mealQuery.error instanceof MealNotFoundError ? (
        <EmptyState
          icon={SearchX}
          title="We could not find that meal"
          description="It may have been removed, or the link may be wrong."
        >
          <Link to="/menu" className={buttonStyles()}>
            Back to the menu
          </Link>
        </EmptyState>
      ) : (
        <ErrorState
          message={getErrorMessage(mealQuery.error)}
          onRetry={() => void mealQuery.refetch()}
        />
      );
  } else if (!meal) {
    content = (
      <div aria-busy="true" className="grid gap-8 lg:grid-cols-2 lg:gap-12">
        <p role="status" className="sr-only">
          Loading meal
        </p>
        <Skeleton className="aspect-[4/3] w-full rounded-2xl" />
        <div className="space-y-4">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-10 w-3/4" />
          <Skeleton className="h-8 w-28" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      </div>
    );
  } else {
    const hasBadges = meal.isSpicy || meal.isVegetarian || !meal.isAvailable;

    content = (
      <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <div className="aspect-[4/3] overflow-hidden rounded-2xl border bg-muted shadow-soft">
            <MealImage
              src={meal.imageUrl}
              alt={meal.name}
              fixHint={`mocks/images.ts: add MEAL_IMAGES['${meal.slug}']`}
            />
          </div>
        </div>

        <div className="space-y-8">
          <header className="space-y-3">
            {categoryName ? (
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {categoryName}
              </p>
            ) : null}
            <h1 className="text-3xl font-extrabold sm:text-4xl">{meal.name}</h1>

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
              </ul>
            ) : null}

            <p className="font-display text-3xl font-extrabold text-primary">
              {formatNaira(meal.price)}
            </p>
            <p className="text-muted-foreground">{meal.description}</p>
          </header>

          {/* key: a different meal gets a fresh customiser (no ticks or quantity carried over) */}
          <MealCustomiser key={meal.id} meal={meal} />
        </div>
      </div>
    );
  }

  return (
    <Container className="space-y-12 py-8 sm:py-10">
      <div className="space-y-6">
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center gap-2 rounded-xl px-2 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to menu
        </button>
        {content}
      </div>

      {meal ? <RelatedMeals meal={meal} categoryName={categoryName} /> : null}
    </Container>
  );
}
