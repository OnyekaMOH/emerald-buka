import { Repeat } from 'lucide-react';
import { Link } from 'react-router';
import type { PlacedOrder } from '../../api/order-types';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { buttonStyles } from '../../components/ui/button-styles';
import { Card } from '../../components/ui/Card';
import { formatNaira } from '../../lib/format';
import { formatDateTime } from '../../lib/format-date';
import { OrderStatusBadge } from './OrderStatusBadge';
import { ReorderResult } from './ReorderResult';
import { useReorder } from './useReorder';

/** One order in the "My orders" list */
export function OrderSummaryCard({ order }: { order: PlacedOrder }) {
  const reorder = useReorder(order.orderNumber);
  const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const preview = order.items.map((item) => `${item.quantity} × ${item.name}`).join(', ');

  return (
    <Card className="flex flex-wrap items-center justify-between gap-4">
      {/* basis-full: on phones the details take the whole row and the buttons sit underneath.
          From the `sm` width up they share one row again. */}
      <div className="min-w-0 flex-1 basis-full space-y-1 sm:basis-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-display text-lg font-extrabold">{order.orderNumber}</p>
          <OrderStatusBadge status={order.status} />
          {order.status === 'COMPLETED' ? (
            <Badge tone="accent">
              +{order.pointsToEarn} {order.pointsToEarn === 1 ? 'point' : 'points'} earned
            </Badge>
          ) : null}
          {/* Cancelled after a card payment: the customer is owed their money back */}
          {order.refundDue ? <Badge tone="accent">Refund due</Badge> : null}
        </div>
        <p className="text-sm text-muted-foreground">
          {formatDateTime(order.placedAt)} ·{' '}
          {order.fulfillment === 'DELIVERY' ? 'Rider delivery' : 'Pickup'}
        </p>
        {/* A long list is cut short here; the full list is on the tracking page */}
        <p className="truncate text-sm text-muted-foreground" title={preview}>
          {preview}
        </p>
        <p className="text-sm">
          {itemCount} {itemCount === 1 ? 'item' : 'items'} ·{' '}
          <span className="font-semibold">{formatNaira(order.total)}</span>
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 max-sm:w-full max-sm:*:flex-1">
        <Button variant="secondary" size="sm" loading={reorder.isPending} onClick={reorder.reorder}>
          <Repeat className="size-4" aria-hidden="true" />
          Reorder
        </Button>
        <Link
          to={`/orders/${order.orderNumber}`}
          className={buttonStyles({ variant: 'secondary', size: 'sm' })}
        >
          Track order
        </Link>
      </div>

      {/* Always on the page so screen readers announce the result; hidden while empty */}
      <div aria-live="polite" className="w-full empty:hidden">
        <ReorderResult
          outcome={reorder.outcome}
          error={reorder.error}
          onDismiss={reorder.dismiss}
        />
      </div>
    </Card>
  );
}
