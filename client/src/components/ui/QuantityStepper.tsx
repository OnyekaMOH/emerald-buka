import { Minus, Plus } from 'lucide-react';

interface QuantityStepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max: number;
  disabled?: boolean;
  /** Names the control for screen readers, for example "Quantity of Jollof Rice" */
  label: string;
}

const stepButton =
  'inline-flex size-11 items-center justify-center rounded-xl border border-input bg-card text-foreground transition-colors hover:bg-muted active:scale-95 disabled:pointer-events-none disabled:opacity-50';

export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max,
  disabled = false,
  label,
}: QuantityStepperProps) {
  return (
    <div role="group" aria-label={label} className="inline-flex items-center gap-2 sm:gap-3">
      <button
        type="button"
        aria-label="Decrease quantity"
        disabled={disabled || value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
        className={stepButton}
      >
        <Minus className="size-4" aria-hidden="true" />
      </button>

      {/* <output> + aria-live: screen readers hear the new number */}
      <output aria-live="polite" className="min-w-8 text-center text-lg font-bold tabular-nums">
        {value}
      </output>

      <button
        type="button"
        aria-label="Increase quantity"
        disabled={disabled || value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
        className={stepButton}
      >
        <Plus className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}
