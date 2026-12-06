import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { useCart } from '../../features/cart/cart-context';
import { CartCountBadge } from '../../features/cart/CartCountBadge';
import { ThemeToggle } from '../../features/theme/ThemeToggle';
import { NavTooltip } from '../ui/NavTooltip';
import { cn } from '../../lib/cn';
import { Container } from './Container';
import { Logo } from './Logo';
import { AccountMenu } from '../../features/auth/AccountMenu';

const NAV_LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/menu', label: 'Menu', end: false },
  { to: '/orders', label: 'Track order', end: false },
];

const iconButtonClass =
  'group relative inline-flex size-11 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground';

function navLinkClass({ isActive }: { isActive: boolean }) {
  return cn(
    'inline-flex h-11 items-center rounded-xl px-3.5 text-sm font-semibold transition-colors',
    isActive
      ? 'bg-primary/10 text-primary'
      : 'text-muted-foreground hover:bg-muted hover:text-foreground',
  );
}

export function Navbar() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  // The real cart count (Step 4). The visible number is drawn by <CartCountBadge />.
  const { itemCount } = useCart();

  // Any page change closes the mobile menu (browser Back button included)
  const { pathname } = useLocation();
  const [menuPath, setMenuPath] = useState(pathname);
  if (menuPath !== pathname) {
    setMenuPath(pathname);
    setOpen(false);
  }

  // A hairline shadow appears once the page has scrolled under the bar
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Rotating the phone or widening the window past the mobile size closes the mobile menu
  useEffect(() => {
    if (!open || typeof window.matchMedia !== 'function') return;
    const desktop = window.matchMedia('(min-width: 768px)');
    const onChange = () => {
      if (desktop.matches) setOpen(false);
    };
    if (typeof desktop.addEventListener === 'function') {
      desktop.addEventListener('change', onChange);
      return () => desktop.removeEventListener('change', onChange);
    }
    desktop.addListener(onChange);
    return () => desktop.removeListener(onChange);
  }, [open]);

  // Close the mobile menu with the Escape key
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <header
      className={cn(
        // Browsers without backdrop blur get a nearly solid bar, so text never shows through
        'sticky top-0 z-40 border-b bg-background/95 transition-shadow supports-[backdrop-filter]:bg-background/75 supports-[backdrop-filter]:backdrop-blur-lg',
        scrolled && 'shadow-soft',
      )}
    >
      <Container className="flex h-16 items-center justify-between gap-1 min-[360px]:gap-2 sm:gap-4">
        <Logo />

        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.end} className={navLinkClass}>
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
          <Link
            to="/cart"
            aria-label={`Cart, ${itemCount} ${itemCount === 1 ? 'item' : 'items'}`}
            className={iconButtonClass}
          >
            <ShoppingBag className="size-5" aria-hidden="true" />
            <CartCountBadge />
            <NavTooltip label="Cart" />
          </Link>

          <ThemeToggle />

          <AccountMenu variant="desktop" />

          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls="mobile-menu"
            className={cn(iconButtonClass, 'md:hidden')}
          >
            {open ? (
              <X className="size-5" aria-hidden="true" />
            ) : (
              <Menu className="size-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </Container>

      {open ? (
        <div
          id="mobile-menu"
          className="max-h-[calc(100dvh-4rem)] animate-pop overflow-y-auto overscroll-contain border-t bg-background md:hidden"
        >
          <Container className="flex flex-col gap-1 py-3">
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                onClick={close}
                className={(state) => cn(navLinkClass(state), 'h-12 text-base')}
              >
                {link.label}
              </NavLink>
            ))}
            <AccountMenu variant="mobile" onNavigate={close} />
          </Container>
        </div>
      ) : null}
    </header>
  );
}
