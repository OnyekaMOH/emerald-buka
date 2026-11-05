import { useMutation, useQueryClient } from '@tanstack/react-query';
import { advanceOrderStatus, cancelOrder } from '../../api/orders';
import type { PlacedOrder } from '../../api/order-types';
import { orderKeys } from './useOrder';

/**
 * After the restaurant changes an order, update the cached copy straight away
 * (the tracking page shows the new status at once) and mark every order list as out of date.
 */
function useOnOrderChanged() {
  const queryClient = useQueryClient();
  return (order: PlacedOrder) => {
    queryClient.setQueryData(orderKeys.order(order.orderNumber), order);
    void queryClient.invalidateQueries({ queryKey: ['orders'] });
  };
}

export function useAdvanceOrder() {
  const onOrderChanged = useOnOrderChanged();
  return useMutation({ mutationFn: advanceOrderStatus, onSuccess: onOrderChanged });
}

export function useCancelOrder() {
  const onOrderChanged = useOnOrderChanged();
  return useMutation({ mutationFn: cancelOrder, onSuccess: onOrderChanged });
}
