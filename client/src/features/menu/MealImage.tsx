import { useState } from 'react';
import { ImagePlaceholder } from '../../components/ui/ImagePlaceholder';

interface MealImageProps {
  src: string; // empty string means "no photo yet"
  alt: string;
  fixHint: string;
}

export function MealImage({ src, alt, fixHint }: MealImageProps) {
  // Remember WHICH url failed, so a new url gets a fresh chance
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!src || failedSrc === src) {
    return <ImagePlaceholder src={null} alt={alt} fixHint={fixHint} />;
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailedSrc(src)}
      className="size-full object-cover"
    />
  );
}
