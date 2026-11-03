import type { AddOn } from '@buka/shared';
import { cn } from '../../lib/cn';
import { formatNaira } from '../../lib/format';

interface AddOnPickerProps {
  addOns: AddOn[];
  selectedIds: string[];
  onToggle: (addOnId: string) => void;
  disabled?: boolean; // true when the whole meal is sold out
}

export function AddOnPicker({ addOns, selectedIds, onToggle, disabled = false }: AddOnPickerProps) {
  if (addOns.length === 0) return null; // some meals have no extras

  return (
    <fieldset className="space-y-3">
      <legend className="text-base font-bold">Sides and extras</legend>
      <p className="text-sm text-muted-foreground">Optional. Choose as many as you like.</p>

      <ul className="space-y-2">
        {addOns.map((addOn) => {
          const checked = selectedIds.includes(addOn.id);
          const unavailable = disabled || !addOn.isAvailable;
          const inputId = `addon-${addOn.id}`;

          return (
            <li key={addOn.id}>
              <label
                htmlFor={inputId}
                className={cn(
                  'flex items-center gap-3 rounded-xl border bg-card p-3.5 transition-colors',
                  checked && 'border-primary bg-primary/5',
                  unavailable ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:bg-muted',
                )}
              >
                <input
                  id={inputId}
                  type="checkbox"
                  checked={checked}
                  disabled={unavailable}
                  onChange={() => onToggle(addOn.id)}
                  className="size-5 accent-primary"
                />
                <span className="flex-1 text-sm font-medium">{addOn.name}</span>
                <span className="text-sm font-semibold text-muted-foreground">
                  {!addOn.isAvailable
                    ? 'Unavailable'
                    : addOn.price === 0
                      ? 'Free'
                      : `+${formatNaira(addOn.price)}`}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
