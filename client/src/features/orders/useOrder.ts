import { useQuery } from '@tanstack/react-query';
import { OrderNotFoundError, getOrder } from '../../api/orders';
import { isFinalStatus } from '../../lib/order-status';
import { useAuth } from '../auth/useAuth';

/** Query keys in one place so cache updates can never mistype them */
export const orderKeys = {
  order: (orderNumber: string) => ['order', orderNumber] as const,
  mine: ['orders', 'mine'] as const,
  all: ['orders', 'all'] as const,
};

/** How often an unfinished order is re-checked (no GPS and no live connection, as the project brief says) */
export const POLL_INTERVAL_MS = 5_000;

export function useOrder(orderNumber: string | undefined) {
  // The restaurant team may open ANY order, so their request goes to the admin address.
  // This only picks the address: the server checks the role itself on every request.
  const { user, status } = useAuth();
  const asAdmin = user?.role === 'ADMIN';

  return useQuery({
    queryKey: orderKeys.order(orderNumber ?? ''),
    queryFn: () => getOrder(orderNumber ?? '', { asAdmin }),
    enabled: Boolean(orderNumber) && status !== 'loading',
    // "Not found" will not fix itself, so do not retry it. Real failures get one retry.
    retry: (failureCount, error) => !(error instanceof OrderNotFoundError) && failureCount < 1,
    // Keep checking every few seconds until the order is finished or the lookup has failed.
    // (TanStack pauses this by itself while the browser tab is in the background.)
    refetchInterval: (query) =>
      query.state.status === 'error' || isFinalStatus(query.state.data?.status)
        ? false
        : POLL_INTERVAL_MS,
  });
}
