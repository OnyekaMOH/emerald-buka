import type { AddOn } from '@buka/shared';
import { MAX_EXTRAS_PER_PLATE, MAX_EXTRA_QUANTITY } from '@buka/shared';
import { QuantityStepper } from '../../components/ui/QuantityStepper';
import { cn } from '../../lib/cn';
import { formatNaira } from '../../lib/format';

interface AddOnPickerProps {
  addOns: AddOn[];
  /** How many of each extra is chosen, by extra id (a missing id means none) */
  quantities: Record<string, number>;
  onChange: (addOnId: string, quantity: number) => void;
  disabled?: boolean; // true when the whole meal is sold out
}

export function AddOnPicker({ addOns, quantities, onChange, disabled = false }: AddOnPickerProps) {
  if (addOns.length === 0) return null; // some meals have no extras

  // Extras counted together on this plate. The + button stops at the plate limit.
  const chosenTotal = addOns.reduce((sum, addOn) => sum + (quantities[addOn.id] ?? 0), 0);
  const roomLeft = Math.max(0, MAX_EXTRAS_PER_PLATE - chosenTotal);

  return (
    <fieldset className="space-y-3">
      <legend className="text-base font-bold">Sides and extras</legend>
      <p className="text-sm text-muted-foreground">
        Optional. Add as many as you like, up to {MAX_EXTRAS_PER_PLATE} on one plate.
      </p>

      <ul className="space-y-2">
        {addOns.map((addOn) => {
          const count = quantities[addOn.id] ?? 0;
          const unavailable = disabled || !addOn.isAvailable;
          // The + button stops at the per-extra limit, and at the plate limit
          const max = Math.min(MAX_EXTRA_QUANTITY, count + roomLeft);

          return (
            <li key={addOn.id}>
              <div
                className={cn(
                  'flex items-center gap-3 rounded-xl border bg-card p-3.5 transition-colors',
                  count > 0 && 'border-primary bg-primary/5',
                  unavailable && 'opacity-60',
                )}
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium [overflow-wrap:anywhere]">{addOn.name}</p>
                  <p className="text-sm font-semibold text-muted-foreground">
                    {!addOn.isAvailable
                      ? 'Unavailable'
                      : addOn.price === 0
                        ? 'Free'
                        : `+${formatNaira(addOn.price)}`}
                  </p>
                </div>
                <div className="shrink-0">
                  <QuantityStepper
                    label={`Quantity of ${addOn.name}`}
                    value={count}
                    min={0}
                    max={max}
                    disabled={unavailable}
                    onChange={(next) => onChange(addOn.id, next)}
                  />
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
