import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { finishEmailLinkSignIn, googleLogin, login, logout, register } from '../../api/auth';
import type { AuthUser } from '../../api/auth-types';
import { authKeys } from './auth-keys';

/**
 * Records who is signed in (or nobody), then resets every OTHER cached answer, so one person's
 * private data (orders, for example) can never show up for the next person on the same device.
 */
function setSignedInUser(queryClient: QueryClient, user: AuthUser | null): void {
  queryClient.setQueryData(authKeys.me, user);
  void queryClient.resetQueries({
    predicate: (query) => query.queryKey[0] !== authKeys.me[0],
  });
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: login,
    onSuccess: (user) => setSignedInUser(queryClient, user),
  });
}

/**
 * Registering does NOT sign the customer in: they first confirm their email address (the link is
 * sent by register). The register page then shows a "check your inbox" message.
 */
export function useRegister() {
  return useMutation({
    mutationFn: register,
  });
}

/** The sign-in link page. Signs the customer in when the link is valid. */
export function useFinishEmailLink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (typedEmail?: string) => finishEmailLinkSignIn(typedEmail),
    onSuccess: (result) => {
      if (result && !('needsEmail' in result)) setSignedInUser(queryClient, result);
    },
  });
}

/** Sign in with Google. A closed Google window gives null, and nothing changes. */
export function useGoogleLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: googleLogin,
    onSuccess: (user) => {
      if (user) setSignedInUser(queryClient, user);
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: logout,
    // onSettled (not onSuccess): even if the server call fails, this browser must forget the person
    onSettled: () => setSignedInUser(queryClient, null),
  });
}
