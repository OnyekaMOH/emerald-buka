import { Link } from 'react-router';
import type { PlacedOrder } from '../../api/order-types';
import { buttonStyles } from '../../components/ui/button-styles';
import { Card } from '../../components/ui/Card';
import { formatDateTime } from '../../lib/format-date';
import { formatNaira } from '../../lib/format';
import { OrderStatusBadge } from './OrderStatusBadge';

/** One order in the "My orders" list */
export function OrderSummaryCard({ order }: { order: PlacedOrder }) {
  const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <Card className="flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-display text-lg font-extrabold">{order.orderNumber}</p>
          <OrderStatusBadge status={order.status} />
        </div>
        <p className="text-sm text-muted-foreground">
          {formatDateTime(order.placedAt)} ·{' '}
          {order.fulfillment === 'DELIVERY' ? 'Rider delivery' : 'Pickup'}
        </p>
        <p className="text-sm">
          {itemCount} {itemCount === 1 ? 'item' : 'items'} ·{' '}
          <span className="font-semibold">{formatNaira(order.total)}</span>
        </p>
      </div>

      <Link
        to={`/orders/${order.orderNumber}`}
        className={buttonStyles({ variant: 'secondary', size: 'sm' })}
      >
        Track order
      </Link>
    </Card>
  );
}
