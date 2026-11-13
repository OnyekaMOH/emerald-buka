import { UtensilsCrossed } from 'lucide-react';
import { Link } from 'react-router';
import { SITE } from '../../lib/constants';

export function Logo() {
  return (
    <Link
      to="/"
      className="flex shrink-0 items-center gap-2.5 rounded-xl"
      aria-label={`${SITE.name} home`}
    >
      <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground shadow-soft">
        <UtensilsCrossed className="size-5" aria-hidden="true" />
      </span>
      <span className="whitespace-nowrap font-display text-lg font-extrabold tracking-tight">
        Emerald <span className="text-primary">Buka</span>
      </span>
    </Link>
  );
}
