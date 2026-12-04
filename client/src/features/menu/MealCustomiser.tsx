import { Check, Info } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import type { Meal } from '@buka/shared';
import { Button } from '../../components/ui/Button';
import { QuantityStepper } from '../../components/ui/QuantityStepper';
import { formatNaira } from '../../lib/format';
import { useCart } from '../cart/cart-context';
import type { AddLineResult } from '../cart/cart-context';
import { MAX_LINE_QUANTITY, MAX_NOTE_LENGTH, getLineTotal } from '../cart/cart-types';
import type { CartLine } from '../cart/cart-types';
import { AddOnPicker } from './AddOnPicker';

export function MealCustomiser({ meal }: { meal: Meal }) {
  const { addLine } = useCart();

  // How many of each extra, by extra id (0 or missing = not chosen)
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');
  // What happened the last time Add was pressed (null = nothing yet, or the choices changed since)
  const [addResult, setAddResult] = useState<AddLineResult | null>(null);
  const [addedSummary, setAddedSummary] = useState('');

  const soldOut = !meal.isAvailable;

  // Only extras that are chosen AND still available count
  const selectedAddOns = meal.addOns
    .filter((addOn) => addOn.isAvailable && (quantities[addOn.id] ?? 0) > 0)
    .map((addOn) => ({ ...addOn, quantity: quantities[addOn.id] ?? 0 }));

  // The current choices as a cart line. The total is CALCULATED here, never stored.
  const draftLine: CartLine = {
    mealId: meal.id,
    slug: meal.slug,
    name: meal.name,
    imageUrl: meal.imageUrl,
    unitPrice: meal.price,
    addOns: selectedAddOns.map(({ id, name, price, quantity: extraQuantity }) => ({
      id,
      name,
      price,
      quantity: extraQuantity,
    })),
    quantity,
    note: note.trim(),
  };
  const total = getLineTotal(draftLine);

  // Any change hides the old message
  const changeAddOn = (addOnId: string, next: number) => {
    setAddResult(null);
    setQuantities((previous) => ({ ...previous, [addOnId]: next }));
  };

  const changeQuantity = (next: number) => {
    setAddResult(null);
    setQuantity(Math.min(MAX_LINE_QUANTITY, Math.max(1, next)));
  };

  const addToCart = () => {
    if (soldOut) return;
    const result = addLine(draftLine);
    setAddedSummary(
      `${draftLine.quantity} × ${draftLine.name}` +
        (draftLine.addOns.length > 0
          ? ` with ${draftLine.addOns
              .map((addOn) =>
                addOn.quantity > 1 ? `${addOn.quantity} × ${addOn.name}` : addOn.name,
              )
              .join(', ')}`
          : '') +
        `, ${formatNaira(total)}`,
    );
    setAddResult(result);
  };

  return (
    <div className="space-y-6">
      <AddOnPicker
        addOns={meal.addOns}
        quantities={quantities}
        onChange={changeAddOn}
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
            setAddResult(null);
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
            <dt>
              + {addOn.quantity > 1 ? `${addOn.quantity} × ` : ''}
              {addOn.name}
            </dt>
            <dd>{addOn.price === 0 ? 'Free' : formatNaira(addOn.price * addOn.quantity)}</dd>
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
        {addResult === 'added' || addResult === 'capped' ? (
          <div className="flex gap-3 rounded-xl border border-primary/40 bg-primary/10 p-4 text-sm">
            <Check className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            <div className="space-y-1">
              <p>
                <strong>Added to your cart:</strong> {addedSummary}.
              </p>
              {addResult === 'capped' ? (
                <p>
                  Your cart already had some of this meal, so we stopped at the maximum of{' '}
                  {MAX_LINE_QUANTITY}.
                </p>
              ) : null}
              <p>
                <Link to="/cart" className="font-semibold text-primary underline">
                  View cart
                </Link>
              </p>
            </div>
          </div>
        ) : null}

        {addResult === 'full' ? (
          <div className="flex gap-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
            <Info className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <p>
              Your cart has the most different items we allow.{' '}
              <Link to="/cart" className="font-semibold underline">
                Go to your cart
              </Link>{' '}
              to remove something first.
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
