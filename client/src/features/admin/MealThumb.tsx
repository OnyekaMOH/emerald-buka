import { UtensilsCrossed } from 'lucide-react';
import { useState } from 'react';

/** A small decorative photo for the admin list. No photo (or a broken one) shows a plain icon. */
export function MealThumb({ src }: { src: string }) {
  // Remember WHICH address failed, so a new address gets a fresh chance
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!src || failedSrc === src) {
    return (
      <span
        aria-hidden="true"
        className="grid size-16 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground"
      >
        <UtensilsCrossed className="size-6" />
      </span>
    );
  }

  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      onError={() => setFailedSrc(src)}
      className="size-16 shrink-0 rounded-xl object-cover"
    />
  );
}
