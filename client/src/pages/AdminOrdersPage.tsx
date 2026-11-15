import { ClipboardList } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { getErrorMessage } from '../api/errors';
import { Container } from '../components/layout/Container';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { buttonStyles } from '../components/ui/button-styles';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Skeleton } from '../components/ui/Skeleton';
import { AdminStatusControls } from '../features/orders/AdminStatusControls';
import { OrderStatusBadge } from '../features/orders/OrderStatusBadge';
import { useAllOrders } from '../features/orders/useOrders';
import { formatNaira } from '../lib/format';
import { formatDateTime, formatTimeAgo } from '../lib/format-date';
import { isFinalStatus } from '../lib/order-status';
import { toTelHref } from '../lib/phone';
import { useNow } from '../lib/use-now';
import { usePageTitle } from '../lib/use-page-title';

/** The phone to call about an order: a tap-to-call link when it is a plain number, text otherwise */
function OrderPhone({ phone }: { phone: string }) {
  const href = toTelHref(phone);
  return href ? (
    <a href={href} className="font-semibold text-primary hover:underline">
      {phone}
    </a>
  ) : (
    <span>{phone}</span>
  );
}

/**
 * The restaurant team's order screen (the first piece of the Step 9 dashboard).
 * It is reached only through the ADMIN guard in the router, and the server must check the role again.
 */
export function AdminOrdersPage() {
  usePageTitle('Admin: orders');
  const query = useAllOrders();
  const [showFinished, setShowFinished] = useState(false);
  const now = useNow(); // keeps "12 min ago" moving while the page stays open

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
  // Cancelled orders are hidden by default, so money owed to a customer must not hide with them
  const refundsDue = query.data.filter((order) => order.refundDue).length;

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

        {refundsDue > 0 && !showFinished ? (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm"
          >
            <p>
              <span className="font-semibold">
                {refundsDue === 1 ? '1 refund is due.' : `${refundsDue} refunds are due.`}
              </span>{' '}
              A cancelled order was paid by card.
            </p>
            <Button size="sm" variant="secondary" onClick={() => setShowFinished(true)}>
              Show cancelled orders
            </Button>
          </div>
        ) : null}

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
                        {order.fullName} · <OrderPhone phone={order.contactPhone} />
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {formatDateTime(order.placedAt)}
                        {/* How long it has been waiting: only useful while the order is still open */}
                        {!isFinalStatus(order.status) && formatTimeAgo(order.placedAt, now) ? (
                          <span className="font-semibold text-foreground">
                            {' '}
                            · {formatTimeAgo(order.placedAt, now)}
                          </span>
                        ) : null}
                      </p>
                    </div>
                    <p className="font-semibold text-primary">{formatNaira(order.total)}</p>
                  </div>

                  <div className="space-y-3 text-sm">
                    {/* Everything the kitchen needs, without opening the order: each meal on its
                        own line, with its extras and the customer's note. All of it is text typed
                        by customers or the restaurant; React shows it as plain text, never as HTML. */}
                    <ul className="space-y-2">
                      {order.items.map((item, index) => (
                        // An order's lines never change after it is placed, so the position is a safe key
                        <li key={`${item.name}-${index}`}>
                          <p className="font-semibold">
                            {item.quantity} × {item.name}
                          </p>
                          {item.addOnNames.length > 0 ? (
                            <p className="text-muted-foreground">+ {item.addOnNames.join(', ')}</p>
                          ) : null}
                          {item.note ? (
                            <p className="break-words rounded-lg bg-accent/15 px-2.5 py-1.5">
                              <span className="font-semibold">Note:</span> {item.note}
                            </p>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                    <p className="break-words text-muted-foreground">
                      {order.fulfillment === 'DELIVERY'
                        ? `Rider delivery to ${order.address}`
                        : 'Pickup'}
                    </p>
                    {order.deliveryNote ? (
                      <p className="break-words rounded-lg bg-accent/15 px-2.5 py-1.5">
                        <span className="font-semibold">For the rider:</span> {order.deliveryNote}
                      </p>
                    ) : null}
                    {order.status === 'CANCELLED' && order.cancelReason ? (
                      <p className="break-words text-muted-foreground">
                        Cancelled: {order.cancelReason}
                      </p>
                    ) : null}
                    {order.refundDue ? (
                      <p className="font-semibold text-destructive">
                        Refund due: {formatNaira(order.total)} was paid by card. Refund it in the
                        Paystack dashboard.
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
