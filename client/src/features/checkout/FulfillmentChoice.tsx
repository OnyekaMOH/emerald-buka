import { calcDeliveryFee } from '@buka/shared';
import { Bike, Store } from 'lucide-react';
import type { UseFormRegister } from 'react-hook-form';
import { formatNaira } from '../../lib/format';
import type { CheckoutFormValues } from './checkout-schema';

const OPTIONS = [
  {
    value: 'PICKUP',
    title: 'Pickup',
    description: 'Collect your order at the restaurant.',
    Icon: Store,
  },
  {
    value: 'DELIVERY',
    title: 'Rider delivery',
    description: 'A rider brings it to your door.',
    Icon: Bike,
  },
] as const;

export function FulfillmentChoice({ register }: { register: UseFormRegister<CheckoutFormValues> }) {
  return (
    <fieldset className="space-y-3">
      <legend className="text-lg font-extrabold">1. How would you like your order?</legend>

      <div className="grid gap-3 sm:grid-cols-2">
        {OPTIONS.map(({ value, title, description, Icon }) => {
          const fee = calcDeliveryFee(value); // the fee rule lives in @buka/shared, not here

          return (
            <label key={value} className="relative block cursor-pointer">
              {/* The real radio is hidden; the box below is styled by its state (peer) */}
              <input
                type="radio"
                value={value}
                className="peer sr-only"
                {...register('fulfillment')}
              />
              <div className="flex h-full gap-4 rounded-2xl border bg-card p-4 transition-colors hover:bg-muted peer-checked:border-primary peer-checked:bg-primary/5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary">
                <Icon className="mt-0.5 size-6 shrink-0 text-primary" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="font-bold">{title}</p>
                  <p className="text-sm text-muted-foreground">{description}</p>
                  <p className="text-sm font-semibold">
                    {fee === 0 ? 'Free' : `+${formatNaira(fee)}`}
                  </p>
                </div>
              </div>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
