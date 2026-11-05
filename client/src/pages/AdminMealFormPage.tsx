import { ArrowLeft, Check, SearchX } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { MealNotFoundError } from '../api/menu';
import { Container } from '../components/layout/Container';
import { buttonStyles } from '../components/ui/button-styles';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Skeleton } from '../components/ui/Skeleton';
import { adminErrorText } from '../features/admin/admin-errors';
import { AddOnManager } from '../features/admin/AddOnManager';
import { MealForm } from '../features/admin/MealForm';
import {
  emptyMealFormValues,
  formValuesToFields,
  mealToFormValues,
} from '../features/admin/meal-form-schema';
import type { MealFormValues } from '../features/admin/meal-form-schema';
import { useAdminMeal, useCreateMeal, useUpdateMeal } from '../features/admin/useAdminMenu';
import { useCategories } from '../features/menu/useMenu';
import { usePageTitle } from '../lib/use-page-title';

/** One page for BOTH "Add a meal" (/admin/menu/new) and "Edit a meal" (/admin/menu/:mealId/edit) */
export function AdminMealFormPage() {
  const { mealId } = useParams();
  const isEdit = mealId !== undefined;
  usePageTitle(isEdit ? 'Edit meal' : 'Add a meal');

  const navigate = useNavigate();
  const location = useLocation();
  const categories = useCategories();
  const mealQuery = useAdminMeal(mealId);
  const create = useCreateMeal();
  const update = useUpdateMeal();

  // After "Add a meal" we land on the edit page with a small note (so extras can be added next)
  const justCreated = (location.state as { created?: boolean } | null)?.created === true;
  const meal = mealQuery.data;

  const save = (values: MealFormValues) => {
    const fields = formValuesToFields(values);
    if (mealId !== undefined) {
      update.mutate({ id: mealId, fields });
    } else {
      create.mutate(fields, {
        onSuccess: (created) => {
          void navigate(`/admin/menu/${created.id}/edit`, {
            replace: true,
            state: { created: true },
          });
        },
      });
    }
  };

  const saveError = create.error ?? update.error;
  let body: ReactNode;

  if (categories.isError) {
    body = (
      <ErrorState
        message={adminErrorText(categories.error)}
        onRetry={() => void categories.refetch()}
      />
    );
  } else if (isEdit && mealQuery.isError) {
    body =
      mealQuery.error instanceof MealNotFoundError ? (
        <EmptyState
          icon={SearchX}
          title="We could not find that meal"
          description="It may not exist, or the link may be wrong."
        >
          <Link to="/admin/menu" className={buttonStyles()}>
            Back to the menu manager
          </Link>
        </EmptyState>
      ) : (
        <ErrorState
          message={adminErrorText(mealQuery.error)}
          onRetry={() => void mealQuery.refetch()}
        />
      );
  } else if (!categories.data || (isEdit && !meal)) {
    body = (
      <div aria-busy="true" className="space-y-4">
        <p role="status" className="sr-only">
          Loading
        </p>
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-11 w-full" />
      </div>
    );
  } else {
    body = (
      <div className="space-y-10">
        {justCreated ? (
          <div
            role="status"
            className="flex gap-3 rounded-xl border border-primary/40 bg-primary/10 p-4 text-sm"
          >
            <Check className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            <p>Meal created. You can add extras to it below.</p>
          </div>
        ) : null}

        <MealForm
          key={meal?.id ?? 'new'}
          categories={categories.data}
          defaultValues={meal ? mealToFormValues(meal) : emptyMealFormValues}
          submitLabel={isEdit ? 'Save changes' : 'Add meal'}
          saving={create.isPending || update.isPending}
          onSubmit={save}
        />

        {saveError ? (
          <p role="alert" className="text-sm font-medium text-destructive">
            {adminErrorText(saveError)}
          </p>
        ) : null}
        {update.isSuccess ? (
          <p role="status" className="text-sm font-medium text-primary">
            Saved.
          </p>
        ) : null}

        {meal ? <AddOnManager meal={meal} /> : null}
      </div>
    );
  }

  return (
    <Container className="py-10 sm:py-14">
      <div className="mx-auto max-w-2xl space-y-8">
        <div className="space-y-4">
          <Link
            to="/admin/menu"
            className="inline-flex items-center gap-2 rounded-xl px-2 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to the menu manager
          </Link>

          <header className="space-y-1">
            <h1 className="text-3xl font-extrabold">{isEdit ? 'Edit meal' : 'Add a meal'}</h1>
            {meal ? (
              <p className="text-sm text-muted-foreground">
                {meal.name} ·{' '}
                {meal.isHidden ? (
                  'hidden from the customer menu'
                ) : (
                  <Link
                    to={`/menu/${meal.slug}`}
                    className="font-semibold text-primary hover:underline"
                  >
                    View on the customer menu
                  </Link>
                )}
              </p>
            ) : null}
          </header>
        </div>

        {body}
      </div>
    </Container>
  );
}
