import type { MenuCategoryFilter } from '@/types';
import { cn } from '@/utils';

export interface MenuCategoryTabsProps {
  categories: readonly MenuCategoryFilter[];
  activeCategory: MenuCategoryFilter;
  onSelectCategory: (category: MenuCategoryFilter) => void;
}

/**
 * Compact category filter pills, horizontally scrollable on mobile screens.
 */
export function MenuCategoryTabs({
  categories,
  activeCategory,
  onSelectCategory,
}: MenuCategoryTabsProps) {
  return (
    <div aria-label="Menu categories" role="group" className="w-full">
      <div className="-mx-4 flex flex-nowrap gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
        {categories.map((category) => {
          const isActive = category === activeCategory;
          return (
            <button
              key={category}
              type="button"
              aria-pressed={isActive}
              onClick={() => onSelectCategory(category)}
              className={cn(
                'inline-flex min-h-10 shrink-0 cursor-pointer items-center justify-center rounded-full px-5 py-1.5 text-sm font-semibold whitespace-nowrap transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-gold',
                isActive
                  ? 'bg-brand-orange text-white shadow-sm'
                  : 'border border-[var(--color-border-strong)] bg-white text-brand-dark hover:border-brand-orange hover:text-brand-orange',
              )}
            >
              {category}
            </button>
          );
        })}
      </div>
    </div>
  );
}
