import { cn } from '../../lib/cn';

/** A grey pulsing block shown while data loads. Hidden from screen readers (the page announces loading). */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('animate-pulse rounded-xl bg-muted', className)} />;
}
