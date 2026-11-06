import { Outlet, useLocation } from 'react-router';
import { AppErrorBoundary } from './AppErrorBoundary';
import { Footer } from './Footer';
import { Navbar } from './Navbar';
import { RouteFocus } from './RouteFocus';

export function AppLayout() {
  const { pathname } = useLocation();

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Keyboard users can skip the navbar */}
      <a
        href="#main"
        className="sr-only rounded-xl bg-primary px-4 py-2 font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50"
      >
        Skip to content
      </a>
      <Navbar />
      <RouteFocus />
      {/* tabIndex -1: the page can focus it with code (after a page change) but Tab skips it */}
      <main id="main" tabIndex={-1} className="flex-1 focus-visible:outline-none">
        <AppErrorBoundary resetKey={pathname}>
          <Outlet />
        </AppErrorBoundary>
      </main>
      <Footer />
    </div>
  );
}
