import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router';
import { AuthError } from '../api/auth-errors';
import { getErrorMessage } from '../api/errors';
import { Button } from '../components/ui/Button';
import { TextField } from '../components/ui/TextField';
import { useGoogleLogin, useLogin } from '../features/auth/auth-mutations';
import { loginDefaults, loginSchema } from '../features/auth/auth-schemas';
import type { LoginFormValues } from '../features/auth/auth-schemas';
import { AuthShell } from '../features/auth/AuthShell';
import { useAuth } from '../features/auth/useAuth';
import { getPostLoginPath } from '../lib/safe-redirect';
import { usePageTitle } from '../lib/use-page-title';

/** The Google "G" logo, in Google's own colours */
function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M45.1 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8c-.5 2.7-2.1 5-4.4 6.6v5.5h7.1c4.2-3.8 6.6-9.5 6.6-16.1z"
      />
      <path
        fill="#34A853"
        d="M24 46c6 0 11-2 14.6-5.4l-7.1-5.5c-2 1.3-4.5 2.1-7.5 2.1-5.8 0-10.6-3.9-12.4-9.1H4.3v5.7C7.9 41 15.3 46 24 46z"
      />
      <path
        fill="#FBBC05"
        d="M11.6 28.1c-.5-1.3-.7-2.7-.7-4.1s.3-2.8.7-4.1v-5.7H4.3C2.8 17.1 2 20.5 2 24s.8 6.9 2.3 9.8l7.3-5.7z"
      />
      <path
        fill="#EA4335"
        d="M24 10.8c3.3 0 6.2 1.1 8.5 3.3l6.3-6.3C34.9 4.2 29.9 2 24 2 15.3 2 7.9 7 4.3 14.2l7.3 5.7c1.8-5.2 6.6-9.1 12.4-9.1z"
      />
    </svg>
  );
}

/** Appears only if sign-in is still running after 5 seconds (the note disappears with the wait) */
function SlowSignInNote() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), 5000);
    return () => window.clearTimeout(timer);
  }, []);
  if (!slow) return null;
  return (
    <p role="status" className="text-sm text-muted-foreground">
      Still signing you in. This is taking longer than usual.
    </p>
  );
}

export function LoginPage() {
  usePageTitle('Log in');

  const location = useLocation();
  const [searchParams] = useSearchParams();
  // The confirmation link returns here with ?confirmed=1
  const justConfirmed = searchParams.get('confirmed') === '1';
  const { user, status } = useAuth();
  const signIn = useLogin();
  const google = useGoogleLogin();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: loginDefaults,
    mode: 'onTouched',
  });

  // Already signed in (or just signed in): admins go to the dashboard; customers go back to the
  // page they wanted, or to home
  if (status === 'authenticated') {
    return <Navigate to={getPostLoginPath(user?.role, location.state)} replace />;
  }

  const onSubmit = (values: LoginFormValues) => {
    signIn.mutate(values);
  };

  const submitError = signIn.isError
    ? signIn.error instanceof AuthError
      ? signIn.error.message
      : getErrorMessage(signIn.error)
    : null;
  // A wrong email or password is shown in red on the fields themselves; other problems in an alert
  const wrongCredentials =
    signIn.error instanceof AuthError && signIn.error.code === 'INVALID_CREDENTIALS';
  const googleMessage = google.isError
    ? google.error instanceof AuthError
      ? google.error.message
      : getErrorMessage(google.error)
    : null;
  const alertMessage = (submitError && !wrongCredentials ? submitError : null) ?? googleMessage;

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in to check out and track your orders."
      footer={
        <>
          New here?{' '}
          <Link
            to="/register"
            state={location.state}
            className="font-semibold text-primary hover:underline"
          >
            Create an account
          </Link>
        </>
      }
    >
      {justConfirmed ? (
        <p role="status" className="mb-4 rounded-xl border bg-muted p-3 text-sm">
          Your email is confirmed. Log in to continue.
        </p>
      ) : null}

      <form
        noValidate
        onSubmit={(event) => void handleSubmit(onSubmit)(event)}
        className="space-y-4"
      >
        {/* While signing in, every field is switched off (no double submit) */}
        <fieldset disabled={signIn.isPending} className="space-y-4">
          <TextField
            label="Email"
            type="email"
            inputMode="email"
            autoComplete="email"
            error={errors.email?.message}
            invalid={wrongCredentials}
            {...register('email')}
          />
          <div className="space-y-1.5">
            <TextField
              label="Password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              error={errors.password?.message ?? (wrongCredentials ? submitError : undefined)}
              invalid={wrongCredentials}
              {...register('password')}
            />
            <div className="flex justify-end">
              <Link
                to="/forgot-password"
                className="inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline"
              >
                Forgot password?
              </Link>
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={showPassword}
              onChange={(event) => setShowPassword(event.target.checked)}
              className="size-4 accent-primary"
            />
            Show password
          </label>
        </fieldset>

        {/* role="alert": screen readers announce the problem straight away */}
        {alertMessage ? (
          <div
            role="alert"
            className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm font-medium"
          >
            {alertMessage}
          </div>
        ) : null}

        {signIn.isPending ? <SlowSignInNote /> : null}

        <Button type="submit" size="lg" className="w-full" loading={signIn.isPending}>
          Log in
        </Button>
      </form>

      <div className="mt-4 space-y-3">
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          or
          <span className="h-px flex-1 bg-border" />
        </div>
        <Button
          type="button"
          variant="secondary"
          size="lg"
          className="w-full"
          loading={google.isPending}
          onClick={() => google.mutate()}
        >
          <GoogleIcon />
          Continue with Google
        </Button>
      </div>
    </AuthShell>
  );
}
