import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useLocation } from 'react-router';
import { getDemoAccounts } from '../api/auth';
import { AuthError } from '../api/auth-errors';
import { getErrorMessage } from '../api/errors';
import { Button } from '../components/ui/Button';
import { TextField } from '../components/ui/TextField';
import { useLogin } from '../features/auth/auth-mutations';
import { loginDefaults, loginSchema } from '../features/auth/auth-schemas';
import type { LoginFormValues } from '../features/auth/auth-schemas';
import { AuthShell } from '../features/auth/AuthShell';
import { useAuth } from '../features/auth/useAuth';
import { getSafeRedirect } from '../lib/safe-redirect';
import { usePageTitle } from '../lib/use-page-title';

export function LoginPage() {
  usePageTitle('Log in');

  const location = useLocation();
  const { status } = useAuth();
  const signIn = useLogin();
  const [showPassword, setShowPassword] = useState(false);
  const demoAccounts = getDemoAccounts();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: loginDefaults,
    mode: 'onTouched',
  });

  // Already signed in (or just signed in): go back to the page they wanted, or to home
  if (status === 'authenticated') {
    return <Navigate to={getSafeRedirect(location.state)} replace />;
  }

  const onSubmit = (values: LoginFormValues) => {
    signIn.mutate(values);
  };

  const submitError = signIn.isError
    ? signIn.error instanceof AuthError
      ? signIn.error.message
      : getErrorMessage(signIn.error)
    : null;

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
            {...register('email')}
          />
          <TextField
            label="Password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            error={errors.password?.message}
            {...register('password')}
          />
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
        {submitError ? (
          <div
            role="alert"
            className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm font-medium"
          >
            {submitError}
          </div>
        ) : null}

        <Button type="submit" size="lg" className="w-full" loading={signIn.isPending}>
          Log in
        </Button>
      </form>

      {demoAccounts.length > 0 ? (
        <div className="space-y-3 border-t pt-4">
          <p className="text-sm font-semibold">
            Demo accounts{' '}
            <span className="font-normal text-muted-foreground">(for the presentation only)</span>
          </p>
          <ul className="space-y-2">
            {demoAccounts.map((account) => (
              <li
                key={account.email}
                className="flex items-center justify-between gap-3 rounded-xl bg-muted p-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-semibold">{account.role === 'ADMIN' ? 'Admin' : 'Customer'}</p>
                  <p className="truncate text-muted-foreground">{account.email}</p>
                  <p className="text-muted-foreground">Password: {account.password}</p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    signIn.reset();
                    reset({ email: account.email, password: account.password });
                  }}
                >
                  Fill in
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </AuthShell>
  );
}
