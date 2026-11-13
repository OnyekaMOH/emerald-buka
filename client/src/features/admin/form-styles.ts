/** Shared look of the admin form controls (same look as the rest of the site) */
export const inputClass =
  'h-11 w-full rounded-xl border bg-card px-3.5 text-sm placeholder:text-muted-foreground aria-invalid:border-destructive';

export const textareaClass =
  'w-full rounded-xl border bg-card px-3.5 py-3 text-sm placeholder:text-muted-foreground aria-invalid:border-destructive';

export const checkboxClass = 'size-5 accent-primary';

/** The ids of the hint and error text that describe an input, for screen readers */
export function describedBy(id: string, hasHint: boolean, hasError: boolean): string | undefined {
  const ids = [hasHint ? `${id}-hint` : '', hasError ? `${id}-error` : ''].filter(Boolean);
  return ids.length > 0 ? ids.join(' ') : undefined;
}
