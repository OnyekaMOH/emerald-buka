import { NavLink, Outlet } from 'react-router';
import { Container } from '../../components/layout/Container';
import { cn } from '../../lib/cn';

const sections = [
  { to: '/admin/orders', label: 'Orders' },
  { to: '/admin/menu', label: 'Menu' },
];

/** The frame around every admin page: a small tab bar (Orders, Menu) above the page itself */
export function AdminLayout() {
  return (
    <>
      <div className="border-b bg-card">
        <Container>
          <nav aria-label="Admin sections" className="flex gap-1 py-2">
            {sections.map((section) => (
              <NavLink
                key={section.to}
                to={section.to}
                className={({ isActive }) =>
                  cn(
                    'rounded-xl px-4 py-2 text-sm font-semibold transition-colors',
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
