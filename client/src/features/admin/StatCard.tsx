import { Card } from '../../components/ui/Card';

interface StatCardProps {
  label: string;
  value: string | number;
  /** A short line under the number, for example "cancelled orders left out" */
  hint?: string;
}

/** One number with a label: used on the admin dashboard */
export function StatCard({ label, value, hint }: StatCardProps) {
  return (
    <Card className="space-y-1">
      <p className="text-sm font-semibold text-muted-foreground">{label}</p>
      <p className="font-display text-3xl font-extrabold">{value}</p>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </Card>
  );
}
