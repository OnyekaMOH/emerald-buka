import { useQuery } from '@tanstack/react-query';
import { getCurrentUser } from '../../api/auth';
import type { AuthUser } from '../../api/auth-types';
import { authKeys } from './auth-keys';

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

/**
 * Who is signed in? Asks api/auth.ts once and shares the answer with every component.
 * (If the question itself fails, we treat the person as signed out: the safe choice.)
 */
export function useAuth(): { user: AuthUser | null; status: AuthStatus } {
  const query = useQuery({
    queryKey: authKeys.me,
    queryFn: getCurrentUser,
    staleTime: 5 * 60_000,
    retry: false,
  });

  const user = query.data ?? null;
  const status: AuthStatus = query.isPending ? 'loading' : user ? 'authenticated' : 'anonymous';
  return { user, status };
}
