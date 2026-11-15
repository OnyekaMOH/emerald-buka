import { Check, SearchX } from 'lucide-react';
import { useEffect } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { getErrorMessage } from '../api/errors';
import { OrderNotFoundError } from '../api/orders';
import { Container } from '../components/layout/Container';
import { Badge } from '../components/ui/Badge';
import { buttonStyles } from '../components/ui/button-styles';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Skeleton } from '../components/ui/Skeleton';
import { useAuth } from '../features/auth/useAuth';
import { useOrder } from '../features/orders/useOrder';
import { formatNaira } from '../lib/format';
import { statusLabel } from '../lib/status-label';

const dateFormatter = new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium', timeStyle: 'short' });

export function OrderConfirmationPage() {
  const { orderNumber } = useParams();
  const query = useOrder(orderNumber);
  const order = query.data;
  const { user } = useAuth();
  const location = useLocation();
  // "Thank you" is for the customer who has just paid. Opening this page later, or as an admin
  // (who sees every order), shows the plain order heading instead.
  const justPlaced = (location.state as { justPlaced?: boolean } | null)?.justPlaced === true;
  const showThanks = justPlaced && user?.role === 'CUSTOMER';

  // Put the order number in the browser tab, and restore the old title when leaving the page
  useEffect(() => {
    if (!order) return;
    const previousTitle = document.title;
    document.title = `Order ${order.orderNumber} | Emerald Buka`;
    return () => {
      document.title = previousTitle;
    };
  }, [order]);

  if (query.isError) {
    return (
      <Container className="py-12 sm:py-16">
        {query.error instanceof OrderNotFoundError ? (
          <EmptyState
            icon={SearchX}
            title="We could not find that order"
            description="Check the order number, or the link may be wrong."
          >
            <Link to="/menu" className={buttonStyles()}>
              Back to the menu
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
          <Skeleton className="size-14 rounded-full" />
          <Skeleton className="h-10 w-3/4" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      </Container>
    );
  }

  // The server keeps no name on an order: greet the signed-in account
  const fullName = (order.fullName || user?.fullName || '').trim();
  const firstName = fullName.split(/\s+/)[0] ?? '';
  const isDelivery = order.fulfillment === 'DELIVERY';

  return (
    <Container className="py-10 sm:py-14">
      <div className="mx-auto max-w-2xl space-y-8">
        <header className="space-y-4 text-center">
          <div className="mx-auto grid size-14 place-items-center rounded-full bg-primary text-primary-foreground">
            <Check className="size-7" aria-hidden="true" />
          </div>
          <h1 className="text-3xl font-extrabold sm:text-4xl">
            {showThanks
              ? `${firstName ? `Thank you, ${firstName}!` : 'Thank you!'} Your order is in.`
              : `Order ${order.orderNumber}`}
          </h1>
          <p className="text-muted-foreground">
            {showThanks
              ? 'We will update its status as it moves along. Keep your order number handy.'
              : 'The order status and details are below.'}
          </p>
        </header>

        <section aria-label="Order details" className="space-y-6 rounded-2xl border bg-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-muted-foreground">Order number</p>
              <p className="font-display text-2xl font-extrabold">{order.orderNumber}</p>
            </div>
            <Badge tone="primary">{statusLabel(order.status)}</Badge>
          </div>

          <p className="text-sm text-muted-foreground">
            Placed on {dateFormatter.format(new Date(order.placedAt))}
          </p>

          <div className="rounded-xl bg-muted p-4 text-sm">
            {isDelivery ? (
              <>
                <p className="font-semibold">Rider delivery to</p>
                {/* The address is customer-typed text; React shows it as plain text, never as HTML */}
                <p className="break-words text-muted-foreground">{order.address}</p>
              </>
            ) : (
              <>
                <p className="font-semibold">Pickup</p>
                <p className="text-muted-foreground">
                  We will let you know when your order is ready to collect.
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

          {/* A quiet note: the order number and the total lead on this page */}
          <p className="rounded-xl bg-accent/15 p-3 text-sm">
            You will earn <strong>{order.pointsToEarn}</strong> loyalty{' '}
            {order.pointsToEarn === 1 ? 'point' : 'points'} when this order is completed.
          </p>
        </section>

        <div className="flex flex-wrap justify-center gap-3">
          {/* /orders becomes the real tracking page in Step 7 */}
          <Link to={`/orders/${order.orderNumber}`} className={buttonStyles()}>
            Track this order
          </Link>
          <Link
            to="/menu"
            className="inline-flex h-11 items-center justify-center rounded-xl border px-5 text-sm font-semibold transition-colors hover:bg-muted"
          >
            Order something else
          </Link>
        </div>
      </div>
    </Container>
  );
}
