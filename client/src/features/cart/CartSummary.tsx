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

      {/* /checkout is built in Step 5; until then it shows a "coming soon" page */}
      <Link to="/checkout" className={cn(buttonStyles(), 'w-full')}>
        Continue to checkout
      </Link>
    </aside>
  );
}
