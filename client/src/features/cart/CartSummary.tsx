import { Link } from 'react-router';
import { buttonStyles } from '../../components/ui/button-styles';
import { cn } from '../../lib/cn';
import { formatNaira } from '../../lib/format';
import { useCart } from './cart-context';

export function CartSummary() {
  const { itemCount, subtotal } = useCart();

  return (
    <aside aria-labelledby="summary-heading" className="space-y-4 rounded-2xl border bg-card p-5">
      <h2 id="summary-heading" className="text-lg font-extrabold">
        Order summary
      </h2>

      <dl className="space-y-2 text-sm">
        <div className="flex justify-between gap-4 text-muted-foreground">
          <dt>Items</dt>
          <dd>{itemCount}</dd>
        </div>
        <div className="flex justify-between gap-4 border-t pt-3 text-base font-extrabold">
          <dt>Subtotal</dt>
          <dd aria-live="polite" className="text-primary">
            {formatNaira(subtotal)}
          </dd>
        </div>
      </dl>

      <p className="text-sm text-muted-foreground">
        You choose pickup or rider delivery at checkout. If you pick rider delivery, its fee is
        added there.
      </p>

      {/* Wide screens only: on phones and tablets the same link lives in <CartCheckoutBar /> */}
      <Link to="/checkout" className={cn(buttonStyles(), 'w-full max-lg:hidden')}>
        Continue to checkout
      </Link>
    </aside>
  );
}

/**
 * PHONES AND TABLETS: the subtotal and the way to checkout, fixed to the bottom of the screen,
 * however long the cart is. Hidden from the `lg` width up, where the summary has the button.
 */
export function CartCheckoutBar() {
  const { subtotal } = useCart();

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-lift supports-[backdrop-filter]:bg-background/85 supports-[backdrop-filter]:backdrop-blur-lg lg:hidden">
      <div className="mx-auto flex max-w-xl items-center gap-4">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">Subtotal</p>
          <p className="font-display text-lg font-extrabold tabular-nums text-primary">
            {formatNaira(subtotal)}
          </p>
        </div>
        <Link to="/checkout" className={cn(buttonStyles({ size: 'lg' }), 'min-w-0 flex-1')}>
          Checkout
        </Link>
      </div>
    </div>
  );
}
