import { Skeleton } from '../../components/ui/Skeleton';

export function MealCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border bg-card shadow-soft">
      <Skeleton className="aspect-[4/3] w-full rounded-none" />
      <div className="space-y-3 p-4">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-6 w-3/4" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="mt-2 h-7 w-24" />
      </div>
    </div>
  );
}
