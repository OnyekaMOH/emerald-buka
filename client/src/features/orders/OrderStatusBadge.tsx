import type { OrderStatus } from '@buka/shared';
import { Badge } from '../../components/ui/Badge';
import { statusLabel } from '../../lib/status-label';

/** The coloured pill that shows an order's status: green while active, amber when completed, red when cancelled */
export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  if (status === 'CANCELLED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-600/10 px-3 py-1 text-xs font-semibold text-red-700 dark:text-red-400">
        {statusLabel(status)}
      </span>
    );
  }

  return <Badge tone={status === 'COMPLETED' ? 'accent' : 'primary'}>{statusLabel(status)}</Badge>;
}
