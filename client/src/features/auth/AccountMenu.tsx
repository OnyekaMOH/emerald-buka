import { LogOut, ShieldCheck, User } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { Button } from '../../components/ui/Button';
import { buttonStyles } from '../../components/ui/button-styles';
import { useLogout } from './auth-mutations';
import { useAuth } from './useAuth';
import { NavTooltip } from '../../components/ui/NavTooltip';

interface AccountMenuProps {
  /** "desktop" sits in the top bar; "mobile" sits inside the opened mobile menu */
  variant: 'desktop' | 'mobile';
  /** Called after a link is used or after logging out (the mobile menu closes itself with it) */
  onNavigate?: () => void;
}

function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? fullName;
}

export function AccountMenu({ variant, onNavigate }: AccountMenuProps) {
  const { user, status } = useAuth();
  const logout = useLogout();
  const navigate = useNavigate();

  const handleLogout = () => {
    // Leave the current page FIRST. If the person is still on a page that needs sign-in when the
    // session ends, the app sends them to the login form and remembers that page as "where to go
    // next". The next person to sign in on this computer would then land on it.
    void navigate('/', { replace: true });
    logout.mutate(undefined, {
      onSettled: () => onNavigate?.(),
    });
  };

  if (variant === 'desktop') {
    // While we check the session, show a quiet placeholder so the bar does not jump
    if (status === 'loading') {
      return (
        <span
          aria-hidden="true"
          className="ml-1 hidden h-10 w-20 animate-pulse rounded-xl bg-muted md:block"
        />
      );
    }

    if (!user) {
      return (
        <Link to="/login" className={buttonStyles({ size: 'sm', className: 'ml-1 max-md:hidden' })}>
          Log in
        </Link>
      );
    }

    return (
      <div className="ml-1 hidden items-center gap-1 md:flex">
        {user.role === 'ADMIN' ? (
          <Link to="/admin" className={buttonStyles({ variant: 'ghost', size: 'sm' })}>
            <ShieldCheck className="size-4" aria-hidden="true" />
            Admin
          </Link>
        ) : null}
        <Link
          to="/account"
          aria-label="My account"
          className={buttonStyles({ variant: 'ghost', size: 'sm', className: 'group relative' })}
        >
          <User className="size-4" aria-hidden="true" />
          <span className="hidden max-w-28 truncate lg:inline">{firstName(user.fullName)}</span>
          {/* The name shows under the icon only where the words are hidden */}
          <NavTooltip label="My account" className="lg:hidden" />
        </Link>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleLogout}
          loading={logout.isPending}
          className="group relative"
        >
          <LogOut className="size-4" aria-hidden="true" />
          {/* Icon only on medium screens, where the bar is tight; the words stay for screen readers */}
          <span className="sr-only lg:not-sr-only">Log out</span>
          <NavTooltip label="Log out" className="lg:hidden" />
        </Button>
      </div>
    );
  }

  // ----- mobile -----
  if (status === 'loading') return null;

  if (!user) {
    return (
      <div className="mt-2 grid gap-2">
        <Link to="/login" onClick={onNavigate} className={buttonStyles({ className: 'w-full' })}>
          Log in
        </Link>
        <Link
          to="/register"
          onClick={onNavigate}
          className={buttonStyles({ variant: 'secondary', className: 'w-full' })}
        >
          Create account
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-2 space-y-2 border-t pt-3">
      <Link
        to="/account"
        onClick={onNavigate}
        className="flex h-12 items-center gap-2 rounded-xl px-3.5 font-semibold hover:bg-muted"
      >
        <User className="size-4 shrink-0 text-primary" aria-hidden="true" />
        <span className="truncate">{user.fullName}</span>
      </Link>
      {user.role === 'ADMIN' ? (
        <Link
          to="/admin"
          onClick={onNavigate}
          className={buttonStyles({ variant: 'secondary', className: 'w-full' })}
        >
          <ShieldCheck className="size-4" aria-hidden="true" />
          Admin
        </Link>
      ) : null}
      <Button
        variant="secondary"
        className="w-full"
        onClick={handleLogout}
        loading={logout.isPending}
      >
        <LogOut className="size-4" aria-hidden="true" />
        Log out
      </Button>
    </div>
  );
}
