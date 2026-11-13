import type { OrderStatus } from '@buka/shared';
import { Check } from 'lucide-react';
import type { PlacedOrder } from '../../api/order-types';
import { cn } from '../../lib/cn';
import { formatDateTime } from '../../lib/format-date';
import { getTimelineSteps, statusDescription } from '../../lib/order-status';
import { statusLabel } from '../../lib/status-label';

type StepState = 'done' | 'current' | 'upcoming';

const STATE_TEXT: Record<StepState, string> = {
  done: 'completed',
  current: 'current step',
  upcoming: 'upcoming',
};

/** When the order reached this status, as readable text (or null if it has not yet) */
function reachedAt(order: PlacedOrder, status: OrderStatus): string | null {
  const change = order.statusHistory.find((entry) => entry.status === status);
  return change ? formatDateTime(change.at) : null;
}

/** A cancelled order has no "next steps", so we show what happened instead */
function CancelledHistory({ order }: { order: PlacedOrder }) {
  return (
    <div
      role="status"
      className="space-y-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm"
    >
      <p className="font-semibold">{statusDescription('CANCELLED')}</p>
      <ul className="space-y-1 text-muted-foreground">
        {order.statusHistory.map((change) => (
          <li key={`${change.status}-${change.at}`}>
            {statusLabel(change.status)} · {formatDateTime(change.at)}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The vertical progress line: done steps, the current step, and the steps still to come */
export function OrderTimeline({ order }: { order: PlacedOrder }) {
  if (order.status === 'CANCELLED') return <CancelledHistory order={order} />;

  const steps = getTimelineSteps(order.fulfillment);
  const currentIndex = steps.indexOf(order.status);
  const isFinished = order.status === 'COMPLETED';

  return (
    <ol>
      {steps.map((step, index) => {
        const state: StepState =
          isFinished || index < currentIndex
            ? 'done'
            : index === currentIndex
              ? 'current'
              : 'upcoming';
        const isLast = index === steps.length - 1;
        const time = reachedAt(order, step);

        return (
          <li
            key={step}
            aria-current={state === 'current' ? 'step' : undefined}
            className={cn('relative pl-12', !isLast && 'pb-8')}
          >
            {/* The line down to the next step */}
            {!isLast ? (
              <span
                aria-hidden="true"
                className={cn(
                  'absolute bottom-0 left-[17px] top-9 w-0.5',
                  state === 'done' ? 'bg-primary' : 'bg-border',
                )}
              />
            ) : null}

            {/* The circle */}
            <span
              aria-hidden="true"
              className={cn(
                'absolute left-0 top-0 grid size-9 place-items-center rounded-full border-2 text-sm font-bold',
                state === 'done' && 'border-primary bg-primary text-primary-foreground',
                state === 'current' &&
                  'border-primary bg-background text-primary ring-4 ring-primary/20',
                state === 'upcoming' && 'border-border bg-background text-muted-foreground',
              )}
            >
              {state === 'done' ? <Check className="size-5" /> : index + 1}
            </span>

            <div className="space-y-0.5 pt-1.5">
              <p className={cn('font-semibold', state === 'upcoming' && 'text-muted-foreground')}>
                {statusLabel(step)}
                <span className="sr-only"> ({STATE_TEXT[state]})</span>
              </p>
              {state !== 'upcoming' ? (
                <p className="text-sm text-muted-foreground">{statusDescription(step)}</p>
              ) : null}
              {time ? <p className="text-xs text-muted-foreground">{time}</p> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
