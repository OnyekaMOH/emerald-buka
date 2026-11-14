import { ShoppingBag } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Container } from '../components/layout/Container';
import { buttonStyles } from '../components/ui/button-styles';
import { EmptyState } from '../components/ui/EmptyState';
import { useCart } from '../features/cart/cart-context';
import { getLineKey } from '../features/cart/cart-types';
import { CartLineItem } from '../features/cart/CartLineItem';
import { CartCheckoutBar, CartSummary } from '../features/cart/CartSummary';

export function CartPage() {
  const { lines, itemCount, clearCart } = useCart();
  const [confirmingClear, setConfirmingClear] = useState(false);

  // Put "Your cart" in the browser tab, and restore the old title when leaving the page
  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Your cart | Emerald Buka';
    return () => {
      document.title = previousTitle;
    };
  }, []);

  if (lines.length === 0) {
    return (
      <Container className="py-12 sm:py-16">
        <EmptyState
          icon={ShoppingBag}
          title="Your cart is empty"
          description="Pick something delicious from the menu and it will show up here."
        >
          <Link to="/menu" className={buttonStyles()}>
            Browse the menu
          </Link>
        </EmptyState>
      </Container>
    );
  }

  return (
    // pb-28: on phones and tablets the checkout bar is fixed to the bottom, so the page ends above it
    <Container className="space-y-8 pb-28 pt-8 sm:pt-10 lg:pb-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-extrabold sm:text-4xl">Your cart</h1>
          <p className="text-muted-foreground">
            {itemCount === 1 ? '1 item' : `${itemCount} items`}
          </p>
        </div>

        {/* Two steps, so one slip of the finger cannot empty the cart */}
        {confirmingClear ? (
          <div
            className="flex items-center gap-2"
            role="group"
            aria-label="Confirm clearing the cart"
          >
            <span className="text-sm font-semibold">Remove everything?</span>
            <button
              type="button"
              onClick={() => {
                clearCart();
                setConfirmingClear(false);
              }}
              className="rounded-xl bg-destructive px-3 py-2 text-sm font-semibold text-destructive-foreground transition-opacity hover:opacity-90"
            >
              Yes, clear
            </button>
            <button
              type="button"
              onClick={() => setConfirmingClear(false)}
              className="rounded-xl border px-3 py-2 text-sm font-semibold hover:bg-muted"
            >
              Keep it
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmingClear(true)}
            className="rounded-xl px-3 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            Clear cart
          </button>
        )}
      </header>

      <div className="grid gap-8 lg:grid-cols-[1fr_22rem] lg:items-start">
        <ul className="space-y-4">
          {lines.map((line) => (
            <li key={getLineKey(line)}>
              <CartLineItem line={line} />
            </li>
          ))}
        </ul>

        <div className="lg:sticky lg:top-24">
          <CartSummary />
        </div>
      </div>

      <p>
        <Link to="/menu" className="text-sm font-semibold text-primary hover:underline">
          ← Keep browsing the menu
        </Link>
      </p>

      <CartCheckoutBar />
    </Container>
  );
}
