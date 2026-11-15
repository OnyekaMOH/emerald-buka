import { ArrowLeft, SearchX } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { getErrorMessage } from '../api/errors';
import { OrderNotFoundError } from '../api/orders';
import { Container } from '../components/layout/Container';
import { buttonStyles } from '../components/ui/button-styles';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Skeleton } from '../components/ui/Skeleton';
import { OrderStatusBadge } from '../features/orders/OrderStatusBadge';
import { OrderTimeline } from '../features/orders/OrderTimeline';
import { useOrder } from '../features/orders/useOrder';
import { formatNaira } from '../lib/format';
import { formatDateTime } from '../lib/format-date';
import { isFinalStatus, statusDescription } from '../lib/order-status';
import { statusLabel } from '../lib/status-label';
import { usePageTitle } from '../lib/use-page-title';

export function OrderTrackingPage() {
  const { orderNumber } = useParams();
  const query = useOrder(orderNumber);
  const order = query.data;

  usePageTitle(order ? `Order ${order.orderNumber}` : 'Track your order');

  if (query.isError) {
    return (
      <Container className="py-12 sm:py-16">
        {query.error instanceof OrderNotFoundError ? (
          <EmptyState
            icon={SearchX}
            title="We could not find that order"
            description="Check the order number. You can only see your own orders."
          >
            <Link to="/orders" className={buttonStyles()}>
              Back to my orders
            </Link>
          </EmptyState>
        ) : (
          <ErrorState message={getErrorMessage(query.error)} onRetry={() => void query.refetch()} />
        )}
      </Container>
    );
  }

  if (!order) {
    return (
      <Container className="py-12">
        <div aria-busy="true" className="mx-auto max-w-2xl space-y-4">
          <p role="status" className="sr-only">
            Loading your order
          </p>
          <Skeleton className="h-6 w-28" />
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      </Container>
    );
  }

  const isDelivery = order.fulfillment === 'DELIVERY';
  const isFinal = isFinalStatus(order.status);

  return (
    <Container className="py-10 sm:py-14">
      <div className="mx-auto max-w-2xl space-y-6">
        <Link
          to="/orders"
          className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          My orders
        </Link>

        <header className="space-y-2">
          <p className="text-sm font-semibold text-muted-foreground">Order number</p>
          <h1 className="font-display text-3xl font-extrabold">{order.orderNumber}</h1>
          <div className="flex flex-wrap items-center gap-3">
            <OrderStatusBadge status={order.status} />
            {!isFinal ? (
              <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                <span aria-hidden="true" className="size-2 animate-pulse rounded-full bg-primary" />
                Updating automatically
              </span>
            ) : null}
          </div>
          <p className="text-sm text-muted-foreground">
            Placed on {formatDateTime(order.placedAt)}
          </p>
        </header>

        {/* The reason is text typed by the restaurant; React shows it as plain text, never as HTML */}
        {order.status === 'CANCELLED' && order.cancelReason ? (
          <p className="break-words rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
            <span className="font-semibold">Why it was cancelled: </span>
            {order.cancelReason}
          </p>
        ) : null}

        {/* Amber, not red: the cancellation above is the bad news; this is what happens next */}
        {order.refundDue ? (
          <p className="rounded-xl border border-accent/50 bg-accent/15 p-4 text-sm">
            <span className="font-semibold">Refund due: </span>
            {formatNaira(order.total)} was paid by card for this order. The restaurant will send it
            back to the card that paid.
          </p>
        ) : null}

        {/* Screen readers hear a short message whenever the status changes */}
        <p role="status" className="sr-only">
          Order status: {statusLabel(order.status)}. {statusDescription(order.status)}
        </p>

        <section aria-label="Order progress" className="rounded-2xl border bg-card p-6">
          <OrderTimeline order={order} />
        </section>

        <section aria-label="Order details" className="space-y-6 rounded-2xl border bg-card p-6">
          <div className="rounded-xl bg-muted p-4 text-sm">
            {isDelivery ? (
              <>
                <p className="font-semibold">Rider delivery to</p>
                {/* The address is customer-typed text; React shows it as plain text, never as HTML */}
                <p className="break-words text-muted-foreground">{order.address}</p>
                {order.deliveryNote ? (
                  <p className="mt-1 break-words text-muted-foreground">
                    <span className="font-semibold text-foreground">For the rider:</span>{' '}
                    {order.deliveryNote}
                  </p>
                ) : null}
              </>
            ) : (
              <>
                <p className="font-semibold">Pickup</p>
                <p className="text-muted-foreground">
                  You will collect this order from the restaurant.
                </p>
              </>
            )}
          </div>

          <ul className="space-y-3 border-t pt-4 text-sm">
            {order.items.map((item, index) => (
              // The order never changes after it is placed, so the position is a safe key here
              <li key={`${item.name}-${index}`} className="flex justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold">
                    {item.quantity} × {item.name}
                  </p>
                  {item.addOnNames.length > 0 ? (
                    <p className="text-muted-foreground">+ {item.addOnNames.join(', ')}</p>
                  ) : null}
                  {item.note ? (
                    <p className="break-words text-muted-foreground">Note: {item.note}</p>
                  ) : null}
                </div>
                <p className="shrink-0 text-muted-foreground">{formatNaira(item.lineTotal)}</p>
              </li>
            ))}
          </ul>

          <dl className="space-y-2 border-t pt-4 text-sm">
            <div className="flex justify-between gap-4">
              <dt>Subtotal</dt>
              <dd>{formatNaira(order.subtotal)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt>{isDelivery ? 'Rider delivery' : 'Pickup'}</dt>
              <dd>{order.deliveryFee === 0 ? 'Free' : formatNaira(order.deliveryFee)}</dd>
            </div>
            <div className="flex justify-between gap-4 border-t pt-3 text-base font-extrabold">
              <dt>Total paid</dt>
              <dd className="text-primary">{formatNaira(order.total)}</dd>
            </div>
          </dl>

          {/* A quiet note: the status and the total lead on this page */}
          <p className="rounded-xl bg-accent/15 p-3 text-sm">
            {order.status === 'CANCELLED' ? (
              'This order was cancelled, so no loyalty points are earned.'
            ) : order.status === 'COMPLETED' ? (
              <>
                You earned <strong>{order.pointsToEarn}</strong> loyalty{' '}
                {order.pointsToEarn === 1 ? 'point' : 'points'} from this order.
              </>
            ) : (
              <>
                You will earn <strong>{order.pointsToEarn}</strong> loyalty{' '}
                {order.pointsToEarn === 1 ? 'point' : 'points'} when this order is completed.
              </>
            )}
          </p>
        </section>
      </div>
    </Container>
  );
}
