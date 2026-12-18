import type { NavItem } from '@/types';

export const PRIMARY_NAV_ITEMS: readonly NavItem[] = [
  { label: 'Home', to: '/', hash: '#top' },
  { label: 'Menu', to: '/menu' },
  { label: 'About', to: '/#about', hash: '#about' },
  { label: 'Contact', to: '/#contact', hash: '#contact' },
];
