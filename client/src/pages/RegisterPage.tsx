import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useLocation } from 'react-router';
import { AuthError } from '../api/auth-errors';
import { getErrorMessage } from '../api/errors';
import { Button } from '../components/ui/Button';
import { TextField } from '../components/ui/TextField';
import { useRegister } from '../features/auth/auth-mutations';
import { registerDefaults, registerSchema } from '../features/auth/auth-schemas';
import type { RegisterFormValues } from '../features/auth/auth-schemas';
import { AuthShell } from '../features/auth/AuthShell';
import { useAuth } from '../features/auth/useAuth';
import { normalizePhone } from '../lib/phone';
import { getSafeRedirect } from '../lib/safe-redirect';
import { usePageTitle } from '../lib/use-page-title';

export function RegisterPage() {
  usePageTitle('Create account');

  const location = useLocation();
  const { status } = useAuth();
  const signUp = useRegister();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: registerDefaults,
    mode: 'onTouched',
  });

  // Registering signs the new customer in, so this sends them on to the page they wanted (or home)
  if (status === 'authenticated') {
    return <Navigate to={getSafeRedirect(location.state)} replace />;
  }

  // Account created: the customer confirms their email address before they can sign in
  if (signUp.isSuccess) {
    return (
      <AuthShell
        title="Check your inbox"
        subtitle={`We sent a confirmation link to ${signUp.variables?.email ?? 'your email address'}.`}
        footer={
          <>
            Confirmed already?{' '}
            <Link
              to="/login"
              state={location.state}
              className="font-semibold text-primary hover:underline"
            >
              Log in
            </Link>
          </>
        }
      >
        <div role="status" className="rounded-xl border bg-muted p-4 text-sm">
          Open the link in the email to confirm your address. Then you can log in and check out.
        </div>
      </AuthShell>
    );
  }

  const onSubmit = (values: RegisterFormValues) => {
    // confirmPassword is only for the form; the server never needs it
    signUp.mutate({
      fullName: values.fullName,
      email: values.email,
      phone: normalizePhone(values.phone), // "0801 234 5678" is sent as "08012345678"
      password: values.password,
    });
  };

  const submitError = signUp.isError
    ? signUp.error instanceof AuthError
      ? signUp.error.message
      : getErrorMessage(signUp.error)
    : null;

  const passwordType = showPassword ? 'text' : 'password';

  return (
    <AuthShell
      title="Create your account"
      subtitle="Order faster, track your meals and earn loyalty points."
      footer={
        <>
          Already have an account?{' '}
          <Link
            to="/login"
            state={location.state}
            className="font-semibold text-primary hover:underline"
          >
            Log in
          </Link>
        </>
      }
    >
      <p role="note" className="mb-4 rounded-xl border bg-muted p-3 text-sm">
        Please create your account with a <strong>Gmail address</strong>. Confirmation emails do not
        reach Outlook or Yahoo addresses yet.
      </p>

      <form
        noValidate
        onSubmit={(event) => void handleSubmit(onSubmit)(event)}
        className="space-y-4"
      >
        <fieldset disabled={signUp.isPending} className="space-y-4">
          <TextField
            label="Full name"
            autoComplete="name"
            error={errors.fullName?.message}
            {...register('fullName')}
          />
          <TextField
            label="Email"
            type="email"
            inputMode="email"
            autoComplete="email"
            error={errors.email?.message}
            {...register('email')}
          />
          <TextField
            label="Phone number"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            hint="So the restaurant can reach you about your order"
            error={errors.phone?.message}
            {...register('phone')}
          />
          <TextField
            label="Password"
            type={passwordType}
            autoComplete="new-password"
            hint="At least 8 characters, with a letter and a number"
            error={errors.password?.message}
            {...register('password')}
          />
          <TextField
            label="Confirm password"
            type={passwordType}
            autoComplete="new-password"
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={showPassword}
              onChange={(event) => setShowPassword(event.target.checked)}
              className="size-4 accent-primary"
            />
            Show passwords
          </label>
        </fieldset>

        {submitError ? (
          <div
            role="alert"
            className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm font-medium"
          >
            {submitError}
          </div>
        ) : null}

        <Button type="submit" size="lg" className="w-full" loading={signUp.isPending}>
          Create account
        </Button>
      </form>

      <p className="text-xs text-muted-foreground">
        This is a demo app. Please do not use a password you use anywhere else.
      </p>
    </AuthShell>
  );
}
