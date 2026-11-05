import { Link } from 'react-router';
import { getErrorMessage } from '../../api/errors';
import { OrderNotFoundError, OrderRejectedError } from '../../api/orders';
import { buttonStyles } from '../../components/ui/button-styles';
import { cn } from '../../lib/cn';
import type { ReorderOutcome } from './apply-reorder';

/** Friendly text for the errors we expect; anything else gets the safe generic message */
function errorText(error: unknown): string {
  if (error instanceof OrderRejectedError) return error.message;
  if (error instanceof OrderNotFoundError) return 'We could not find that order.';
  return getErrorMessage(error);
}

interface ReorderResultProps {
  outcome: ReorderOutcome | null;
  error: unknown;
  onDismiss: () => void;
}

/** The message under an order card after pressing Reorder: what was added, what was not, and why */
export function ReorderResult({ outcome, error, onDismiss }: ReorderResultProps) {
  if (error) {
    return (
      <p role="alert" className="text-sm font-medium text-destructive">
        {errorText(error)}
      </p>
    );
  }
  if (!outcome) return null;

  const addedCount = outcome.added.length;
  const nothingAdded = addedCount === 0;

  return (
    <div
      className={cn(
        'space-y-3 rounded-xl border p-4 text-sm',
        nothingAdded ? 'bg-muted' : 'border-primary/40 bg-primary/10',
      )}
    >
      <p className="font-semibold">
        {nothingAdded
          ? 'We could not add anything from this order.'
          : `Added ${addedCount} ${addedCount === 1 ? 'meal' : 'meals'} to your cart.`}
      </p>

      {!nothingAdded ? <p className="text-muted-foreground">{outcome.added.join(', ')}</p> : null}

      {outcome.skipped.length > 0 ? (
        <div className="space-y-1">
          <p className="font-semibold">Not added</p>
          <ul className="list-disc space-y-0.5 pl-5 text-muted-foreground">
            {outcome.skipped.map((item, index) => (
              <li key={`${item.name}-${index}`}>
                {item.name}: {item.reason}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {outcome.adjustments.length > 0 ? (
        <div className="space-y-1">
          <p className="font-semibold">Changes</p>
          <ul className="list-disc space-y-0.5 pl-5 text-muted-foreground">
            {outcome.adjustments.map((text, index) => (
              <li key={`${text}-${index}`}>{text}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {outcome.pricesChanged ? (
        <p className="text-muted-foreground">
          Some prices have changed since this order. Your cart uses today&apos;s prices.
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {!nothingAdded ? (
          <Link to="/cart" className={buttonStyles({ size: 'sm' })}>
            View cart
          </Link>
        ) : null}
        <button
          type="button"
          onClick={onDismiss}
          className="h-9 rounded-xl px-3 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}
