import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router';
import { z } from 'zod';
import { AuthError } from '../api/auth-errors';
import { checkResetEmail } from '../api/auth';
import { getErrorMessage } from '../api/errors';
import { sendResetEmail } from '../api/firebase-sign-in';
import { Button } from '../components/ui/Button';
import { TextField } from '../components/ui/TextField';
import { AuthShell } from '../features/auth/AuthShell';
import { usePageTitle } from '../lib/use-page-title';

const emailSchema = z.email('Enter a valid email address.');

/**
 * Forgot password. Step 1: our server checks the address (it must belong to a customer, and the
 * limits apply). Step 2: Firebase sends the reset email, with a link that works once.
 */
export function ForgotPasswordPage() {
  usePageTitle('Reset your password');

  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [alertMessage, setAlertMessage] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFieldError(null);
    setAlertMessage(null);

    const parsed = emailSchema.safeParse(email.trim());
    if (!parsed.success) {
      setFieldError('Enter a valid email address.');
      return;
    }

    setSending(true);
    try {
      await checkResetEmail(parsed.data);
      await sendResetEmail(parsed.data);
      setSent(true);
    } catch (error) {
      if (error instanceof AuthError && error.code === 'EMAIL_NOT_REGISTERED') {
        setFieldError(error.message);
      } else {
        setAlertMessage(error instanceof AuthError ? error.message : getErrorMessage(error));
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter the email you use for orders. We will send a link to choose a new password."
      footer={
        <>
          Remembered it?{' '}
          <Link to="/login" className="font-semibold text-primary hover:underline">
            Log in
          </Link>
        </>
      }
    >
      {sent ? (
        <div role="status" className="rounded-xl border bg-muted p-4 text-sm">
          Reset link sent. Check your inbox. The link expires in 1 hour.
        </div>
      ) : (
        <form noValidate onSubmit={(event) => void onSubmit(event)} className="space-y-4">
          <fieldset disabled={sending} className="space-y-4">
            <TextField
              label="Email"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              error={fieldError ?? undefined}
            />
          </fieldset>

          {alertMessage ? (
            <div
              role="alert"
              className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm font-medium"
            >
              {alertMessage}
            </div>
          ) : null}

          <Button type="submit" size="lg" className="w-full" loading={sending}>
            Send reset link
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
