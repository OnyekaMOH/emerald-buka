import { forwardRef, useId } from 'react';
import type { InputHTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  /** The validation message; shown in red under the box */
  error?: string | undefined;
  /** Optional help text under the box */
  hint?: string | undefined;
  /** Red border with no message (used when the message is shown on another field) */
  invalid?: boolean | undefined;
}

/**
 * A labelled input with an error message. It uses forwardRef because React Hook Form's
 * register() needs to reach the real <input>. Labels and messages are wired for screen readers.
 */
export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { label, error, hint, invalid, className, ...inputProps },
  ref,
) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ');

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <input
        id={id}
        ref={ref}
        aria-invalid={error || invalid ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={cn(
          'h-11 w-full rounded-xl border bg-card px-3.5 text-sm placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-60',
          (error || invalid) && 'border-destructive',
          className,
        )}
        {...inputProps}
      />
      {hint ? (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
});
