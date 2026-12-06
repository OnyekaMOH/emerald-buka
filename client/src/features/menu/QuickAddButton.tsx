import { Check, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Meal } from '@buka/shared';
import { cn } from '../../lib/cn';
import { useCart } from '../cart/cart-context';
import type { AddLineResult } from '../cart/cart-context';

/** How long the button says "Added" before it turns back into "Add" */
const FEEDBACK_MS = 1600;

/**
 * Adds ONE plain plate of the meal (no extras, no note) straight from a menu card.
 * Extras are optional, so a plain plate is always a valid order; tapping the card itself still
 * opens the meal page for extras, a note or a bigger quantity.
 * The price shown here is for display only: the server prices the order again at checkout.
 */
export function QuickAddButton({ meal }: { meal: Meal }) {
  const { addLine } = useCart();
  const [result, setResult] = useState<AddLineResult | null>(null);

  // Put the button back after a moment (and tidy the timer if the card leaves the screen)
  useEffect(() => {
    if (result === null) return;
    const timer = window.setTimeout(() => setResult(null), FEEDBACK_MS);
    return () => window.clearTimeout(timer);
  }, [result]);

  const add = () => {
    setResult(
      addLine({
        mealId: meal.id,
        slug: meal.slug,
        name: meal.name,
        imageUrl: meal.imageUrl,
        unitPrice: meal.price,
        addOns: [],
        quantity: 1,
        note: '',
      }),
    );
  };

  const done = result === 'added' || result === 'capped';
  const label = result === 'full' ? 'Cart is full' : done ? 'Added' : 'Add';

  return (
    <>
      <button
        type="button"
        onClick={add}
        aria-label={`Add ${meal.name} to cart`}
        className={cn(
          // z-10: the whole card is one big link (see MealCard); this button must sit above it
          'relative z-10 inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-colors active:scale-95',
          done
            ? 'bg-primary text-primary-foreground'
            : 'bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground',
          result === 'full' && 'bg-destructive/10 text-destructive',
        )}
      >
        {done ? (
          <Check className="size-4" aria-hidden="true" />
        ) : result === 'full' ? null : (
          <Plus className="size-4" aria-hidden="true" />
        )}
        <span aria-hidden="true">{label}</span>
      </button>

      {/* Screen readers hear what happened; sighted users see the button change */}
      <span role="status" className="sr-only">
        {done ? `${meal.name} added to your cart` : ''}
        {result === 'capped' ? '. You have reached the most you can order of one meal.' : ''}
        {result === 'full' ? 'Your cart is full. Remove a meal to add another.' : ''}
      </span>
    </>
  );
}
