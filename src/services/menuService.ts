import beveragesMojitoImg from '@/assets/images/beverages-mojito.jpg';
import burgerOgImg from '@/assets/images/burger-og.webp';
import chineseManchurianImg from '@/assets/images/chinese-manchurian.webp';
import chineseNoodlesImg from '@/assets/images/chinese-noodles.webp';
import friesPeriPeriImg from '@/assets/images/fries-peri-peri.webp';
import kulhadPizzaImg from '@/assets/images/kulhad-pizza.webp';
import milkshakeClassicImg from '@/assets/images/milkshake-classic.webp';
import momosCrispyImg from '@/assets/images/momos-crispy.webp';
import momosSteamedImg from '@/assets/images/momos-steamed.webp';
import pastaCreamyImg from '@/assets/images/pasta-creamy.webp';
import pizzaClassicImg from '@/assets/images/pizza-classic.webp';
import pizzaExoticaImg from '@/assets/images/pizza-exotica.webp';
import pizzaPaneerBbqImg from '@/assets/images/pizza-paneer-bbq.webp';
import type {
  MenuAddonOption,
  MenuCategoryFilter,
  MenuItem,
  MenuVariantOption,
  PublicRestaurantSettings,
} from '@/types';
import { normalizeOpeningHours, sanitizeImageUrl } from '@/utils';
import { supabase } from './supabase';

interface DbCategoryRow {
  id: string;
  name: string;
  slug: string;
  display_order: number;
}

interface DbMenuVariantRow {
  id: string;
  name: string;
  price: number | string;
  is_available: boolean;
}

interface DbMenuAddonRow {
  id: string;
  name: string;
  description: string | null;
  price: number | string;
  is_available: boolean;
}

interface DbMenuItemAddonJoinRow {
  addon_id: string;
  addons: DbMenuAddonRow | DbMenuAddonRow[] | null;
}

interface DbMenuItemRow {
  id: string;
  category_id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  is_vegetarian: boolean;
  is_available: boolean;
  display_order: number;
  menu_variants: DbMenuVariantRow[] | null;
  menu_item_addons: DbMenuItemAddonJoinRow[] | null;
}

interface DbSettingsRow {
  restaurant_name: string;
  phone: string;
  address: string;
  delivery_enabled: boolean;
  takeaway_enabled: boolean;
  dine_in_enabled: boolean;
  delivery_charge: number | string;
  tax_enabled: boolean;
  tax_rate_percent: number | string;
  tax_label: string;
  opening_hours: unknown;
}

function resolveFallbackImage(name: string, category: string): {
  image: string;
  imageFit: 'cover' | 'contain';
} {
  const lowerName = name.toLowerCase();
  const lowerCat = category.toLowerCase();

  if (lowerName.includes('kulhad')) return { image: kulhadPizzaImg, imageFit: 'contain' };
  if (lowerName.includes('corn')) return { image: pizzaExoticaImg, imageFit: 'contain' };
  if (lowerName.includes('paneer') || lowerName.includes('capsicum')) {
    return { image: pizzaPaneerBbqImg, imageFit: 'contain' };
  }
  if (lowerCat.includes('pizza')) return { image: pizzaClassicImg, imageFit: 'contain' };
  if (lowerCat.includes('burger')) return { image: burgerOgImg, imageFit: 'contain' };
  if (lowerName.includes('crispy') || lowerName.includes('fried')) {
    return { image: momosCrispyImg, imageFit: 'contain' };
  }
  if (lowerCat.includes('momo')) return { image: momosSteamedImg, imageFit: 'contain' };
  if (lowerCat.includes('pasta')) return { image: pastaCreamyImg, imageFit: 'contain' };
  if (lowerName.includes('manchurian')) return { image: chineseManchurianImg, imageFit: 'contain' };
  if (lowerCat.includes('chinese') || lowerName.includes('noodle')) {
    return { image: chineseNoodlesImg, imageFit: 'contain' };
  }
  if (lowerName.includes('shake') || lowerName.includes('coffee')) {
    return { image: milkshakeClassicImg, imageFit: 'contain' };
  }
  if (lowerCat.includes('beverage') || lowerName.includes('mojito')) {
    return { image: beveragesMojitoImg, imageFit: 'cover' };
  }
  if (lowerName.includes('fries')) return { image: friesPeriPeriImg, imageFit: 'contain' };

  return { image: pizzaClassicImg, imageFit: 'contain' };
}

export interface LiveMenuCatalogResult {
  categories: MenuCategoryFilter[];
  items: MenuItem[];
}

/**
 * Fetches active categories and available menu items + variants from Supabase
 * using public RLS-enforced read access. Returns null if unconfigured or empty.
 */
export async function fetchPublicMenuCatalog(): Promise<LiveMenuCatalogResult | null> {
  if (!supabase) return null;

  const [{ data: categoriesData, error: catError }, { data: itemsData, error: itemError }] =
    await Promise.all([
      supabase
        .from('categories')
        .select('id, name, slug, display_order')
        .eq('is_active', true)
        .order('display_order', { ascending: true }),
      supabase
        .from('menu_items')
        .select(
          'id, category_id, name, description, image_url, is_vegetarian, is_available, display_order, menu_variants ( id, name, price, is_available ), menu_item_addons ( addon_id, addons ( id, name, description, price, is_available ) )',
        )
        .eq('is_active', true)
        .eq('is_available', true)
        .order('display_order', { ascending: true }),
    ]);

  if (catError || itemError || !categoriesData || !itemsData || itemsData.length === 0) {
    return null;
  }

  const categoryRows = categoriesData as DbCategoryRow[];
  const itemRows = itemsData as DbMenuItemRow[];

  const categoryMap = new Map<string, string>();
  for (const cat of categoryRows) {
    categoryMap.set(cat.id, cat.name);
  }

  const mappedItems: MenuItem[] = [];
  for (const row of itemRows) {
    const categoryName = categoryMap.get(row.category_id);
    if (!categoryName) continue;

    const availableVariants: MenuVariantOption[] = (row.menu_variants ?? [])
      .filter((variant) => variant.is_available)
      .map((variant) => ({
        id: variant.id,
        name: variant.name,
        price: Number(variant.price),
        isAvailable: variant.is_available,
      }))
      .sort((a, b) => a.price - b.price);

    if (availableVariants.length === 0) continue;

    const availableAddons: MenuAddonOption[] = [];
    for (const joinRow of row.menu_item_addons ?? []) {
      const addonRecord = Array.isArray(joinRow.addons) ? joinRow.addons[0] : joinRow.addons;
      if (addonRecord && addonRecord.is_available) {
        availableAddons.push({
          id: addonRecord.id,
          name: addonRecord.name,
          description: addonRecord.description ?? undefined,
          price: Number(addonRecord.price),
        });
      }
    }
    availableAddons.sort((a, b) => a.price - b.price || a.name.localeCompare(b.name));

    const defaultVariant = availableVariants[0];
    const fallback = resolveFallbackImage(row.name, categoryName);
    const safeUrl = sanitizeImageUrl(row.image_url);
    const image = safeUrl ?? fallback.image;

    mappedItems.push({
      id: `${row.id}::${defaultVariant.id}`,
      menuItemId: row.id,
      variantId: defaultVariant.id,
      variantName: defaultVariant.name,
      variants: availableVariants,
      addons: availableAddons.length > 0 ? availableAddons : undefined,
      name: row.name,
      description: row.description ?? '',
      category: categoryName,
      price: defaultVariant.price,
      image,
      imageAlt: row.name,
      imageFit: safeUrl ? 'cover' : fallback.imageFit,
      isVegetarian: row.is_vegetarian,
      isAvailable: row.is_available,
    });
  }

  if (mappedItems.length === 0) return null;

  return {
    categories: ['All', ...categoryRows.map((c) => c.name)],
    items: mappedItems,
  };
}

/**
 * Fetches public restaurant settings (enabled order types, delivery charge, tax config).
 */
export async function fetchPublicRestaurantSettings(): Promise<PublicRestaurantSettings | null> {
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('restaurant_settings')
    .select(
      'restaurant_name, phone, address, delivery_enabled, takeaway_enabled, dine_in_enabled, delivery_charge, tax_enabled, tax_rate_percent, tax_label, opening_hours',
    )
    .eq('singleton_key', true)
    .maybeSingle();

  if (error || !data) return null;

  const row = data as DbSettingsRow;
  return {
    restaurantName: row.restaurant_name,
    phone: row.phone,
    address: row.address,
    deliveryEnabled: row.delivery_enabled,
    takeawayEnabled: row.takeaway_enabled,
    dineInEnabled: row.dine_in_enabled,
    deliveryCharge: Number(row.delivery_charge),
    taxEnabled: row.tax_enabled,
    taxRatePercent: Number(row.tax_rate_percent),
    taxLabel: row.tax_label,
    openingHours: normalizeOpeningHours(row.opening_hours),
  };
}
