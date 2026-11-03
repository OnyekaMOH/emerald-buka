import { Link } from "react-router";
import { SITE } from "../../lib/constants";
import { Container } from "./Container";
import { Logo } from "./Logo";

export function Footer() {
  return (
    <footer className="border-t bg-muted/40">
      <Container className="grid gap-10 py-12 md:grid-cols-3">
        <div className="space-y-3">
          <Logo />
          <p className="max-w-xs text-sm text-muted-foreground">{SITE.tagline}</p>
        </div>

        <nav aria-label="Footer" className="space-y-3">
          <h2 className="text-sm font-bold">Explore</h2>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>
              <Link className="hover:text-foreground" to="/menu">
                Menu
              </Link>
            </li>
            <li>
              <Link className="hover:text-foreground" to="/orders">
                Track an order
              </Link>
            </li>
            <li>
              <Link className="hover:text-foreground" to="/cart">
                Cart
              </Link>
            </li>
            <li>
              <Link className="hover:text-foreground" to="/login">
                Log in
              </Link>
            </li>
          </ul>
        </nav>

        <div className="space-y-3">
          <h2 className="text-sm font-bold">Visit or contact us</h2>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>{SITE.address}</li>
            <li>{SITE.phone}</li>
            <li>{SITE.email}</li>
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
