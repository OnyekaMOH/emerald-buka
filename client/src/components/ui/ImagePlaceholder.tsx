import { Image as ImageIcon } from "lucide-react";
import { cn } from "../../lib/cn";

interface ImagePlaceholderProps {
  src?: string | null;
  alt: string;
  /** Shown in the placeholder: where to replace this image */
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
        className={cn("size-full rounded-2xl object-cover", className)}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label={`Placeholder: ${alt}`}
      className={cn(
        "flex size-full min-h-48 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed bg-muted p-6 text-center text-muted-foreground",
        className,
      )}
    >
      <ImageIcon className="size-8" aria-hidden="true" />
      <p className="text-sm font-semibold">Image placeholder</p>
      <p className="text-xs">{fixHint}</p>
    </div>
  );
}
