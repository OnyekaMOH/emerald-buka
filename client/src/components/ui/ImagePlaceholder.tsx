import { UtensilsCrossed } from 'lucide-react';
import { cn } from '../../lib/cn';

interface ImagePlaceholderProps {
  src?: string | null;
  alt: string;
  /** Shown to developers only: where to replace this image */
  fixHint: string;
  className?: string;
}

export function ImagePlaceholder({ src, alt, fixHint, className }: ImagePlaceholderProps) {
  if (src) {
    return (
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        className={cn('size-full rounded-2xl object-cover', className)}
      />
    );
  }

  // No photo yet: a calm tile for visitors. The "where to fix it" note shows only while
  // developing (npm run dev), never on the published site.
  return (
    <div
      role="img"
      aria-label={`${alt} (photo coming soon)`}
      className={cn(
        // @container: the words only appear when the tile is wide enough (a cart thumbnail shows the icon alone)
        '@container flex size-full flex-col items-center justify-center gap-2 overflow-hidden bg-muted p-2 text-center text-muted-foreground',
        className,
      )}
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-card text-primary shadow-soft @[10rem]:size-12">
        <UtensilsCrossed className="size-4 @[10rem]:size-5" aria-hidden="true" />
      </span>
      <p className="hidden text-xs font-medium @[10rem]:block">Photo coming soon</p>
      {import.meta.env.DEV ? (
        <p className="hidden max-w-full break-words font-mono text-[11px] leading-snug opacity-80 @[10rem]:block">
          {fixHint}
        </p>
      ) : null}
    </div>
  );
}
