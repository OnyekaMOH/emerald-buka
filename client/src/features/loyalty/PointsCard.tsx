import { Award } from 'lucide-react';
import { LOYALTY_NAIRA_PER_POINT } from '../../lib/constants';
import { formatNaira } from '../../lib/format';
import type { LoyaltySummary } from '../../lib/loyalty';

function pointsText(count: number): string {
  return `${count} ${count === 1 ? 'point' : 'points'}`;
}

/** The big green card with the customer's points balance */
export function PointsCard({ summary }: { summary: LoyaltySummary }) {
  return (
    <section
      aria-label="Loyalty points"
      className="relative overflow-hidden rounded-3xl bg-primary p-6 text-primary-foreground shadow-soft sm:p-8"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 -top-10 size-44 rounded-full bg-primary-foreground/10 blur-2xl"
      />
      <div className="relative space-y-4">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <Award className="size-5" aria-hidden="true" />
          Loyalty points
        </p>

        <p className="font-display text-6xl font-extrabold leading-none">
          {summary.balance}
          <span className="sr-only"> {summary.balance === 1 ? 'point' : 'points'} earned</span>
        </p>

        <p className="text-sm">
          {summary.pending > 0
            ? `+${pointsText(summary.pending)} on the way from ${summary.pendingOrders} ${
                summary.pendingOrders === 1 ? 'order' : 'orders'
              } in progress`
            : 'Complete an order to earn more points.'}
        </p>

        <p className="rounded-xl bg-primary-foreground/10 p-3 text-xs leading-relaxed">
          You earn 1 point for every {formatNaira(LOYALTY_NAIRA_PER_POINT)} you spend on food.
          Delivery fees do not count. Points are added when your order is completed.
        </p>
      </div>
    </section>
  );
}
