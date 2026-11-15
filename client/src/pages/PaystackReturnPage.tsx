import { useMutation } from '@tanstack/react-query';
import { CircleAlert, Clock } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { getApiErrorCode, getErrorMessage } from '../api/errors';
import { CARD_REFERENCE_PATTERN, confirmCardPayment } from '../api/payments';
import { Container } from '../components/layout/Container';
import { Button } from '../components/ui/Button';
import { buttonStyles } from '../components/ui/button-styles';
import { Spinner } from '../components/ui/Spinner';
import { useCart } from '../features/cart/cart-context';
import { usePageTitle } from '../lib/use-page-title';

/*
 * The customer arrives here in one of two ways, both with ?reference=EBP-... in the address:
 *   1. The checkout moves here when Paystack's pop-up form reports a payment (the usual way).
 *   2. Paystack's own page sends the browser here (the fallback, when the pop-up could not open).
 * This page asks OUR server to confirm the payment with Paystack. The address alone proves nothing:
 * anyone can type it. Only the server's check with the secret key decides whether an order is made.
 */
export function PaystackReturnPage() {
  usePageTitle('Confirming your payment');

  const [searchParams] = useSearchParams();
  const raw = searchParams.get('reference') ?? searchParams.get('trxref') ?? '';
  // Untrusted text from the address bar: only our own reference shape goes any further
  const reference = CARD_REFERENCE_PATTERN.test(raw) ? raw : null;

  const navigate = useNavigate();
  const { clearCart } = useCart();

  const confirm = useMutation({
    mutationFn: confirmCardPayment,
    onSuccess: (order) => {
      // Leave this page first, then empty the cart (the same order as a demo order)
      navigate(`/order-confirmation/${order.orderNumber}`, {
        replace: true,
        state: { justPlaced: true }, // only this visit may show the "Thank you" wording
      });
      clearCart();
    },
  });

  // Ask once when the page opens. (React's development mode runs effects twice; the ref stops a
  // second request. Even a second request would be harmless: the server returns the same order.)
  const asked = useRef(false);
  const { mutate } = confirm;
  useEffect(() => {
    if (!reference || asked.current) return;
    asked.current = true;
    mutate(reference);
  }, [reference, mutate]);

  if (!reference) {
    return (
      <ReturnShell icon="alert" title="This payment link is not valid">
        <p className="text-muted-foreground">
          Nothing was charged through this page. Your cart is still saved.
        </p>
        <Link to="/checkout" className={buttonStyles()}>
          Back to checkout
        </Link>
      </ReturnShell>
    );
  }

  if (confirm.isError) {
    const code = getApiErrorCode(confirm.error);

    if (code === 'PAYMENT_PENDING') {
      return (
        <ReturnShell icon="clock" title="Your payment is still processing">
          <p className="text-muted-foreground">{getErrorMessage(confirm.error)}</p>
          <Button onClick={() => confirm.mutate(reference)}>Check again</Button>
        </ReturnShell>
      );
    }

    if (code === 'PAYMENT_NOT_COMPLETED') {
      return (
        <ReturnShell icon="alert" title="The payment was not completed">
          <p className="text-muted-foreground">{getErrorMessage(confirm.error)}</p>
          <Link to="/checkout" className={buttonStyles()}>
            Back to checkout
          </Link>
        </ReturnShell>
      );
    }

    // Anything else (no connection, Paystack not answering, a mismatch): never guess, let them retry
    return (
      <ReturnShell icon="alert" title="We could not confirm your payment yet">
        <p className="text-muted-foreground">{getErrorMessage(confirm.error)}</p>
        <p className="text-sm text-muted-foreground">
          If money left your account, nothing is lost: pressing Try again checks the same payment,
          and it can never create two orders.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button onClick={() => confirm.mutate(reference)}>Try again</Button>
          <Link to="/orders" className={buttonStyles({ variant: 'secondary' })}>
            My orders
          </Link>
        </div>
      </ReturnShell>
    );
  }

  // Waiting for the server (and, on success, for the move to the confirmation page)
  return (
    <Container className="grid min-h-[50vh] place-items-center">
      <div className="space-y-3 text-center">
        <Spinner label="Confirming your payment" className="mx-auto size-8 text-primary" />
        <p className="font-semibold">Confirming your payment with Paystack…</p>
        <p className="text-sm text-muted-foreground">Please keep this page open.</p>
      </div>
    </Container>
  );
}

interface ReturnShellProps {
  icon: 'alert' | 'clock';
  title: string;
  children: ReactNode;
}

function ReturnShell({ icon, title, children }: ReturnShellProps) {
  const Icon = icon === 'clock' ? Clock : CircleAlert;
  return (
    <Container className="py-12 sm:py-16">
      <div
        role="alert"
        className="mx-auto max-w-md space-y-4 rounded-2xl border bg-card p-6 text-center"
      >
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-muted text-primary">
          <Icon className="size-6" aria-hidden="true" />
        </span>
        <h1 className="text-2xl font-extrabold">{title}</h1>
        {children}
      </div>
    </Container>
  );
}
