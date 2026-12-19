import { ArrowUpDown, RotateCcw, Search, X } from 'lucide-react';
import { Button } from '@/components/ui';
import type { MenuSortOption } from '@/types';

export interface MenuControlsBarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  sortOrder: MenuSortOption;
  onSortChange: (value: MenuSortOption) => void;
  hasActiveFilters: boolean;
  onResetFilters: () => void;
  totalResults: number;
  totalItems: number;
  isLiveCatalog?: boolean;
}

/**
 * Search, price sorting, and filter reset toolbar for the Menu page.
 */
export function MenuControlsBar({
  searchQuery,
  onSearchChange,
  sortOrder,
  onSortChange,
  hasActiveFilters,
  onResetFilters,
  totalResults,
  totalItems,
  isLiveCatalog = false,
}: MenuControlsBarProps) {
  return (
    <div className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-white p-4 shadow-xs sm:p-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        {/* Search Input */}
        <div className="relative flex-1">
          <label htmlFor="menu-search" className="visually-hidden">
            Search dishes by name
          </label>
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            id="menu-search"
            type="search"
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search dishes by name (e.g. Pizza, Momos, Mojito)..."
            className="min-h-11 w-full rounded-full border border-[var(--color-border-strong)] bg-surface-light/60 py-2 pr-10 pl-10 text-base text-brand-dark placeholder:text-ink-muted/80 focus:border-brand-gold focus:bg-white focus:outline-none sm:text-sm"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear search query"
              onClick={() => onSearchChange('')}
              className="absolute top-1/2 right-2.5 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-light hover:text-brand-dark"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Sort & Reset Controls */}
        <div className="flex flex-wrap items-center gap-2.5 sm:flex-nowrap">
          <div className="relative flex-1 sm:w-52 sm:flex-none">
            <label htmlFor="menu-sort" className="visually-hidden">
              Sort dishes
            </label>
            <ArrowUpDown
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <select
              id="menu-sort"
              value={sortOrder}
              onChange={(event) => onSortChange(event.target.value as MenuSortOption)}
              className="min-h-11 w-full cursor-pointer appearance-none rounded-full border border-[var(--color-border-strong)] bg-surface-light/60 py-2 pr-8 pl-10 text-base font-medium text-brand-dark focus:border-brand-gold focus:bg-white focus:outline-none sm:text-sm"
            >
              <option value="featured">Sort: Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
          </div>

          <Button
            variant="outline"
            size="sm"
            disabled={!hasActiveFilters}
            onClick={onResetFilters}
            leftIcon={<RotateCcw className="size-3.5" />}
            className="min-h-11 shrink-0"
          >
            Clear
          </Button>
        </div>
      </div>

      <p className="text-xs font-medium text-ink-muted" aria-live="polite">
        Showing <span className="font-bold text-brand-dark">{totalResults}</span> of {totalItems}{' '}
        {isLiveCatalog ? 'dishes' : 'sample items'}
      </p>
    </div>
  );
}
