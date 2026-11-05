import { getNextStatuses } from '@buka/shared';
import { OrderRejectedError } from '../../api/orders';
import { getErrorMessage } from '../../api/errors';
import type { PlacedOrder } from '../../api/order-types';
import { Button } from '../../components/ui/Button';
import { statusLabel } from '../../lib/status-label';
import { useAdvanceOrder, useCancelOrder } from './order-mutations';

/**
 * The buttons the restaurant team uses to move one order along.
 * Which buttons appear comes ONLY from the shared rule getNextStatuses, so "cancel only while
 * Received" is decided in one place for the browser and the server.
 * (The server must check the admin role and this rule again: hiding a button is not security.)
 */
export function AdminStatusControls({ order }: { order: PlacedOrder }) {
  const advance = useAdvanceOrder();
  const cancel = useCancelOrder();

  const options = getNextStatuses(order.fulfillment, order.status);
  const forward = options.filter((status) => status !== 'CANCELLED');
  const canCancel = options.includes('CANCELLED');
  const busy = advance.isPending || cancel.isPending;

  const failure = advance.isError ? advance.error : cancel.isError ? cancel.error : null;
  const failureMessage = failure
    ? failure instanceof OrderRejectedError
      ? failure.message
      : getErrorMessage(failure)
    : null;

  if (forward.length === 0 && !canCancel) {
    return (
      <p className="text-sm text-muted-foreground">This order is finished. No further actions.</p>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {forward.map((status) => (
          <Button
            key={status}
            size="sm"
            disabled={busy}
            loading={advance.isPending && advance.variables?.status === status}
            onClick={() => advance.mutate({ orderNumber: order.orderNumber, status })}
          >
            Mark as {statusLabel(status)}
          </Button>
        ))}

        {canCancel ? (
          <Button
            size="sm"
            variant="secondary"
            disabled={busy}
            loading={cancel.isPending}
            onClick={() => {
              // A cancelled order cannot be brought back, so ask first
              if (window.confirm(`Cancel order ${order.orderNumber}? This cannot be undone.`)) {
                cancel.mutate(order.orderNumber);
              }
            }}
          >
            <span className="text-red-700 dark:text-red-400">Cancel order</span>
          </Button>
        ) : null}
      </div>

      {failureMessage ? (
        <p role="alert" className="text-sm font-medium text-red-700 dark:text-red-400">
          {failureMessage}
        </p>
      ) : null}
    </div>
  );
}
