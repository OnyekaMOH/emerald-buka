import { Check } from 'lucide-react';
import { useState } from 'react';
import type { Meal } from '@buka/shared';
import { Button } from '../../components/ui/Button';
import { QuantityStepper } from '../../components/ui/QuantityStepper';
import { formatNaira } from '../../lib/format';
import { MAX_LINE_QUANTITY, MAX_NOTE_LENGTH, getLineTotal } from '../cart/cart-types';
import type { CartLine } from '../cart/cart-types';
import { AddOnPicker } from './AddOnPicker';

export function MealCustomiser({ meal }: { meal: Meal }) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');
  const [addedLine, setAddedLine] = useState<CartLine | null>(null);

  const soldOut = !meal.isAvailable;

  // Only add-ons that are ticked AND still available count
  const selectedAddOns = meal.addOns.filter(
    (addOn) => addOn.isAvailable && selectedIds.includes(addOn.id),
  );

  // The current choices as a cart line. The total is CALCULATED here, never stored.
  const draftLine: CartLine = {
    mealId: meal.id,
    slug: meal.slug,
    name: meal.name,
    imageUrl: meal.imageUrl,
    unitPrice: meal.price,
    addOns: selectedAddOns.map(({ id, name, price }) => ({ id, name, price })),
    quantity,
    note: note.trim(),
  };
  const total = getLineTotal(draftLine);

  // Any change hides the old "selection ready" message
  const toggleAddOn = (addOnId: string) => {
    setAddedLine(null);
    setSelectedIds((previous) =>
      previous.includes(addOnId) ? previous.filter((id) => id !== addOnId) : [...previous, addOnId],
    );
  };

  const changeQuantity = (next: number) => {
    setAddedLine(null);
    setQuantity(Math.min(MAX_LINE_QUANTITY, Math.max(1, next)));
  };

  const addToCart = () => {
    if (soldOut) return;
    // STEP 4: this line will be saved in the real cart instead of only being shown below.
    setAddedLine(draftLine);
  };

  return (
    <div className="space-y-6">
      <AddOnPicker
        addOns={meal.addOns}
        selectedIds={selectedIds}
        onToggle={toggleAddOn}
        disabled={soldOut}
      />

      <div className="flex items-center justify-between gap-4">
        <span id="quantity-label" className="text-base font-bold">
          Quantity
        </span>
        <QuantityStepper
          label={`Quantity of ${meal.name}`}
          value={quantity}
          max={MAX_LINE_QUANTITY}
          disabled={soldOut}
          onChange={changeQuantity}
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="meal-note" className="text-base font-bold">
          Special instructions{' '}
          <span className="text-sm font-normal text-muted-foreground">(optional)</span>
        </label>
        <textarea
          id="meal-note"
          rows={3}
          maxLength={MAX_NOTE_LENGTH}
          value={note}
          disabled={soldOut}
          placeholder="For example: less pepper, please"
          onChange={(event) => {
            setAddedLine(null);
            setNote(event.target.value);
          }}
          className="w-full rounded-xl border bg-card p-3 text-sm placeholder:text-muted-foreground disabled:opacity-60"
        />
        <p className="text-right text-xs text-muted-foreground">
          {note.length}/{MAX_NOTE_LENGTH}
        </p>
      </div>

      {/* Live price breakdown */}
      <dl className="space-y-2 rounded-2xl border bg-card p-4 text-sm">
        <div className="flex justify-between gap-4">
          <dt>{meal.name}</dt>
          <dd>{formatNaira(meal.price)}</dd>
        </div>
        {selectedAddOns.map((addOn) => (
          <div key={addOn.id} className="flex justify-between gap-4 text-muted-foreground">
            <dt>+ {addOn.name}</dt>
            <dd>{addOn.price === 0 ? 'Free' : formatNaira(addOn.price)}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-4 text-muted-foreground">
          <dt>Quantity</dt>
          <dd>× {quantity}</dd>
        </div>
        <div className="flex justify-between gap-4 border-t pt-3 text-base font-extrabold">
          <dt>Total</dt>
          <dd aria-live="polite" className="text-primary">
            {formatNaira(total)}
          </dd>
        </div>
      </dl>

      <Button size="lg" className="w-full" disabled={soldOut} onClick={addToCart}>
        {soldOut ? 'Sold out' : `Add to cart · ${formatNaira(total)}`}
      </Button>

      {/* Always on the page, so screen readers announce the text when it appears */}
      <div aria-live="polite">
        {addedLine ? (
          <div className="flex gap-3 rounded-xl border border-primary/40 bg-primary/10 p-4 text-sm">
            <Check className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            <p>
              <strong>Selection ready:</strong> {addedLine.quantity} × {addedLine.name}
              {addedLine.addOns.length > 0
                ? ` with ${addedLine.addOns.map((addOn) => addOn.name).join(', ')}`
                : ''}
              , {formatNaira(getLineTotal(addedLine))}. The cart is connected in Step 4, so nothing
              is saved yet.
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
