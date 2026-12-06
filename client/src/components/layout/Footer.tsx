import { Link } from 'react-router';
import { useAuth } from '../../features/auth/useAuth';
import { Mail, MapPin } from 'lucide-react';
import { GMAIL_COMPOSE_URL, SITE } from '../../lib/constants';
import { TikTokIcon } from '../ui/TikTokIcon';
import { Container } from './Container';
import { Logo } from './Logo';

/** At least 44 px tall and wide enough to tap comfortably on phones */
const footerLink =
  'inline-flex min-h-11 min-w-11 items-center rounded-md px-1 underline-offset-4 transition-colors hover:text-foreground hover:underline';

/** One row in the contact list: the same height and icon column for every row, so the list lines up */
const rowClass = 'flex min-h-11 items-center gap-3 break-words';
/** A row that is also a link: the whole row is the tap target */
const linkRowClass = `${rowClass} rounded-md underline-offset-4 transition-colors hover:text-foreground hover:underline`;
const iconClass = 'size-4 shrink-0';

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
          <ul className="text-sm text-muted-foreground">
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
          <ul className="text-sm text-muted-foreground">
            <li className={rowClass}>
              <MapPin className={iconClass} aria-hidden="true" />
              <span>{SITE.address}</span>
            </li>
            <li>
              {/* Opens Gmail in a new tab with the restaurant's address already filled in */}
              <a
                href={GMAIL_COMPOSE_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Email us on Gmail: ${SITE.email} (opens in a new tab)`}
                className={linkRowClass}
              >
                <Mail className={iconClass} aria-hidden="true" />
                <span>{SITE.email}</span>
              </a>
            </li>
            {SITE.tiktokUrl ? (
              <li>
                <a
                  href={SITE.tiktokUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Emerald Buka on TikTok (opens in a new tab)"
                  className={linkRowClass}
                >
                  <TikTokIcon className={iconClass} />
                  <span>TikTok: @emerald.buka</span>
                </a>
              </li>
            ) : null}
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
