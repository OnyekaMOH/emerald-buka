import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { getReorderPlan } from '../../api/reorder';
import { useCart } from '../cart/cart-context';
import { applyReorderToCart } from './apply-reorder';
import type { ReorderOutcome } from './apply-reorder';

/**
 * The "Reorder" action for one order.
 * 1) ask for the plan (today's menu and prices), 2) put the meals in the cart, 3) keep the result to show.
 * It ADDS to the cart; it never empties it.
 */
export function useReorder(orderNumber: string) {
  const { lines, addLine } = useCart();
  const [outcome, setOutcome] = useState<ReorderOutcome | null>(null);

  const mutation = useMutation({
    mutationFn: () => getReorderPlan(orderNumber),
    onMutate: () => setOutcome(null), // a new press clears the old message
    onSuccess: (plan) => setOutcome(applyReorderToCart(plan, lines, addLine)),
  });

  return {
    reorder: () => mutation.mutate(),
    isPending: mutation.isPending,
    error: mutation.error,
    outcome,
    dismiss: () => setOutcome(null),
  };
}
