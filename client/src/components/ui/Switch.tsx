import { cn } from '../../lib/cn';

interface SwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  /** Read out by screen readers. Make it specific, for example "In stock: Jollof Rice". */
  label: string;
  disabled?: boolean;
}

/** An on/off switch. `role="switch"` and `aria-checked` tell screen readers what it is and its state. */
export function Switch({ checked, onChange, label, disabled = false }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        // The ::after layer makes the tap area 44px tall without making the switch itself bigger
        "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors after:absolute after:-inset-y-2 after:inset-x-0 after:content-[''] disabled:cursor-not-allowed disabled:opacity-50",
        checked ? 'border-primary bg-primary' : 'border-input bg-muted',
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'inline-block size-5 rounded-full shadow transition-transform',
          checked ? 'translate-x-6 bg-primary-foreground' : 'translate-x-1 bg-card-foreground/70',
        )}
      />
    </button>
  );
}
