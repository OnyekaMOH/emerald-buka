import { useQuery } from '@tanstack/react-query';
import { getLoyaltySummary } from '../../api/loyalty';
import { POLL_INTERVAL_MS } from '../orders/useOrder';

/**
 * The key starts with 'orders' on purpose: every order change already refreshes everything under
 * ['orders'] (see order-mutations.ts), so points update the moment an order is completed.
 */
export const loyaltyKey = ['orders', 'loyalty'] as const;

export function useLoyalty() {
  return useQuery({
    queryKey: loyaltyKey,
    queryFn: getLoyaltySummary,
    refetchInterval: POLL_INTERVAL_MS,
  });
}
