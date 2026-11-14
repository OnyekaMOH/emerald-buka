import { Link } from 'react-router';
import { Badge } from '../../components/ui/Badge';
import { formatDateTime } from '../../lib/format-date';
import type { LoyaltyEntry } from '../../lib/loyalty';

/** The list of orders that added points, newest first */
export function PointsActivity({ entries }: { entries: LoyaltyEntry[] }) {
  if (entries.length === 0) {
    return (
      <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">
        No points yet. Points are added when one of your orders is completed.
      </p>
    );
  }

  return (
    <ul className="divide-y rounded-2xl border bg-card">
      {entries.map((entry) => (
        <li
          key={`${entry.orderNumber ?? 'adjustment'}-${entry.at}`}
          className="flex items-center justify-between gap-3 p-4 text-sm"
        >
          <div className="min-w-0">
            {entry.orderNumber ? (
              <Link to={`/orders/${entry.orderNumber}`} className="font-semibold hover:underline">
                {entry.orderNumber}
              </Link>
            ) : (
              <p className="font-semibold">Adjustment by the restaurant</p>
            )}
            <p className="text-muted-foreground">{formatDateTime(entry.at)}</p>
          </div>
          <Badge tone="accent">
            {entry.points > 0 ? '+' : ''}
            {entry.points} {Math.abs(entry.points) === 1 ? 'point' : 'points'}
          </Badge>
        </li>
      ))}
    </ul>
  );
}
