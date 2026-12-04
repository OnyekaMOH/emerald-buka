import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { getErrorMessage } from '../api/errors';
import { Button } from '../components/ui/Button';
import { TextField } from '../components/ui/TextField';
import { useFinishEmailLink } from '../features/auth/auth-mutations';
import { AuthShell } from '../features/auth/AuthShell';
import { getPostLoginPath } from '../lib/safe-redirect';
import { usePageTitle } from '../lib/use-page-title';

/**
 * Opened from the sign-in link email, on any device. The link signs the customer in with no password.
 * Only a device that does not know the email is asked for it.
 */
export function FinishSignInPage() {
  usePageTitle('Confirm your sign-in');

  const navigate = useNavigate();
  const finish = useFinishEmailLink();
  const [needsEmail, setNeedsEmail] = useState(false);
  const [email, setEmail] = useState('');
  const started = useRef(false);

  // Runs once. The sign-in link can only be used once, so a second run would fail.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    finish
      .mutateAsync(undefined)
      .then((result) => {
        if (result === null) {
          navigate('/login', { replace: true }); // not a sign-in link: nothing to do here
        } else if ('needsEmail' in result) {
          setNeedsEmail(true);
        } else {
          navigate(getPostLoginPath(result.role, undefined), { replace: true });
        }
      })
      .catch(() => undefined); // the error is shown below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    finish
      .mutateAsync(email)
      .then((result) => {
        if (result && !('needsEmail' in result)) {
          navigate(getPostLoginPath(result.role, undefined), { replace: true });
        }
      })
      .catch(() => undefined);
  };

  return (
    <AuthShell
      title={needsEmail ? 'Confirm your email' : 'Signing you in'}
      subtitle={
        needsEmail
          ? 'Type the email address you registered with to finish signing in.'
          : 'This only takes a moment.'
      }
    >
      {finish.isError ? (
        <p role="alert" className="rounded-xl border p-3 text-sm text-destructive">
          {getErrorMessage(finish.error)}
        </p>
      ) : null}

      {needsEmail ? (
        <form noValidate onSubmit={onSubmit} className="space-y-4">
          <TextField
            label="Email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <Button type="submit" className="w-full" disabled={finish.isPending}>
            Continue
          </Button>
        </form>
      ) : null}
    </AuthShell>
  );
}
