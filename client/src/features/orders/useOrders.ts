import { useQuery } from '@tanstack/react-query';
import { getAllOrders, getMyOrders } from '../../api/orders';
import { POLL_INTERVAL_MS, orderKeys } from './useOrder';

/** The signed-in customer's own orders */
export function useMyOrders() {
  return useQuery({
    queryKey: orderKeys.mine,
    queryFn: getMyOrders,
    refetchInterval: POLL_INTERVAL_MS,
  });
}

/** Every order, for the restaurant team. Re-checked every few seconds so new orders appear by themselves. */
export function useAllOrders() {
  return useQuery({
    queryKey: orderKeys.all,
    queryFn: getAllOrders,
    refetchInterval: POLL_INTERVAL_MS,
  });
}
