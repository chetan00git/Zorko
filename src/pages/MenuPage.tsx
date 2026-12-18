import { useEffect, useMemo, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { Container } from '@/components/ui';
import { MENU_CATEGORIES, SAMPLE_MENU_ITEMS } from '@/data/menuItems';
import { CartToast, useCart } from '@/features/cart';
import {
  MenuCategoryTabs,
  MenuControlsBar,
  MenuEmptyState,
  MenuHeroBanner,
  MenuItemCard,
  filterAndSortMenuItems,
} from '@/features/menu';
import { useDocumentTitle, useOnlineStatus } from '@/hooks';
import { fetchPublicMenuCatalog } from '@/services';
import type {
  MenuAddonOption,
  MenuCategoryFilter,
  MenuItem,
  MenuSortOption,
  MenuVariantOption,
} from '@/types';

function resolveInitialCategory(
  param: string | null,
  availableCategories: readonly MenuCategoryFilter[],
): MenuCategoryFilter {
  if (!param) return 'All';
  const match = availableCategories.find(
    (category) => category.toLowerCase() === param.trim().toLowerCase(),
  );
  return match ?? 'All';
}

/**
 * Dedicated Menu page supporting live Supabase menu data (with sample fallback),
 * category filtering, search, price sorting, and global Add to Cart actions.
 */
export function MenuPage() {
  useDocumentTitle('Our Menu');
  const isOnline = useOnlineStatus();
  const [searchParams] = useSearchParams();
  const { addItem, openDrawer } = useCart();

  const [categories, setCategories] = useState<readonly MenuCategoryFilter[]>(MENU_CATEGORIES);
  const [menuItems, setMenuItems] = useState<readonly MenuItem[]>(SAMPLE_MENU_ITEMS);
  const [activeCategory, setActiveCategory] = useState<MenuCategoryFilter>(() =>
    resolveInitialCategory(searchParams.get('category'), MENU_CATEGORIES),
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<MenuSortOption>('featured');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchPublicMenuCatalog().then((liveCatalog) => {
      if (cancelled || !liveCatalog) return;
      setCategories(liveCatalog.categories);
      setMenuItems(liveCatalog.items);
      const paramCat = searchParams.get('category');
      if (paramCat) {
        setActiveCategory(resolveInitialCategory(paramCat, liveCatalog.categories));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => {
      setToastMessage(null);
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const filteredItems = useMemo(
    () =>
      filterAndSortMenuItems({
        items: menuItems,
        category: activeCategory,
        searchQuery,
        sortOrder,
      }),
    [menuItems, activeCategory, searchQuery, sortOrder],
  );

  const hasActiveFilters =
    activeCategory !== 'All' || searchQuery.trim() !== '' || sortOrder !== 'featured';

  const handleResetFilters = () => {
    setActiveCategory('All');
    setSearchQuery('');
    setSortOrder('featured');
  };

  const handleAddToCart = (
    item: MenuItem,
    selectedVariant?: MenuVariantOption,
    selectedAddons?: MenuAddonOption[],
  ) => {
    if (!item.isAvailable) return;
    const variantId = selectedVariant?.id ?? item.variantId;
    const variantName = selectedVariant?.name ?? item.variantName;
    const sortedAddons = [...(selectedAddons ?? [])].sort((a, b) => a.id.localeCompare(b.id));
    const addonIds = sortedAddons.map((addon) => addon.id);
    const addonNames = sortedAddons.map((addon) => addon.name);
    const addonPriceSum = sortedAddons.reduce((sum, addon) => sum + addon.price, 0);
    const unitPrice = (selectedVariant?.price ?? item.price) + addonPriceSum;
    const addonSuffix = addonIds.length > 0 ? `::${addonIds.join(',')}` : '';
    const cartKey =
      item.menuItemId && variantId ? `${item.menuItemId}::${variantId}${addonSuffix}` : item.id;

    addItem({
      id: cartKey,
      menuItemId: item.menuItemId,
      variantId,
      variantName,
      addonIds: addonIds.length > 0 ? addonIds : undefined,
      addonNames: addonNames.length > 0 ? addonNames : undefined,
      name: item.name,
      category: item.category,
      price: unitPrice,
      image: item.image,
      imageAlt: item.imageAlt,
      imageFit: item.imageFit,
    });
    setToastMessage(`Added "${item.name}" to your cart`);
  };

  return (
    <div className="bg-surface-light pb-16 sm:pb-24">
      <MenuHeroBanner />

      <section aria-label="Menu catalog" className="pt-8 sm:pt-10">
        <Container className="space-y-6">
          {!isOnline && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900 sm:text-sm"
            >
              <WifiOff className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden="true" />
              <span>
                You are offline. Live menu availability, prices, and ordering require an active
                internet connection. Displayed prices may be preview-only until you reconnect.
              </span>
            </div>
          )}

          <MenuCategoryTabs
            categories={categories}
            activeCategory={activeCategory}
            onSelectCategory={setActiveCategory}
          />

          <MenuControlsBar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            sortOrder={sortOrder}
            onSortChange={setSortOrder}
            hasActiveFilters={hasActiveFilters}
            onResetFilters={handleResetFilters}
            totalResults={filteredItems.length}
            totalItems={menuItems.length}
          />

          {filteredItems.length === 0 ? (
            <MenuEmptyState
              searchQuery={searchQuery.trim()}
              activeCategory={activeCategory}
              onReset={handleResetFilters}
            />
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredItems.map((item) => (
                <MenuItemCard
                  key={item.id}
                  item={item}
                  onAddToCart={handleAddToCart}
                />
              ))}
            </div>
          )}
        </Container>
      </section>

      <CartToast
        message={toastMessage}
        onViewCart={() => {
          setToastMessage(null);
          openDrawer();
        }}
        onDismiss={() => setToastMessage(null)}
      />
    </div>
  );
}
