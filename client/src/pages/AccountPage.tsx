import { Link } from 'react-router';
import { getErrorMessage } from '../api/errors';
import { Container } from '../components/layout/Container';
import { buttonStyles } from '../components/ui/button-styles';
import { ErrorState } from '../components/ui/ErrorState';
import { Skeleton } from '../components/ui/Skeleton';
import { useAuth } from '../features/auth/useAuth';
import { PointsActivity } from '../features/loyalty/PointsActivity';
import { PointsCard } from '../features/loyalty/PointsCard';
import { useLoyalty } from '../features/loyalty/useLoyalty';
import { usePageTitle } from '../lib/use-page-title';

export function AccountPage() {
  usePageTitle('My account');
  const { user } = useAuth();
  const loyalty = useLoyalty();

  return (
    <Container className="py-10 sm:py-14">
      <div className="mx-auto max-w-2xl space-y-8">
        <header className="space-y-1">
          <h1 className="text-3xl font-extrabold">My account</h1>
          {user ? (
            <div className="break-words text-muted-foreground">
              <p>
                {user.fullName} · {user.email}
              </p>
              {/* The number the checkout fills in for you (you can change it per order there) */}
              <p className="text-sm">Phone: {user.phone}</p>
            </div>
          ) : null}
        </header>

        {loyalty.isError ? (
          <ErrorState
            message={getErrorMessage(loyalty.error)}
            onRetry={() => void loyalty.refetch()}
          />
        ) : !loyalty.data ? (
          <div aria-busy="true" className="space-y-4">
            <p role="status" className="sr-only">
              Loading your points
            </p>
            <Skeleton className="h-52 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : (
          <>
            <PointsCard summary={loyalty.data} />

            <section aria-labelledby="points-activity-heading" className="space-y-3">
              <h2 id="points-activity-heading" className="text-lg font-bold">
                Points history
              </h2>
              <PointsActivity entries={loyalty.data.entries} />
            </section>
          </>
        )}

        <div className="flex flex-wrap gap-3">
          <Link to="/orders" className={buttonStyles({ variant: 'secondary' })}>
            My orders
          </Link>
          <Link to="/menu" className={buttonStyles()}>
            Browse the menu
          </Link>
        </div>
      </div>
    </Container>
  );
}
