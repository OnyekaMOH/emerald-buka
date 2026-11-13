import { zodResolver } from '@hookform/resolvers/zod';
import { Info, ShoppingBag } from 'lucide-react';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { getErrorMessage } from '../api/errors';
import { OrderRejectedError } from '../api/orders';
import { Container } from '../components/layout/Container';
import { buttonStyles } from '../components/ui/button-styles';
import { EmptyState } from '../components/ui/EmptyState';
import { TextField } from '../components/ui/TextField';
import { useCart } from '../features/cart/cart-context';
import { buildOrderInput } from '../features/checkout/build-order-input';
import { checkoutDefaults, checkoutSchema } from '../features/checkout/checkout-schema';
import type { CheckoutFormValues } from '../features/checkout/checkout-schema';
import { CheckoutSummary } from '../features/checkout/CheckoutSummary';
import { FulfillmentChoice } from '../features/checkout/FulfillmentChoice';
import { usePlaceOrder } from '../features/checkout/usePlaceOrder';

export function CheckoutPage() {
  const { lines } = useCart();
  const placeOrder = usePlaceOrder();

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: checkoutDefaults,
    mode: 'onTouched', // show a field's error after the person leaves it, then keep it up to date
  });

  const fulfillment = watch('fulfillment');
  const isDelivery = fulfillment === 'DELIVERY';

  // Put "Checkout" in the browser tab, and restore the old title when leaving the page
  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Checkout | Emerald Buka';
    return () => {
      document.title = previousTitle;
    };
  }, []);

  if (lines.length === 0) {
    return (
      <Container className="py-12 sm:py-16">
        <EmptyState
          icon={ShoppingBag}
          title="You have nothing to check out yet"
          description="Add a meal to your cart first, then come back here."
        >
          <Link to="/menu" className={buttonStyles()}>
            Browse the menu
          </Link>
        </EmptyState>
      </Container>
    );
  }

  const onSubmit = (values: CheckoutFormValues) => {
    // Only the order details go out: no prices, and never the card fields (see build-order-input.ts)
    placeOrder.mutate(buildOrderInput(values, lines));
  };

  const submitError = placeOrder.isError
    ? placeOrder.error instanceof OrderRejectedError
      ? placeOrder.error.message
      : getErrorMessage(placeOrder.error)
    : null;

  return (
    <Container className="space-y-8 py-8 sm:py-10">
      <header className="space-y-1">
        <h1 className="text-3xl font-extrabold sm:text-4xl">Checkout</h1>
        <p className="text-muted-foreground">Almost there. Choose how you want it and pay.</p>
      </header>

      <div className="grid gap-8 lg:grid-cols-[1fr_24rem] lg:items-start">
        {/* noValidate: our Zod rules show the messages, not the browser's default pop-ups */}
        <form
          id="checkout-form"
          noValidate
          onSubmit={(event) => void handleSubmit(onSubmit)(event)}
          className="space-y-8"
        >
          {/* While the order is being sent, every field is switched off (no double submit) */}
          <fieldset disabled={placeOrder.isPending} className="space-y-8">
            <FulfillmentChoice register={register} />

            <fieldset className="space-y-4">
              <legend className="text-lg font-extrabold">2. Your details</legend>
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField
                  label="Full name"
                  autoComplete="name"
                  error={errors.fullName?.message}
                  {...register('fullName')}
                />
                <TextField
                  label="Phone number"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="0801 234 5678"
                  error={errors.phone?.message}
                  {...register('phone')}
                />
              </div>

              {isDelivery ? (
                <div className="space-y-4">
                  <TextField
                    label="Delivery address"
                    autoComplete="street-address"
                    hint="House number, street and area"
                    error={errors.address?.message}
                    {...register('address')}
                  />
                  <TextField
                    label="Landmark or instructions (optional)"
                    hint="For example: green gate, call when you arrive"
                    error={errors.deliveryNote?.message}
                    {...register('deliveryNote')}
                  />
                </div>
              ) : null}
            </fieldset>

            <fieldset className="space-y-4">
              <legend className="text-lg font-extrabold">3. Payment</legend>

              <div className="flex gap-3 rounded-xl border border-primary/40 bg-primary/10 p-4 text-sm">
                <Info className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
                <p>
                  <strong>Demo payment.</strong> No real money is taken and no real payment gateway
                  is connected. Please <strong>do not type a real card number</strong>. Use any test
                  number, for example 1234 5678 9012 3456.
                </p>
              </div>

              {/* autoComplete="off": stops the browser offering to fill in a REAL saved card */}
              <TextField
                label="Name on card"
                autoComplete="off"
                error={errors.cardName?.message}
                {...register('cardName')}
              />
              <TextField
                label="Card number"
                inputMode="numeric"
                autoComplete="off"
                placeholder="1234 5678 9012 3456"
                error={errors.cardNumber?.message}
                {...register('cardNumber')}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField
                  label="Expiry (MM/YY)"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="12/35"
                  maxLength={5}
                  error={errors.expiry?.message}
                  {...register('expiry')}
                />
                <TextField
                  label="Security code (CVV)"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="123"
                  maxLength={4}
                  error={errors.cvv?.message}
                  {...register('cvv')}
                />
              </div>
            </fieldset>
          </fieldset>

          {/* role="alert": screen readers announce the problem straight away */}
          {submitError ? (
            <div
              role="alert"
              className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm font-medium"
            >
              <p>{submitError}</p>
              <p className="mt-1 font-normal text-muted-foreground">
                Your cart is safe. You can fix the problem and press Place order again.
              </p>
            </div>
          ) : null}
        </form>

        <div className="lg:sticky lg:top-24">
          <CheckoutSummary fulfillment={fulfillment} isSubmitting={placeOrder.isPending} />
        </div>
      </div>
    </Container>
  );
}
