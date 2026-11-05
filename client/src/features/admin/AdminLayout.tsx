import { NavLink, Outlet } from 'react-router';
import { Container } from '../../components/layout/Container';
import { cn } from '../../lib/cn';

/**
 * `end: true` on Dashboard means it is highlighted only on /admin itself.
 * Without it, every admin page (which also starts with /admin) would light up Dashboard too.
 */
const sections = [
  { to: '/admin', label: 'Dashboard', end: true },
  { to: '/admin/orders', label: 'Orders', end: false },
  { to: '/admin/menu', label: 'Menu', end: false },
];

/** The frame around every admin page: a small tab bar (Dashboard, Orders, Menu) above the page itself */
export function AdminLayout() {
  return (
    <>
      <div className="border-b bg-card">
        <Container>
          <nav aria-label="Admin sections" className="flex gap-1 overflow-x-auto py-2">
            {sections.map((section) => (
              <NavLink
                key={section.to}
                to={section.to}
                end={section.end}
                className={({ isActive }) =>
                  cn(
                    'shrink-0 rounded-xl px-4 py-2 text-sm font-semibold transition-colors',
                    isActive
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                  )
                }
              >
                {section.label}
              </NavLink>
            ))}
          </nav>
        </Container>
      </div>
      {/* The page for the chosen tab appears here */}
      <Outlet />
    </>
  );
}
