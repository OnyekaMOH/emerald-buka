import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { Info, Lock, ShoppingBag } from 'lucide-react';
import { useMemo, useState } from 'react';
import { preconnect } from 'react-dom';
import { useForm } from 'react-hook-form';
import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import { Link } from 'react-router';
import { getApiErrorDetail, getErrorMessage } from '../api/errors';
import { OrderRejectedError } from '../api/orders';
import { PAYSTACK_CHECKOUT_ORIGIN, getPaymentProvider } from '../api/payments';
import type { PaymentProvider } from '../api/payments';
import { Container } from '../components/layout/Container';
import { buttonStyles } from '../components/ui/button-styles';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Spinner } from '../components/ui/Spinner';
import { TextField } from '../components/ui/TextField';
import { useCart } from '../features/cart/cart-context';
import { buildOrderInput } from '../features/checkout/build-order-input';
import { checkoutDefaults, makeCheckoutSchema } from '../features/checkout/checkout-schema';
import type { CheckoutFormValues } from '../features/checkout/checkout-schema';
import { CheckoutSummary } from '../features/checkout/CheckoutSummary';
import { FulfillmentChoice } from '../features/checkout/FulfillmentChoice';
import { usePlaceOrder } from '../features/checkout/usePlaceOrder';
import { useStartCardPayment } from '../features/checkout/useStartCardPayment';
import { usePageTitle } from '../lib/use-page-title';

/** Which payment the server offers. Asked once; the answer only changes when the server restarts. */
function usePaymentProvider() {
  return useQuery({
    queryKey: ['payments', 'provider'],
    queryFn: getPaymentProvider,
    staleTime: 5 * 60_000,
  });
}

/**
 * The checkout page decides WHAT to show (empty cart, loading, error) and then hands over to the
 * form. The form is only built once the payment type is known, so its rules never change while
 * someone is typing.
 */
export function CheckoutPage() {
  usePageTitle('Checkout');
  const { lines } = useCart();
  const provider = usePaymentProvider();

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

  if (provider.isPending) {
    return (
      <Container className="grid min-h-[50vh] place-items-center">
        <Spinner label="Preparing checkout" className="size-8 text-primary" />
      </Container>
    );
  }

  if (provider.isError) {
    return (
      <Container className="py-12 sm:py-16">
        <ErrorState
          message={getErrorMessage(provider.error)}
          onRetry={() => void provider.refetch()}
        />
      </Container>
    );
  }

  return <CheckoutForm provider={provider.data} />;
}

function CheckoutForm({ provider }: { provider: PaymentProvider }) {
  const { lines } = useCart();
  const cardPayment = provider === 'paystack';
  // Open the connection to Paystack while the customer is still typing, so its page starts loading
  // sooner after "Pay". This sends no data about the customer or the order: it is only a handshake.
  if (cardPayment) preconnect(PAYSTACK_CHECKOUT_ORIGIN);
  const placeOrder = usePlaceOrder(); // demo payment: places the order at once
  const startPayment = useStartCardPayment(); // Paystack: goes to Paystack's page first

  // ONE demo payment reference per visit to this page, reused on every retry. If a double click or
  // a lost connection sends the order twice, the server answers with the same order, never a second.
  // (With Paystack it is not used: the SERVER makes the Paystack reference.)
  const [paymentReference] = useState(() => `DEMO-${crypto.randomUUID()}`);

  // The rules are fixed for the life of this form (see CheckoutPage)
  const schema = useMemo(() => makeCheckoutSchema(!cardPayment), [cardPayment]);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(schema),
    defaultValues: checkoutDefaults,
    mode: 'onTouched', // show a field's error after the person leaves it, then keep it up to date
  });

  const fulfillment = watch('fulfillment');
  const isDelivery = fulfillment === 'DELIVERY';

  // While Paystack's page is opening, keep everything switched off (isSuccess = leaving the page)
  const isBusy = placeOrder.isPending || startPayment.isPending || startPayment.isSuccess;

  const onSubmit = (values: CheckoutFormValues) => {
    // Only the order details go out: no prices, and never the card fields (see build-order-input.ts)
    const input = buildOrderInput(values, lines, paymentReference);
    if (cardPayment) startPayment.mutate(input);
    else placeOrder.mutate(input);
  };

  const submitError = placeOrder.isError
    ? placeOrder.error instanceof OrderRejectedError
      ? placeOrder.error.message
      : getErrorMessage(placeOrder.error)
    : startPayment.isError
      ? (getApiErrorDetail(startPayment.error) ?? getErrorMessage(startPayment.error))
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
          <fieldset disabled={isBusy} className="space-y-8">
            <FulfillmentChoice register={register} />

            <fieldset className="space-y-4">
              <legend className="text-lg font-extrabold">2. Your details</legend>
              {/* No name box: the order belongs to the signed-in account */}
              <TextField
                label="Phone number"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="0801 234 5678"
                hint="So the restaurant or the rider can reach you about this order"
                error={errors.phone?.message}
                {...register('phone')}
              />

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
              {cardPayment ? (
                <PaystackNotice />
              ) : (
                <DemoCardFields register={register} errors={errors} />
              )}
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
                Your cart is safe. You can fix the problem and try again.
              </p>
            </div>
          ) : null}
        </form>

        <div className="lg:sticky lg:top-24">
          <CheckoutSummary
            fulfillment={fulfillment}
            isSubmitting={isBusy}
            cardPayment={cardPayment}
          />
        </div>
      </div>
    </Container>
  );
}

/** Paystack: no card boxes here at all. The card is typed on Paystack's own secure page. */
function PaystackNotice() {
  return (
    <div className="flex gap-3 rounded-xl border border-primary/40 bg-primary/10 p-4 text-sm">
      <Lock className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
      <div className="space-y-1">
        <p>
          <strong>Pay securely with Paystack.</strong> When you press Pay, you will go to
          Paystack&apos;s page to pay, then come straight back here. Emerald Buka never sees or
          stores your card.
        </p>
        <p className="text-muted-foreground">
          <strong>Test mode:</strong> no real money is taken. Use a Paystack test card, for example
          4084 0840 8408 4081, any future expiry date and any 3-digit CVV. Never use a real card.
        </p>
      </div>
    </div>
  );
}

interface DemoCardFieldsProps {
  register: UseFormRegister<CheckoutFormValues>;
  errors: FieldErrors<CheckoutFormValues>;
}

/** Demo payment (no Paystack key on the server): boxes that are checked, never sent */
function DemoCardFields({ register, errors }: DemoCardFieldsProps) {
  return (
    <>
      <div className="flex gap-3 rounded-xl border border-primary/40 bg-primary/10 p-4 text-sm">
        <Info className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
        <p>
          <strong>Demo payment.</strong> No real money is taken and no real payment gateway is
          connected. Please <strong>do not type a real card number</strong>. Use any test number,
          for example 1234 5678 9012 3456.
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
    </>
  );
}
