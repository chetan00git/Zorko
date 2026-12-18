import { RotateCcw, UtensilsCrossed } from 'lucide-react';
import { Button } from '@/components/ui';

export interface MenuEmptyStateProps {
  searchQuery: string;
  activeCategory: string;
  onReset: () => void;
}

/**
 * Friendly empty state displayed when no menu items match the active search or filter.
 */
export function MenuEmptyState({
  searchQuery,
  activeCategory,
  onReset,
}: MenuEmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[var(--radius-card)] border border-dashed border-[var(--color-border-strong)] bg-white px-6 py-14 text-center shadow-xs">
      <span
        className="flex size-14 items-center justify-center rounded-full bg-brand-gold/20 text-brand-orange"
        aria-hidden="true"
      >
        <UtensilsCrossed className="size-6" />
      </span>

      <h2 className="mt-4 font-display text-3xl font-bold text-brand-dark">
        No matching dishes found
      </h2>

      <p className="mt-2 max-w-md text-sm text-ink-muted">
        We could not find any sample dishes
        {searchQuery ? ` matching "${searchQuery}"` : ''}
        {activeCategory !== 'All' ? ` in ${activeCategory}` : ''}. Try clearing your search or
        switching back to all categories.
      </p>

      <div className="mt-6">
        <Button
          variant="primary"
          size="md"
          leftIcon={<RotateCcw className="size-4" />}
          onClick={onReset}
        >
          Reset Search &amp; Filters
        </Button>
      </div>
    </div>
  );
}
