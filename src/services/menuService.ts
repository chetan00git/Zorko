import beveragesMojitoImg from '@/assets/images/beverages-mojito.jpg';
import burgerOgImg from '@/assets/images/burger-og.webp';
import chineseManchurianImg from '@/assets/images/chinese-manchurian.webp';
import chineseNoodlesImg from '@/assets/images/chinese-noodles.webp';
import friesPeriPeriImg from '@/assets/images/fries-peri-peri.webp';
import garlicBreadImg from '@/assets/images/garlic-bread.webp';
import hotCoffeeImg from '@/assets/images/hot-coffee.webp';
import iceTeaImg from '@/assets/images/ice-tea.webp';
import kulhadPizzaImg from '@/assets/images/kulhad-pizza.webp';
import milkshakeClassicImg from '@/assets/images/milkshake-classic.webp';
import momosCrispyImg from '@/assets/images/momos-crispy.webp';
import momosSteamedImg from '@/assets/images/momos-steamed.webp';
import nachosSalsaImg from '@/assets/images/nachos-salsa.webp';
import partyFeastImg from '@/assets/images/party-feast.jpg';
import pastaCreamyImg from '@/assets/images/pasta-creamy.webp';
import pizzaClassicImg from '@/assets/images/pizza-classic.webp';
import pizzaExoticaImg from '@/assets/images/pizza-exotica.webp';
import pizzaPaneerBbqImg from '@/assets/images/pizza-paneer-bbq.webp';
import sandwichGrilledImg from '@/assets/images/sandwich-grilled.webp';
import sizzlingBrownieImg from '@/assets/images/sizzling-brownie.webp';
import wrapVegImg from '@/assets/images/wrap-veg.webp';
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

export function resolveFallbackImage(name: string, category: string): {
  image: string;
  imageFit: 'cover' | 'contain';
} {
  const lowerName = name.toLowerCase();
  const lowerCat = category.toLowerCase();

  // Drinks & desserts first to prevent burger/brownie/kulhad keyword collisions
  if (lowerCat.includes('ice tea') || lowerName.includes('ice tea')) {
    return { image: iceTeaImg, imageFit: 'contain' };
  }
  if (lowerCat.includes('milk shake') || lowerCat.includes('milkshake') || lowerName.includes('shake')) {
    return { image: milkshakeClassicImg, imageFit: 'contain' };
  }
  if (lowerCat.includes('cold coffee') || lowerName.includes('cold coffee')) {
    return { image: milkshakeClassicImg, imageFit: 'contain' };
  }
  if (
    lowerCat.includes('hot') ||
    lowerName.includes('hot coffee') ||
    lowerName.includes('chai') ||
    lowerName.includes('hot chocolate')
  ) {
    return { image: hotCoffeeImg, imageFit: 'contain' };
  }
  if (
    lowerCat.includes('mojito') ||
    lowerCat.includes('beverage') ||
    lowerName.includes('mojito') ||
    lowerName.includes('lime soda')
  ) {
    return { image: beveragesMojitoImg, imageFit: 'cover' };
  }
  if (lowerCat.includes('dessert') || lowerName.includes('brownie') || lowerName.includes('mud pie')) {
    return { image: sizzlingBrownieImg, imageFit: 'contain' };
  }

  // Combos & party packages
  if (
    lowerCat.includes('combo') ||
    lowerCat.includes('party') ||
    lowerCat.includes('package') ||
    lowerName.includes('package') ||
    lowerName.includes('make a meal')
  ) {
    return { image: partyFeastImg, imageFit: 'cover' };
  }

  // Kulhad specialties
  if (lowerCat.includes('kulhad') || lowerName.includes('kulhad')) {
    return { image: kulhadPizzaImg, imageFit: 'contain' };
  }

  // Sides, wraps, sandwiches & breads
  if (lowerCat.includes('nacho') || lowerName.includes('nacho')) {
    return { image: nachosSalsaImg, imageFit: 'contain' };
  }
  if (lowerCat.includes('fries') || lowerName.includes('fries')) {
    return { image: friesPeriPeriImg, imageFit: 'contain' };
  }
  if (lowerCat.includes('wrap') || lowerName.includes('wrap')) {
    return { image: wrapVegImg, imageFit: 'contain' };
  }
  if (
    lowerCat.includes('garlic bread') ||
    lowerCat.includes('special bun') ||
    lowerName.includes('garlic bread') ||
    lowerName.includes('bun')
  ) {
    return { image: garlicBreadImg, imageFit: 'contain' };
  }
  if (
    lowerCat.includes('sandwich') ||
    lowerCat.includes('panini') ||
    lowerCat.includes('toastie') ||
    lowerName.includes('sandwich') ||
    lowerName.includes('panini') ||
    lowerName.includes('toast')
  ) {
    return { image: sandwichGrilledImg, imageFit: 'contain' };
  }

  // Momos, rolls & Chinese dishes
  if (lowerCat.includes('momo') || lowerName.includes('momo') || lowerName.includes('roll')) {
    if (
      lowerName.includes('kurkure') ||
      lowerName.includes('crispy') ||
      lowerName.includes('fried') ||
      lowerName.includes('roll')
    ) {
      return { image: momosCrispyImg, imageFit: 'contain' };
    }
    return { image: momosSteamedImg, imageFit: 'contain' };
  }
  if (
    lowerCat.includes('starter') ||
    lowerName.includes('manchurian') ||
    lowerName.includes('chilli paneer') ||
    lowerName.includes('dragon') ||
    lowerName.includes('honey chilli') ||
    lowerName.includes('crispy corn') ||
    lowerName.includes('stir fried') ||
    lowerName.includes('chopsuey')
  ) {
    return { image: chineseManchurianImg, imageFit: 'contain' };
  }
  if (
    lowerCat.includes('noodle') ||
    lowerCat.includes('rice') ||
    lowerCat.includes('chinese') ||
    lowerName.includes('noodle') ||
    lowerName.includes('rice')
  ) {
    return { image: chineseNoodlesImg, imageFit: 'contain' };
  }

  // Pasta & burgers
  if (
    lowerCat.includes('pasta') ||
    lowerName.includes('pasta') ||
    lowerName.includes('alfredo') ||
    lowerName.includes('arrabbiata') ||
    lowerName.includes('rosey')
  ) {
    return { image: pastaCreamyImg, imageFit: 'contain' };
  }
  if (lowerCat.includes('burger') || lowerName.includes('burger')) {
    return { image: burgerOgImg, imageFit: 'contain' };
  }

  // Pizzas
  if (lowerName.includes('corn')) {
    return { image: pizzaExoticaImg, imageFit: 'contain' };
  }
  if (lowerName.includes('paneer') || lowerName.includes('capsicum') || lowerName.includes('barbeque')) {
    return { image: pizzaPaneerBbqImg, imageFit: 'contain' };
  }
  if (
    lowerCat.includes('pizza') ||
    lowerName.includes('pizza') ||
    lowerName.includes('margherita') ||
    lowerName.includes('xplod') ||
    lowerName.includes('sicilia')
  ) {
    return { image: pizzaClassicImg, imageFit: 'contain' };
  }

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
