import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { Link } from 'react-router';
import { buttonStyles } from '../ui/button-styles';
import { Container } from './Container';

interface AppErrorBoundaryProps {
  children: ReactNode;
  /** When this changes (the person went to another page), the error screen goes away */
  resetKey: string;
}

interface AppErrorBoundaryState {
  hasError: boolean;
}

/**
 * A safety net. If a page crashes while drawing itself (a bug nobody expected), the person sees
 * a friendly message instead of a blank white screen. Error boundaries must be class components.
 * The technical details are never shown on screen: they could help an attacker.
 */
export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Only while developing: the console is for the developer, never for the customer
    if (import.meta.env.DEV) console.error(error, info.componentStack);
  }

  componentDidUpdate(previousProps: AppErrorBoundaryProps): void {
    if (this.state.hasError && previousProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  render(): ReactNode {
    if (!this.state.hasError) return this.props.children;

    return (
      <Container className="py-16 sm:py-24">
        <div role="alert" className="mx-auto max-w-lg space-y-4 text-center">
          <h1 className="text-3xl font-extrabold">Something went wrong on this page</h1>
          <p className="text-muted-foreground">
            It is not your fault. Your cart and orders are safe. Try reloading the page, or go back
            to the home page.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className={buttonStyles()}
            >
              Reload the page
            </button>
            <Link to="/" className={buttonStyles({ variant: 'secondary' })}>
              Go to the home page
            </Link>
          </div>
        </div>
      </Container>
    );
  }
}
