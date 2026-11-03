import type { Category } from '@buka/shared';
import { cn } from '../../lib/cn';

interface CategoryTabsProps {
  categories: Category[];
  activeSlug: string | undefined; // undefined = "All"
  onSelect: (slug: string | undefined) => void;
}

function tabClass(active: boolean) {
  return cn(
    'shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition-colors',
    active
      ? 'border-primary bg-primary text-primary-foreground'
      : 'bg-card text-muted-foreground hover:bg-muted hover:text-foreground',
  );
}

export function CategoryTabs({ categories, activeSlug, onSelect }: CategoryTabsProps) {
  return (
    <nav aria-label="Menu categories">
      {/* On phones the row scrolls sideways instead of wrapping */}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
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
    </nav>
  );
}
