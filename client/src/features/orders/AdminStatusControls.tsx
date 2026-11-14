import { getNextStatuses } from '@buka/shared';
import { useId, useState } from 'react';
import { getErrorMessage } from '../../api/errors';
import { OrderRejectedError } from '../../api/orders';
import { CANCEL_REASON_MAX, CANCEL_REASON_MIN } from '../../api/order-types';
import type { PlacedOrder } from '../../api/order-types';
import { Button } from '../../components/ui/Button';
import { statusLabel } from '../../lib/status-label';
import { useAdvanceOrder, useCancelOrder } from './order-mutations';

/**
 * The buttons the restaurant team uses to move one order along.
 * Which buttons appear comes ONLY from the shared rule getNextStatuses, so "cancel only while
 * Received" is decided in one place for the browser and the server.
 * (The server checks the admin role and this rule again: hiding a button is not security.)
 *
 * Cancelling asks for a reason first. The customer sees it on their tracking page, and a
 * cancelled order cannot be brought back.
 */
export function AdminStatusControls({ order }: { order: PlacedOrder }) {
  const advance = useAdvanceOrder();
  const cancel = useCancelOrder();
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState('');
  const reasonId = useId();

  const options = getNextStatuses(order.fulfillment, order.status);
  const forward = options.filter((status) => status !== 'CANCELLED');
  const canCancel = options.includes('CANCELLED');
  const busy = advance.isPending || cancel.isPending;

  const trimmedReason = reason.trim();
  const reasonIsValid =
    trimmedReason.length >= CANCEL_REASON_MIN && trimmedReason.length <= CANCEL_REASON_MAX;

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

  const closeCancelBox = () => {
    setCancelling(false);
    setReason('');
    cancel.reset();
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {forward.map((status) => (
          <Button
            key={status}
            size="sm"
            disabled={busy || cancelling}
            loading={advance.isPending && advance.variables?.status === status}
            onClick={() => advance.mutate({ orderNumber: order.orderNumber, status })}
          >
            Mark as {statusLabel(status)}
          </Button>
        ))}

        {canCancel && !cancelling ? (
          <Button
            size="sm"
            variant="secondary"
            disabled={busy}
            onClick={() => {
              advance.reset(); // clear an old message before starting something new
              setCancelling(true);
            }}
          >
            <span className="text-destructive">Cancel order</span>
          </Button>
        ) : null}
      </div>

      {canCancel && cancelling ? (
        <form
          className="space-y-3 rounded-xl border border-destructive/40 bg-destructive/5 p-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!reasonIsValid) return;
            cancel.mutate(
              { orderNumber: order.orderNumber, reason: trimmedReason },
              { onSuccess: closeCancelBox },
            );
          }}
        >
          <div className="space-y-1.5">
            <label htmlFor={reasonId} className="text-sm font-semibold">
              Why is order {order.orderNumber} being cancelled?
            </label>
            <textarea
              id={reasonId}
              rows={2}
              value={reason}
              maxLength={CANCEL_REASON_MAX}
              disabled={cancel.isPending}
              onChange={(event) => setReason(event.target.value)}
              aria-describedby={`${reasonId}-hint`}
              className="w-full rounded-xl border bg-card px-3 py-2 text-sm placeholder:text-muted-foreground disabled:opacity-60"
              placeholder="For example: we have run out of jollof rice"
            />
            <p id={`${reasonId}-hint`} className="text-xs text-muted-foreground">
              The customer will see this. A cancelled order cannot be brought back.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="submit"
              size="sm"
              variant="secondary"
              disabled={!reasonIsValid}
              loading={cancel.isPending}
            >
              <span className="text-destructive">Cancel this order</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={cancel.isPending}
              onClick={closeCancelBox}
            >
              Keep the order
            </Button>
          </div>
        </form>
      ) : null}

      {failureMessage ? (
        <p role="alert" className="text-sm font-medium text-destructive">
          {failureMessage}
        </p>
      ) : null}
    </div>
  );
}
