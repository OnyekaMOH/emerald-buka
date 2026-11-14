import { Link } from 'react-router';
import { useAuth } from '../../features/auth/useAuth';
import { SITE } from '../../lib/constants';
import { Container } from './Container';
import { Logo } from './Logo';

/** inline-flex + padding: a comfortable tap target on phones */
const footerLink =
  'inline-flex rounded-md py-1.5 underline-offset-4 transition-colors hover:text-foreground hover:underline';

export function Footer() {
  // Someone who is already signed in gets a link to their account, not to the login page
  const { user } = useAuth();

  return (
    <footer className="border-t bg-muted/40">
      <Container className="grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1.2fr]">
        <div className="space-y-3 sm:col-span-2 lg:col-span-1">
          <Logo />
          <p className="max-w-xs text-sm text-muted-foreground">{SITE.tagline}</p>
        </div>

        <nav aria-label="Footer" className="space-y-3">
          <h2 className="text-sm font-bold">Explore</h2>
          <ul className="-my-1 text-sm text-muted-foreground">
            <li>
              <Link className={footerLink} to="/menu">
                Menu
              </Link>
            </li>
            <li>
              <Link className={footerLink} to="/orders">
                Track an order
              </Link>
            </li>
            <li>
              <Link className={footerLink} to="/cart">
                Cart
              </Link>
            </li>
            <li>
              {user ? (
                <Link className={footerLink} to="/account">
                  My account
                </Link>
              ) : (
                <Link className={footerLink} to="/login">
                  Log in
                </Link>
              )}
            </li>
          </ul>
        </nav>

        <div className="space-y-3">
          <h2 className="text-sm font-bold">Visit or contact us</h2>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li className="break-words">{SITE.address}</li>
            <li>{SITE.phone}</li>
            <li className="break-all">{SITE.email}</li>
            <li>{SITE.hours}</li>
          </ul>
        </div>
      </Container>

      <div className="border-t">
        <Container className="py-5 text-xs text-muted-foreground">
          © {new Date().getFullYear()} {SITE.name}. All rights reserved.
        </Container>
      </div>
    </footer>
  );
}
