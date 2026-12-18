import beveragesMojitoImg from '@/assets/images/beverages-mojito.jpg';
import burgerOgImg from '@/assets/images/burger-og.webp';
import friesPeriPeriImg from '@/assets/images/fries-peri-peri.webp';
import momosSteamedImg from '@/assets/images/momos-steamed.webp';
import pastaCreamyImg from '@/assets/images/pasta-creamy.webp';
import pizzaClassicImg from '@/assets/images/pizza-classic.webp';
import pizzaPaneerBbqImg from '@/assets/images/pizza-paneer-bbq.webp';
import type { FeaturedDish, FoodCategory } from '@/types';

export interface CategoryCardItem extends FoodCategory {
  imageFit: 'cover' | 'contain';
}

export interface SampleDishCardItem extends FeaturedDish {
  imageFit: 'cover' | 'contain';
}

export const FOOD_CATEGORIES: readonly CategoryCardItem[] = [
  {
    id: 'pizza',
    name: 'Pizza',
    tagline: 'Hand-stretched crusts & cheesy vegetarian toppings',
    image: pizzaClassicImg,
    imageAlt: 'Freshly baked vegetarian pizza with olives, peppers, and melted mozzarella',
    imageFit: 'contain',
  },
  {
    id: 'burgers',
    name: 'Burgers',
    tagline: 'Crispy herb patties, fresh veggies & signature sauces',
    image: burgerOgImg,
    imageAlt: 'Toasted sesame bun burger layered with vegetable patty, cheese, and sauces',
    imageFit: 'contain',
  },
  {
    id: 'momos',
    name: 'Momos',
    tagline: 'Steamed & wok-tossed dumplings with fiery red chutney',
    image: momosSteamedImg,
    imageAlt: 'Plate of steamed vegetarian momos served with spicy red chutney',
    imageFit: 'contain',
  },
  {
    id: 'pasta',
    name: 'Pasta',
    tagline: 'Creamy pink, alfredo & herb-infused penne bowls',
    image: pastaCreamyImg,
    imageAlt: 'Bowl of creamy pink sauce penne pasta garnished with olives and basil',
    imageFit: 'contain',
  },
  {
    id: 'beverages',
    name: 'Beverages',
    tagline: 'Virgin mint mojitos, coolers, shakes & iced teas',
    image: beveragesMojitoImg,
    imageAlt: 'Chilled virgin mint lime mojito and strawberry cooler with fresh mint',
    imageFit: 'cover',
  },
];

/**
 * Sample dishes strictly for homepage visual preview.
 * Live menu items and verified prices will be loaded from Supabase in a later phase.
 */
export const FEATURED_DISHES: readonly SampleDishCardItem[] = [
  {
    id: 'sample-paneer-bbq-pizza',
    name: 'Paneer Barbeque Pizza',
    category: 'Pizza',
    description: 'Smoky barbeque paneer cubes, crisp onions, and mozzarella on a golden crust.',
    samplePrice: 179,
    badge: 'Sample · Signature',
    image: pizzaPaneerBbqImg,
    imageAlt: 'Vegetarian paneer barbeque pizza with melted cheese',
    imageFit: 'contain',
  },
  {
    id: 'sample-mexican-king-burger',
    name: 'Mexican King Burger',
    category: 'Burgers',
    description: 'Golden vegetable patty layered with crisp lettuce, cheddar, and house salsa.',
    samplePrice: 99,
    badge: 'Sample · Popular',
    image: burgerOgImg,
    imageAlt: 'Gourmet vegetarian burger with cheese and crispy patty',
    imageFit: 'contain',
  },
  {
    id: 'sample-steamed-momos',
    name: 'Steamed Veg Momos',
    category: 'Momos',
    description: 'Delicate dumplings stuffed with finely chopped vegetables and spicy chilli dip.',
    samplePrice: 89,
    badge: 'Sample · 100% Veg',
    image: momosSteamedImg,
    imageAlt: 'Steamed vegetarian momos served with spicy chutney',
    imageFit: 'contain',
  },
  {
    id: 'sample-creamy-pasta',
    name: 'Creamy Mix-Sauce Pasta',
    category: 'Pasta',
    description: 'Penne tossed in a rich tomato-cream sauce with olives, herbs, and parmesan.',
    samplePrice: 149,
    badge: 'Sample · Chef Pick',
    image: pastaCreamyImg,
    imageAlt: 'Creamy mix-sauce penne pasta in a black bowl',
    imageFit: 'contain',
  },
  {
    id: 'sample-mint-mojito',
    name: 'Virgin Mint Mojito',
    category: 'Beverages',
    description: 'Freshly muddled mint leaves, zesty lime, and sparkling chill over crushed ice.',
    samplePrice: 79,
    badge: 'Sample · Chilled',
    image: beveragesMojitoImg,
    imageAlt: 'Tall chilled glasses of virgin mint mojito and strawberry refresher',
    imageFit: 'cover',
  },
  {
    id: 'sample-peri-peri-fries',
    name: 'Peri Peri Fries',
    category: 'Fast Food',
    description: 'Crispy golden fries dusted with peri-peri spices and served with creamy cheese dip.',
    samplePrice: 99,
    badge: 'Sample · Shareable',
    image: friesPeriPeriImg,
    imageAlt: 'Crispy peri-peri seasoned French fries with cheese dip',
    imageFit: 'contain',
  },
];
