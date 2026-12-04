import { POINTS_PER_NAIRA, calcDeliveryFee, calcPoints } from '@buka/shared';
import type { FulfillmentType } from '@buka/shared';
import { Gift } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '../../components/ui/Button';
import { formatNaira } from '../../lib/format';
import { useCart } from '../cart/cart-context';
import { getLineKey, getLineTotal } from '../cart/cart-types';

/** The words on the Pay button, shared by the summary (wide screens) and the bottom bar (phones) */
export function payButtonLabel(options: {
  cardPayment: boolean;
  isSubmitting: boolean;
  total: number;
}): string {
  const { cardPayment, isSubmitting, total } = options;
  if (cardPayment) return isSubmitting ? 'Opening Paystack…' : `Pay ${formatNaira(total)}`;
  return isSubmitting ? 'Placing your order…' : `Place order · ${formatNaira(total)}`;
}

interface CheckoutSummaryProps {
  fulfillment: FulfillmentType;
  isSubmitting: boolean;
  /** true with Paystack: the button sends the customer to Paystack's page instead of placing the order */
  cardPayment?: boolean;
}

export function CheckoutSummary({
  fulfillment,
  isSubmitting,
  cardPayment = false,
}: CheckoutSummaryProps) {
  const { lines, subtotal } = useCart();

  // All three numbers come from the shared rules, the same ones the server uses.
  // They are CALCULATED here on every render, never stored.
  const deliveryFee = calcDeliveryFee(fulfillment);
  const total = subtotal + deliveryFee;
  const points = calcPoints(subtotal); // food only: the delivery fee never earns points

  return (
    <aside
      aria-labelledby="checkout-summary-heading"
      className="space-y-4 rounded-2xl border bg-card p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id="checkout-summary-heading" className="text-lg font-extrabold">
          Your order
        </h2>
        <Link to="/cart" className="text-sm font-semibold text-primary hover:underline">
          Edit cart
        </Link>
      </div>

      <ul className="space-y-3 text-sm">
        {lines.map((line) => (
          <li key={getLineKey(line)} className="flex justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold">
                {line.quantity} × {line.name}
              </p>
              {line.addOns.length > 0 ? (
                <p className="text-muted-foreground">
                  +{' '}
                  {line.addOns
                    .map((addOn) =>
                      addOn.quantity > 1 ? `${addOn.quantity} × ${addOn.name}` : addOn.name,
                    )
                    .join(', ')}
                </p>
              ) : null}
            </div>
            <p className="shrink-0 text-muted-foreground">{formatNaira(getLineTotal(line))}</p>
          </li>
        ))}
      </ul>

      <dl className="space-y-2 border-t pt-4 text-sm">
        <div className="flex justify-between gap-4">
          <dt>Subtotal</dt>
          <dd>{formatNaira(subtotal)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt>{fulfillment === 'DELIVERY' ? 'Rider delivery' : 'Pickup'}</dt>
          <dd>{deliveryFee === 0 ? 'Free' : formatNaira(deliveryFee)}</dd>
        </div>
        <div className="flex justify-between gap-4 border-t pt-3 text-base font-extrabold">
          <dt>Total</dt>
          <dd aria-live="polite" className="text-primary">
            {formatNaira(total)}
          </dd>
        </div>
      </dl>

      {/* A quiet note: the total and the Pay button should be the loudest things here */}
      <div className="flex gap-3 rounded-xl bg-accent/15 p-3 text-sm">
        <Gift className="mt-0.5 size-5 shrink-0 text-accent-text" aria-hidden="true" />
        <p>
          You will earn <strong>{points}</strong> loyalty {points === 1 ? 'point' : 'points'} when
          this order is completed (1 point for every {formatNaira(POINTS_PER_NAIRA)} of food,
          delivery excluded).
        </p>
      </div>

      {/* "form" links this button to the checkout form, even though it sits outside it.
          Wide screens only: on phones and tablets the same button lives in <CheckoutPayBar />. */}
      <Button
        type="submit"
        form="checkout-form"
        size="lg"
        className="w-full max-lg:hidden"
        disabled={isSubmitting}
      >
        {payButtonLabel({ cardPayment, isSubmitting, total })}
      </Button>
    </aside>
  );
}
