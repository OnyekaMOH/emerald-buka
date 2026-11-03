import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router';
import { Container } from '../../components/layout/Container';
import { buttonStyles } from '../../components/ui/button-styles';
import { EmptyState } from '../../components/ui/EmptyState';
import { usePageTitle } from '../../lib/use-page-title';

/** Shown to a signed-in person who opens a page their role is not allowed to see (for example /admin) */
export function ForbiddenScreen() {
  usePageTitle('Access denied');

  return (
    <Container className="py-12 sm:py-16">
      <EmptyState
        icon={ShieldAlert}
        title="You do not have access to this page"
        description="This area is only for the restaurant team. If you think this is a mistake, please contact the restaurant."
      >
        <Link to="/" className={buttonStyles()}>
          Back to home
        </Link>
      </EmptyState>
    </Container>
  );
}
