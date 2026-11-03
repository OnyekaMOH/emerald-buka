import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { login, logout, register } from '../../api/auth';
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

/** Registering also signs the new customer in (they are not asked to log in again) */
export function useRegister() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: register,
    onSuccess: (user) => setSignedInUser(queryClient, user),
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
