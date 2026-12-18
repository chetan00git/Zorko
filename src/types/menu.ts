export type MenuCategory = 'Pizza' | 'Burgers' | 'Momos' | 'Pasta' | 'Chinese' | 'Beverages';

export type MenuCategoryFilter = 'All' | MenuCategory | (string & {});

export type MenuSortOption = 'featured' | 'price-asc' | 'price-desc';

export interface MenuVariantOption {
  id: string;
  name: string;
  price: number;
  isAvailable: boolean;
}

export interface MenuAddonOption {
  id: string;
  name: string;
  description?: string;
  price: number;
}

export interface MenuItem {
  id: string;
  menuItemId?: string;
  variantId?: string;
  variantName?: string;
  variants?: MenuVariantOption[];
  addons?: MenuAddonOption[];
  name: string;
  description: string;
  category: MenuCategory | (string & {});
  price: number;
  image: string;
  imageAlt: string;
  imageFit?: 'cover' | 'contain';
  isVegetarian: boolean;
  isAvailable: boolean;
}

export interface FoodCategory {
  id: string;
  name: string;
  tagline: string;
  image: string;
  imageAlt: string;
}

export interface FeaturedDish {
  id: string;
  menuItemId?: string;
  variantId?: string;
  variantName?: string;
  name: string;
  category: string;
  description: string;
  samplePrice: number;
  badge?: string;
  image: string;
  imageAlt: string;
}
