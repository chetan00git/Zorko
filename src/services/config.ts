/**
 * Application and restaurant identity configuration.
 * Supabase client initialization will live in src/services/ in a later phase.
 */
export const APP_CONFIG = {
  brandName: 'House of Flavours',
  brandTagline: 'Freshly Crafted Vegetarian Kitchen',
  restaurantType: '100% Vegetarian Restaurant',
  cuisines: ['Fast Food', 'Pizza', 'Chinese'],
  address: {
    line1: '11/7, Near Delhi Gate, Opposite Hindu Ashram',
    cityState: 'Nahan, Himachal Pradesh',
    full: '11/7, Near Delhi Gate, Opposite Hindu Ashram, Nahan, Himachal Pradesh',
  },
  contact: {
    phoneDisplay: '78765 59935',
    phoneHref: 'tel:+917876559935',
  },
} as const;

/**
 * Configurable pricing metadata.
 * Delivery charge stays null until configured via environment or Supabase settings.
 */
export const PRICING_CONFIG = {
  deliveryCharge: null as number | null,
  deliveryChargeUnsetLabel: 'To be confirmed (configurable)',
} as const;
