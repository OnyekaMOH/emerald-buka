import { Receipt } from 'lucide-react';
import { Link } from 'react-router';
import { getErrorMessage } from '../api/errors';
import { Container } from '../components/layout/Container';
import { buttonStyles } from '../components/ui/button-styles';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Skeleton } from '../components/ui/Skeleton';
import { OrderSummaryCard } from '../features/orders/OrderSummaryCard';
import { useMyOrders } from '../features/orders/useOrders';
import { isFinalStatus } from '../lib/order-status';
import { usePageTitle } from '../lib/use-page-title';

export function OrdersPage() {
  usePageTitle('My orders');
  const query = useMyOrders();

  if (query.isError) {
    return (
      <Container className="py-12 sm:py-16">
        <ErrorState message={getErrorMessage(query.error)} onRetry={() => void query.refetch()} />
      </Container>
    );
  }

  if (!query.data) {
    return (
      <Container className="py-10 sm:py-14">
        <div aria-busy="true" className="mx-auto max-w-2xl space-y-4">
          <p role="status" className="sr-only">
            Loading your orders
          </p>
          <Skeleton className="h-10 w-1/2" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      </Container>
    );
  }

  const orders = query.data;
  const inProgress = orders.filter((order) => !isFinalStatus(order.status));
  const past = orders.filter((order) => isFinalStatus(order.status));

  if (orders.length === 0) {
    return (
      <Container className="py-12 sm:py-16">
        <EmptyState
          icon={Receipt}
          title="No orders yet"
          description="When you place an order, you can follow it here."
        >
          <Link to="/menu" className={buttonStyles()}>
            Browse the menu
          </Link>
        </EmptyState>
      </Container>
    );
  }

  return (
    <Container className="py-10 sm:py-14">
      <div className="mx-auto max-w-2xl space-y-8">
        <header className="space-y-1">
          <h1 className="text-3xl font-extrabold">My orders</h1>
          <p className="text-muted-foreground">Open an order to follow it step by step.</p>
        </header>

        {inProgress.length > 0 ? (
          <section aria-labelledby="in-progress-heading" className="space-y-3">
            <h2 id="in-progress-heading" className="text-lg font-bold">
              In progress
            </h2>
            <ul className="space-y-3">
              {inProgress.map((order) => (
                <li key={order.orderNumber}>
                  <OrderSummaryCard order={order} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {past.length > 0 ? (
          <section aria-labelledby="past-heading" className="space-y-3">
            <h2 id="past-heading" className="text-lg font-bold">
              Past orders
            </h2>
            <ul className="space-y-3">
              {past.map((order) => (
                <li key={order.orderNumber}>
                  <OrderSummaryCard order={order} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </Container>
  );
}
