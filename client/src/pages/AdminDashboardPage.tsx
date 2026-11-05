import { ORDER_STATUSES } from '@buka/shared';
import { ArrowRight, BellRing, CircleCheck, Plus } from 'lucide-react';
import { Link } from 'react-router';
import { getErrorMessage } from '../api/errors';
import { Container } from '../components/layout/Container';
import { Badge } from '../components/ui/Badge';
import { buttonStyles } from '../components/ui/button-styles';
import { Card } from '../components/ui/Card';
import { ErrorState } from '../components/ui/ErrorState';
import { Skeleton } from '../components/ui/Skeleton';
import { useAdminMeals } from '../features/admin/useAdminMenu';
import { StatCard } from '../features/admin/StatCard';
import { OrderStatusBadge } from '../features/orders/OrderStatusBadge';
import { useAllOrders } from '../features/orders/useOrders';
import { summarizeDashboard } from '../lib/dashboard';
import { formatNaira } from '../lib/format';
import { formatDateTime } from '../lib/format-date';
import { usePageTitle } from '../lib/use-page-title';

/**
 * The first screen the restaurant team sees at /admin: what needs attention, today's numbers,
 * the state of the menu, and the newest orders. It reuses the order and menu queries the other
 * admin pages already use, so the numbers update by themselves every few seconds.
 */
export function AdminDashboardPage() {
  usePageTitle('Admin: dashboard');
  const ordersQuery = useAllOrders();
  const mealsQuery = useAdminMeals();

  if (ordersQuery.isError || mealsQuery.isError) {
    return (
      <Container className="py-12 sm:py-16">
        <ErrorState
          message={getErrorMessage(ordersQuery.error ?? mealsQuery.error)}
          onRetry={() => {
            void ordersQuery.refetch();
            void mealsQuery.refetch();
          }}
        />
      </Container>
    );
  }

  if (!ordersQuery.data || !mealsQuery.data) {
    return (
      <Container className="py-10 sm:py-14">
        <div aria-busy="true" className="space-y-6">
          <p role="status" className="sr-only">
            Loading the dashboard
          </p>
          <Skeleton className="h-10 w-1/3" />
          <Skeleton className="h-28 w-full" />
          <div className="grid gap-4 sm:grid-cols-3">
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
          </div>
          <Skeleton className="h-48 w-full" />
        </div>
      </Container>
    );
  }

  // "Today" follows the moment the orders were last fetched (pure: no clock read while drawing)
  const summary = summarizeDashboard(
    ordersQuery.data,
    mealsQuery.data,
    new Date(ordersQuery.dataUpdatedAt),
  );

  return (
    <Container className="py-10 sm:py-14">
      <div className="space-y-10">
        <header className="space-y-2">
          <Badge tone="accent">Restaurant team</Badge>
          <h1 className="text-3xl font-extrabold">Dashboard</h1>
          <p className="text-muted-foreground">
            A quick look at your restaurant. This page updates by itself.
          </p>
        </header>

        {/* Needs attention. aria-live: a screen reader hears when a new order arrives. */}
        <section aria-labelledby="attention-heading" aria-live="polite">
          <h2 id="attention-heading" className="sr-only">
            Needs attention
          </h2>
          {summary.waiting > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-primary p-6 text-primary-foreground shadow-soft">
              <div className="flex items-center gap-4">
                <BellRing className="size-8 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-display text-2xl font-extrabold">
                    {summary.waiting} new {summary.waiting === 1 ? 'order is' : 'orders are'}{' '}
                    waiting
                  </p>
                  <p className="text-sm">Start them from the Orders page.</p>
                </div>
              </div>
              <Link
                to="/admin/orders"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-background px-5 text-sm font-semibold text-foreground transition-opacity hover:opacity-90"
              >
                Open orders
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <div className="flex items-center gap-4 rounded-2xl border bg-card p-6">
              <CircleCheck className="size-8 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <p className="font-display text-xl font-extrabold">You are all caught up</p>
                <p className="text-sm text-muted-foreground">No new orders are waiting.</p>
              </div>
            </div>
          )}
        </section>

        {/* Today */}
        <section aria-labelledby="today-heading" className="space-y-3">
          <h2 id="today-heading" className="text-lg font-bold">
            Today
          </h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Orders today" value={summary.ordersToday} />
            <StatCard
              label="Sales today"
              value={formatNaira(summary.salesToday)}
              hint="Cancelled orders left out. Delivery fees included."
            />
            <StatCard label="In progress now" value={summary.inProgress} />
          </div>
        </section>

        {/* Orders by status */}
        <section aria-labelledby="status-heading" className="space-y-3">
          <h2 id="status-heading" className="text-lg font-bold">
            Orders by status
          </h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {ORDER_STATUSES.map((status) => (
              <li key={status}>
                <Card className="flex items-center justify-between gap-3">
                  <OrderStatusBadge status={status} />
                  <p className="font-display text-2xl font-extrabold">
                    {summary.statusCounts[status]}
                  </p>
                </Card>
              </li>
            ))}
          </ul>
        </section>

        {/* Menu health */}
        <section aria-labelledby="menu-heading" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="menu-heading" className="text-lg font-bold">
              Menu
            </h2>
            <div className="flex flex-wrap gap-2">
              <Link to="/admin/menu" className={buttonStyles({ variant: 'secondary', size: 'sm' })}>
                Manage menu
              </Link>
              <Link to="/admin/menu/new" className={buttonStyles({ size: 'sm' })}>
                <Plus className="size-4" aria-hidden="true" />
                Add a meal
              </Link>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Meals" value={summary.totalMeals} />
            <StatCard label="Sold out" value={summary.soldOutMeals.length} />
            <StatCard label="Hidden from customers" value={summary.hiddenCount} />
          </div>

          {summary.soldOutMeals.length > 0 ? (
            <Card className="space-y-3">
              <p className="text-sm font-semibold">Sold out right now</p>
              <ul className="divide-y">
                {summary.soldOutMeals.map((meal) => (
                  <li
                    key={meal.id}
                    className="flex items-center justify-between gap-3 py-2 text-sm"
                  >
                    <span className="min-w-0 truncate">{meal.name}</span>
                    <Link
                      to={`/admin/menu/${meal.id}/edit`}
                      className="shrink-0 font-semibold text-primary hover:underline"
                    >
                      Edit
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          ) : (
            <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">
              Everything on the menu is in stock.
            </p>
          )}
        </section>

        {/* Recent orders */}
        <section aria-labelledby="recent-heading" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="recent-heading" className="text-lg font-bold">
              Newest orders
            </h2>
            <Link to="/admin/orders" className="text-sm font-semibold text-primary hover:underline">
              View all orders
            </Link>
          </div>

          {summary.recentOrders.length === 0 ? (
            <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">
              No orders yet. New orders will appear here as soon as customers place them.
            </p>
          ) : (
            <ul className="divide-y rounded-2xl border bg-card">
              {summary.recentOrders.map((order) => (
                <li
                  key={order.orderNumber}
                  className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/orders/${order.orderNumber}`}
                        className="font-display font-extrabold hover:underline"
                      >
                        {order.orderNumber}
                      </Link>
                      <OrderStatusBadge status={order.status} />
                    </div>
                    <p className="truncate text-muted-foreground">
                      {order.fullName} · {formatDateTime(order.placedAt)}
                    </p>
                  </div>
                  <p className="font-semibold text-primary">{formatNaira(order.total)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </Container>
  );
}
