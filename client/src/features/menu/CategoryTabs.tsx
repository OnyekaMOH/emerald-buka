import type { Category } from '@buka/shared';
import { cn } from '../../lib/cn';

interface CategoryTabsProps {
  categories: Category[];
  activeSlug: string | undefined; // undefined = "All"
  onSelect: (slug: string | undefined) => void;
}

function tabClass(active: boolean) {
  return cn(
    'inline-flex h-11 shrink-0 items-center rounded-full border px-4 text-sm font-semibold transition-colors',
    active
      ? 'border-primary bg-primary text-primary-foreground shadow-soft'
      : 'bg-card text-muted-foreground hover:bg-muted hover:text-foreground',
  );
}

export function CategoryTabs({ categories, activeSlug, onSelect }: CategoryTabsProps) {
  return (
    <nav aria-label="Menu categories">
      {/* On phones the row scrolls sideways instead of wrapping */}
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        <button
          type="button"
          aria-pressed={activeSlug === undefined}
          onClick={() => onSelect(undefined)}
          className={tabClass(activeSlug === undefined)}
        >
          All
        </button>
        {categories.map((category) => (
          <button
            key={category.id}
            type="button"
            aria-pressed={activeSlug === category.slug}
            onClick={() => onSelect(category.slug)}
            className={tabClass(activeSlug === category.slug)}
          >
            {category.name}
          </button>
        ))}
      </div>
      {/* Tells phone users the row goes further than the screen */}
      <p className="mt-1 text-xs text-muted-foreground sm:hidden">
        Swipe sideways to see all categories.
      </p>
    </nav>
  );
}
