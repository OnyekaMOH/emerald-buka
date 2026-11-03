import { Link } from 'react-router';
import { Container } from '../components/layout/Container';
import { buttonStyles } from '../components/ui/button-styles';

export function NotFoundPage() {
  return (
    <Container className="grid min-h-[60vh] place-items-center py-16">
      <div className="max-w-md space-y-4 text-center">
        <p className="font-display text-7xl font-extrabold text-primary">404</p>
        <h1 className="text-2xl font-extrabold">This page is not on the menu</h1>
        <p className="text-muted-foreground">
          The page you are looking for does not exist or was moved.
        </p>
        <Link to="/" className={buttonStyles()}>
          Back to home
        </Link>
      </div>
    </Container>
  );
}
