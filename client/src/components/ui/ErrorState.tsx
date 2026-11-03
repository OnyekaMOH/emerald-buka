import { CircleAlert, RefreshCw } from 'lucide-react';
import { Button } from './Button';

interface ErrorStateProps {
  message: string; // always friendly text from getErrorMessage, never raw server details
  onRetry?: () => void;
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="grid place-items-center rounded-2xl border border-destructive/40 bg-destructive/5 px-6 py-14 text-center"
    >
      <div className="max-w-sm space-y-3">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-destructive/10 text-destructive">
          <CircleAlert className="size-6" aria-hidden="true" />
        </span>
        <h2 className="text-xl font-extrabold">We could not load this</h2>
        <p className="text-sm text-muted-foreground">{message}</p>
        {onRetry ? (
          <Button variant="secondary" onClick={onRetry}>
            <RefreshCw className="size-4" aria-hidden="true" />
            Try again
          </Button>
        ) : null}
      </div>
    </div>
  );
}
