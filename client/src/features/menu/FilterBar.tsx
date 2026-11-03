import { Flame, Leaf, PackageCheck, Search, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { formatNaira } from '../../lib/format';
import { PRICE_LIMITS } from './menu-filters';
import type { MenuUrlFilters } from './menu-filters';

const controlClass = 'h-11 rounded-xl border bg-card text-sm text-foreground';

/**
 * Search box. While you type, the text is a local "draft". 300 ms after you stop,
 * the draft is sent to the page (and the URL), then the draft is cleared.
 * When the draft is empty we simply show the URL value, so "Clear filters" empties the box.
 */
function SearchBox({ value, onCommit }: { value: string; onCommit: (text: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? value;

  useEffect(() => {
    if (draft === null) return;
    const timer = window.setTimeout(() => {
      onCommit(draft);
      setDraft(null);
    }, 300);
    return () => window.clearTimeout(timer); // typing again cancels the previous timer
  }, [draft, onCommit]);

  return (
    <div className="relative flex-1">
      <label htmlFor="meal-search" className="sr-only">
        Search meals by name
      </label>
      <Search
        className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <input
        id="meal-search"
        type="search"
        value={shown}
        maxLength={60}
        placeholder="Search meals, for example jollof"
        autoComplete="off"
        onChange={(event) => setDraft(event.target.value)}
        className={cn(controlClass, 'w-full pl-10 pr-3 placeholder:text-muted-foreground')}
      />
    </div>
  );
}

interface FilterChipProps {
  pressed: boolean;
  onClick: () => void;
  icon: LucideIcon;
  children: ReactNode;
}

/** An on/off button. `aria-pressed` makes it a toggle for screen readers. */
function FilterChip({ pressed, onClick, icon: Icon, children }: FilterChipProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        'inline-flex h-11 items-center gap-2 rounded-xl border px-4 text-sm font-medium transition-colors',
        pressed
          ? 'border-primary bg-primary/10 text-primary'
          : 'bg-card text-muted-foreground hover:bg-muted hover:text-foreground',
      )}
    >
      <Icon className="size-4" aria-hidden="true" />
      {children}
    </button>
  );
}

interface FilterBarProps {
  filters: MenuUrlFilters;
  activeCount: number;
  onChange: (patch: Partial<MenuUrlFilters>) => void;
  onClear: () => void;
}

export function FilterBar({ filters, activeCount, onChange, onClear }: FilterBarProps) {
  return (
    <div role="search" aria-label="Filter meals" className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row">
        <SearchBox value={filters.q} onCommit={(text) => onChange({ q: text.trim() })} />

        <div>
          <label htmlFor="max-price" className="sr-only">
            Maximum price
          </label>
          <select
            id="max-price"
            value={filters.maxPrice ? String(filters.maxPrice) : ''}
            onChange={(event) =>
              onChange({ maxPrice: event.target.value ? Number(event.target.value) : undefined })
            }
            className={cn(controlClass, 'w-full px-3 sm:w-48')}
          >
            <option value="">Any price</option>
            {PRICE_LIMITS.map((limit) => (
              <option key={limit} value={limit}>
                Up to {formatNaira(limit)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <FilterChip
          pressed={filters.spicy}
          icon={Flame}
          onClick={() => onChange({ spicy: !filters.spicy })}
        >
          Spicy
        </FilterChip>
        <FilterChip
          pressed={filters.vegetarian}
          icon={Leaf}
          onClick={() => onChange({ vegetarian: !filters.vegetarian })}
        >
          Vegetarian
        </FilterChip>
        <FilterChip
          pressed={filters.availableOnly}
          icon={PackageCheck}
          onClick={() => onChange({ availableOnly: !filters.availableOnly })}
        >
          In stock only
        </FilterChip>

        {activeCount > 0 ? (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-primary hover:bg-primary/10"
          >
            <X className="size-4" aria-hidden="true" />
            Clear filters ({activeCount})
          </button>
        ) : null}
      </div>
    </div>
  );
}
