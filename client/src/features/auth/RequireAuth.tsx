import { Navigate, Outlet, useLocation } from 'react-router';
import type { UserRole } from '../../api/auth-types';
import { Container } from '../../components/layout/Container';
import { Spinner } from '../../components/ui/Spinner';
import { ForbiddenScreen } from './ForbiddenScreen';
import { useAuth } from './useAuth';

/**
 * A "guard" route. Pages placed inside it need a signed-in person (and optionally a role).
 *
 * IMPORTANT: this protects the SCREEN only, to give honest people a good experience. A guard in the
 * browser is NOT security: anyone can change browser code. The real server must check the login and
 * the role on every request (Phase 5). Never put anything secret in a page just because it is guarded.
 */
export function RequireAuth({ role }: { role?: UserRole }) {
  const { user, status } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return (
      <Container className="grid min-h-[50vh] place-items-center">
        <Spinner label="Checking your session" className="size-8 text-primary" />
      </Container>
    );
  }

  if (!user) {
    // Remember the page they wanted, so we can bring them back after they sign in
    return (
      <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />
    );
  }

  if (role && user.role !== role) return <ForbiddenScreen />;

  return <Outlet />;
}
