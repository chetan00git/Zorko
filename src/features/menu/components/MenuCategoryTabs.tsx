import type { MenuCategoryFilter } from '@/types';
import { cn } from '@/utils';

export interface MenuCategoryTabsProps {
  categories: readonly MenuCategoryFilter[];
  activeCategory: MenuCategoryFilter;
  onSelectCategory: (category: MenuCategoryFilter) => void;
}

/**
 * Compact category filter pills: horizontally swipeable on phones and cleanly wrapped on tablets/laptops.
 */
export function MenuCategoryTabs({
  categories,
  activeCategory,
  onSelectCategory,
}: MenuCategoryTabsProps) {
  return (
    <div aria-label="Menu categories" role="group" className="w-full">
      <div className="-mx-4 flex snap-x snap-mandatory flex-nowrap gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 [&::-webkit-scrollbar]:hidden">
        {categories.map((category) => {
          const isActive = category === activeCategory;
          return (
            <button
              key={category}
              type="button"
              aria-pressed={isActive}
              onClick={() => onSelectCategory(category)}
              className={cn(
                'inline-flex min-h-9 shrink-0 snap-start cursor-pointer items-center justify-center rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-gold sm:px-4 sm:text-sm',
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
