import type { ReactNode } from 'react';
import { Container } from '../../components/layout/Container';
import { Card } from '../../components/ui/Card';

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  /** A line under the card, for example "New here? Create an account" */
  footer?: ReactNode;
}

/** The centred card used by the login and register pages */
export function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  return (
    <Container className="grid place-items-center py-10 sm:py-16">
      <div className="w-full max-w-md space-y-6">
        <header className="space-y-1 text-center">
          <h1 className="text-3xl font-extrabold">{title}</h1>
          <p className="text-muted-foreground">{subtitle}</p>
        </header>

        <Card className="space-y-5">{children}</Card>

        {footer ? <p className="text-center text-sm text-muted-foreground">{footer}</p> : null}
      </div>
    </Container>
  );
}
