import { useCart } from './cart-context';

/**
 * The little number on the navbar cart icon.
 * The parent (the cart link) must have the class "relative" so this sits on its corner.
 */
export function CartCountBadge() {
  const { itemCount } = useCart();
  if (itemCount === 0) return null;

  return (
    <>
      <span
        aria-hidden="true"
        className="absolute right-0 top-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold tabular-nums text-primary-foreground ring-2 ring-background"
      >
        {itemCount > 99 ? '99+' : itemCount}
      </span>
      <span className="sr-only">
        {itemCount === 1 ? '1 item in cart' : `${itemCount} items in cart`}
      </span>
    </>
  );
}
