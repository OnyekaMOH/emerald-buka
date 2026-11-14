import { useState } from 'react';
import { ImagePlaceholder } from '../../components/ui/ImagePlaceholder';
import { cn } from '../../lib/cn';

interface MealImageProps {
  src: string; // empty string means "no photo yet"
  alt: string;
  fixHint: string;
}

export function MealImage({ src, alt, fixHint }: MealImageProps) {
  // Remember WHICH url failed, so a new url gets a fresh chance
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  // Remember WHICH url has finished loading, so the picture can fade in instead of popping in
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);

  if (!src || failedSrc === src) {
    return <ImagePlaceholder src={null} alt={alt} fixHint={fixHint} />;
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      // A picture already in the browser's memory can be ready before React listens for "load"
      ref={(image) => {
        if (image?.complete && image.naturalWidth > 0) setLoadedSrc(src);
      }}
      onLoad={() => setLoadedSrc(src)}
      onError={() => setFailedSrc(src)}
      className={cn(
        'size-full object-cover transition-opacity duration-300',
        loadedSrc === src ? 'opacity-100' : 'opacity-0',
      )}
    />
  );
}
