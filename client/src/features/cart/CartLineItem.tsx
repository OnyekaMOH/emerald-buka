import { Trash2 } from 'lucide-react';
import { Link } from 'react-router';
import { QuantityStepper } from '../../components/ui/QuantityStepper';
import { formatNaira } from '../../lib/format';
import { MealImage } from '../menu/MealImage';
import { useCart } from './cart-context';
import { MAX_LINE_QUANTITY, getLineKey, getLineTotal } from './cart-types';
import type { CartLine } from './cart-types';

export function CartLineItem({ line }: { line: CartLine }) {
  const { setQuantity, removeLine } = useCart();
  const lineKey = getLineKey(line);

  return (
    <article className="flex gap-4 rounded-2xl border bg-card p-4">
      <div className="size-20 shrink-0 overflow-hidden rounded-xl border bg-muted sm:size-24">
        <MealImage
          src={line.imageUrl}
          alt={line.name}
          fixHint={`mocks/images.ts: add MEAL_IMAGES['${line.slug}']`}
        />
      </div>

      <div className="min-w-0 flex-1 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-bold">
              <Link to={`/menu/${line.slug}`} className="hover:underline">
                {line.name}
              </Link>
            </h3>
            <p className="text-sm text-muted-foreground">{formatNaira(line.unitPrice)} each</p>
          </div>
          <p className="shrink-0 font-extrabold text-primary">{formatNaira(getLineTotal(line))}</p>
        </div>

        {line.addOns.length > 0 ? (
          <ul className="space-y-0.5 text-sm text-muted-foreground">
            {line.addOns.map((addOn) => (
              <li key={addOn.id}>
                + {addOn.name} ({addOn.price === 0 ? 'Free' : formatNaira(addOn.price)})
              </li>
            ))}
          </ul>
        ) : null}

        {/* The note is untrusted text. React shows it as plain text, never as HTML. */}
        {line.note ? (
          <p className="break-words rounded-lg bg-muted px-3 py-2 text-sm">
            <span className="font-semibold">Note:</span> {line.note}
          </p>
        ) : null}

        <div className="flex items-center justify-between gap-3">
          <QuantityStepper
            label={`Quantity of ${line.name}`}
            value={line.quantity}
            max={MAX_LINE_QUANTITY}
            onChange={(next) => setQuantity(lineKey, next)}
          />
          <button
            type="button"
            onClick={() => removeLine(lineKey)}
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <Trash2 className="size-4" aria-hidden="true" />
            <span>
              Remove<span className="sr-only"> {line.name} from cart</span>
            </span>
          </button>
        </div>
      </div>
    </article>
  );
}
