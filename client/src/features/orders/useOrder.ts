import { useQuery } from '@tanstack/react-query';
import { OrderNotFoundError, getOrder } from '../../api/orders';

/** Query keys in one place so cache updates later can never mistype them */
export const orderKeys = {
  order: (orderNumber: string) => ['order', orderNumber] as const,
};

export function useOrder(orderNumber: string | undefined) {
  return useQuery({
    queryKey: orderKeys.order(orderNumber ?? ''),
    queryFn: () => getOrder(orderNumber ?? ''),
    enabled: Boolean(orderNumber),
    // "Not found" will not fix itself, so do not retry it. Real failures get one retry.
    retry: (failureCount, error) => !(error instanceof OrderNotFoundError) && failureCount < 1,
  });
}
