import { ClipboardList } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { getErrorMessage } from '../api/errors';
import { Container } from '../components/layout/Container';
import { Badge } from '../components/ui/Badge';
import { buttonStyles } from '../components/ui/button-styles';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Skeleton } from '../components/ui/Skeleton';
import { AdminStatusControls } from '../features/orders/AdminStatusControls';
import { OrderStatusBadge } from '../features/orders/OrderStatusBadge';
import { useAllOrders } from '../features/orders/useOrders';
import { formatNaira } from '../lib/format';
import { formatDateTime } from '../lib/format-date';
import { isFinalStatus } from '../lib/order-status';
import { usePageTitle } from '../lib/use-page-title';

/**
 * The restaurant team's order screen (the first piece of the Step 9 dashboard).
 * It is reached only through the ADMIN guard in the router, and the server must check the role again.
 */
export function AdminOrdersPage() {
  usePageTitle('Admin: orders');
  const query = useAllOrders();
  const [showFinished, setShowFinished] = useState(false);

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
        <div aria-busy="true" className="mx-auto max-w-3xl space-y-4">
          <p role="status" className="sr-only">
            Loading orders
          </p>
          <Skeleton className="h-10 w-1/2" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      </Container>
    );
  }

  const orders = showFinished
    ? query.data
    : query.data.filter((order) => !isFinalStatus(order.status));

  return (
    <Container className="py-10 sm:py-14">
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="space-y-2">
          <Badge tone="accent">Restaurant team</Badge>
          <h1 className="text-3xl font-extrabold">Orders</h1>
          <p className="text-muted-foreground">
            New orders appear here by themselves. Move each order along as the kitchen works on it.
          </p>
        </header>

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={showFinished}
            onChange={(event) => setShowFinished(event.target.checked)}
            className="size-4 accent-primary"
          />
          Also show completed and cancelled orders
        </label>

        {orders.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title={showFinished ? 'No orders yet' : 'No orders waiting'}
            description="New orders will appear here as soon as customers place them."
          >
            <Link to="/" className={buttonStyles({ variant: 'secondary' })}>
              Back to home
            </Link>
          </EmptyState>
        ) : (
          <ul className="space-y-4">
            {orders.map((order) => (
              <li key={order.orderNumber}>
                <Card className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/orders/${order.orderNumber}`}
                          className="font-display text-lg font-extrabold hover:underline"
                        >
                          {order.orderNumber}
                        </Link>
                        <OrderStatusBadge status={order.status} />
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {order.fullName}
                        {order.phone ? ` · ${order.phone}` : ''} · {formatDateTime(order.placedAt)}
                      </p>
                    </div>
                    <p className="font-semibold text-primary">{formatNaira(order.total)}</p>
                  </div>

                  <div className="space-y-1 text-sm">
                    <p>{order.items.map((item) => `${item.quantity} × ${item.name}`).join(', ')}</p>
                    <p className="break-words text-muted-foreground">
                      {order.fulfillment === 'DELIVERY'
                        ? `Rider delivery to ${order.address}`
                        : 'Pickup'}
                    </p>
                    {order.status === 'CANCELLED' && order.cancelReason ? (
                      <p className="break-words text-muted-foreground">
                        Cancelled: {order.cancelReason}
                      </p>
                    ) : null}
                  </div>

                  <div className="border-t pt-4">
                    <AdminStatusControls order={order} />
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Container>
  );
}
