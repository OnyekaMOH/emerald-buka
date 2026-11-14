import { calcDeliveryFee } from '@buka/shared';
import type { FulfillmentType } from '@buka/shared';
import { Button } from '../../components/ui/Button';
import { formatNaira } from '../../lib/format';
import { useCart } from '../cart/cart-context';
import { payButtonLabel } from './CheckoutSummary';

interface CheckoutPayBarProps {
  fulfillment: FulfillmentType;
  isSubmitting: boolean;
  cardPayment: boolean;
}

/**
 * PHONES AND TABLETS: the total and the Pay button, fixed to the bottom of the screen, so the
 * customer always sees what they will pay and never has to scroll to find the button.
 * From the `lg` width up it is hidden: the order summary beside the form has the button.
 * The total is CALCULATED from the shared rules for display; the server prices the order itself.
 */
export function CheckoutPayBar({ fulfillment, isSubmitting, cardPayment }: CheckoutPayBarProps) {
  const { subtotal } = useCart();
  const total = subtotal + calcDeliveryFee(fulfillment);

  return (
    <div
      // env(safe-area-inset-bottom): keeps the button clear of the home bar on newer phones
      className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-lift supports-[backdrop-filter]:bg-background/85 supports-[backdrop-filter]:backdrop-blur-lg lg:hidden"
    >
      <div className="mx-auto flex max-w-xl items-center gap-4">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">
            Total{fulfillment === 'DELIVERY' ? ', with delivery' : ''}
          </p>
          <p className="font-display text-lg font-extrabold tabular-nums text-primary">
            {formatNaira(total)}
          </p>
        </div>
        {/* "form" links this button to the checkout form, even though it sits outside it */}
        <Button
          type="submit"
          form="checkout-form"
          size="lg"
          className="min-w-0 flex-1"
          disabled={isSubmitting}
        >
          {payButtonLabel({ cardPayment, isSubmitting, total })}
        </Button>
      </div>
    </div>
  );
}
