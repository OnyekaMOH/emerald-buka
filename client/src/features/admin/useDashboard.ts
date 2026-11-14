import { useQuery } from '@tanstack/react-query';
import { getDashboardSummary } from '../../api/dashboard';
import { POLL_INTERVAL_MS } from '../orders/useOrder';

/**
 * The key starts with 'orders' on purpose: every order change already refreshes everything under
 * ['orders'] (see order-mutations.ts), so the dashboard updates the moment an order moves.
 */
export const dashboardKey = ['orders', 'dashboard'] as const;

export function useDashboard() {
  return useQuery({
    queryKey: dashboardKey,
    queryFn: getDashboardSummary,
    refetchInterval: POLL_INTERVAL_MS, // new orders appear by themselves
  });
}
