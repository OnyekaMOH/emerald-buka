import { cn } from '../../lib/cn';

interface NavTooltipProps {
  /** The name of the icon, for example "Cart" */
  label: string;
  /** Extra classes, for example "lg:hidden" when the name is already on screen */
  className?: string;
}

/**
 * The name that appears under a navbar icon when the mouse rests on it, or when the icon is reached
 * with the keyboard. The parent element must have the classes "group relative".
 *
 * It only appears on devices with a mouse (pointer-fine). Phones keep the navbar as it is.
 * The button already has its name for screen readers (aria-label), so this text is hidden from them
 * to avoid reading it twice.
 */
export function NavTooltip({ label, className }: NavTooltipProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute left-1/2 top-full z-50 mt-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-xs font-semibold text-background opacity-0 transition-opacity duration-300 ease-in delay-300',
        'pointer-fine:group-hover:opacity-100 group-focus-visible:opacity-100',
        className,
      )}
    >
      {label}
    </span>
  );
}
