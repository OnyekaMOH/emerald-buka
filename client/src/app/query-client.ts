import { QueryClient } from '@tanstack/react-query';
import { onSessionExpired } from '../api/http';
import { authKeys } from '../features/auth/auth-keys';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000, // data counts as fresh for 1 minute
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

/*
 * The server refused to renew the login (see api/http.ts). If this browser believed someone was
 * signed in, forget them and drop every private answer, exactly like pressing "Log out".
 * A visitor who was never signed in is left alone, so nothing is refetched for them.
 */
onSessionExpired(() => {
  if (!queryClient.getQueryData(authKeys.me)) return;
  queryClient.setQueryData(authKeys.me, null);
  void queryClient.resetQueries({
    predicate: (query) => query.queryKey[0] !== authKeys.me[0],
  });
});
