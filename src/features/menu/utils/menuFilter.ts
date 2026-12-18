import type { MenuCategoryFilter, MenuItem, MenuSortOption } from '@/types';

export interface MenuFilterParams {
  items: readonly MenuItem[];
  category: MenuCategoryFilter;
  searchQuery: string;
  sortOrder: MenuSortOption;
}

/**
 * Pure filter and sort function for the sample menu catalog.
 */
export function filterAndSortMenuItems({
  items,
  category,
  searchQuery,
  sortOrder,
}: MenuFilterParams): MenuItem[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const matching = items.filter((item) => {
    const matchesCategory = category === 'All' || item.category === category;
    const matchesSearch =
      normalizedQuery === '' || item.name.toLowerCase().includes(normalizedQuery);
    return matchesCategory && matchesSearch;
  });

  if (sortOrder === 'price-asc') {
    return [...matching].sort((a, b) => a.price - b.price);
  }

  if (sortOrder === 'price-desc') {
    return [...matching].sort((a, b) => b.price - a.price);
  }

  return matching;
}
