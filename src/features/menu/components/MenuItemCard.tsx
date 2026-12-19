import { useState } from 'react';
import { Check, ShoppingBag } from 'lucide-react';
import { Button } from '@/components/ui';
import type { MenuAddonOption, MenuItem, MenuVariantOption } from '@/types';
import { cn, formatCurrency } from '@/utils';

export interface MenuItemCardProps {
  item: MenuItem;
  onAddToCart: (
    item: MenuItem,
    selectedVariant?: MenuVariantOption,
    selectedAddons?: MenuAddonOption[],
  ) => void;
}

/**
 * Consistent menu item card displaying food image, vegetarian mark,
 * availability status, optional variant selector, paid addons, price, and Add to Cart CTA.
 */
export function MenuItemCard({ item, onAddToCart }: MenuItemCardProps) {
  const variants = item.variants ?? [];
  const addons = item.addons ?? [];
  const [selectedVariantId, setSelectedVariantId] = useState<string | undefined>(
    item.variantId ?? variants[0]?.id,
  );
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);

  const activeVariant =
    variants.find((variant) => variant.id === selectedVariantId) ?? variants[0];
  const selectedAddons = addons.filter((addon) => selectedAddonIds.includes(addon.id));
  const addonTotal = selectedAddons.reduce((sum, addon) => sum + addon.price, 0);
  const displayPrice = (activeVariant ? activeVariant.price : item.price) + addonTotal;

  const toggleAddon = (addonId: string) => {
    setSelectedAddonIds((prev) =>
      prev.includes(addonId) ? prev.filter((id) => id !== addonId) : [...prev, addonId],
    );
  };

  return (
    <article
      className={cn(
        'group flex h-full flex-col overflow-hidden rounded-[var(--radius-card)] bg-brand-dark text-white shadow-[var(--shadow-card)] transition-all duration-300',
        item.isAvailable
          ? 'hover:-translate-y-1 hover:shadow-[var(--shadow-card-hover)]'
          : 'opacity-85',
      )}
    >
      {/* Image Container (locked 4:3 ratio across mobile, tablet, and laptop) */}
      <div className="relative flex aspect-[4/3] w-full shrink-0 items-center justify-center overflow-hidden rounded-bl-[var(--radius-corner-accent)] bg-white">
        <img
          src={item.image}
          alt={item.imageAlt}
          width={480}
          height={320}
          loading="lazy"
          decoding="async"
          className={cn(
            'size-full transition-transform duration-300',
            item.isAvailable && 'group-hover:scale-105',
            !item.isAvailable && 'grayscale-[35%]',
            item.imageFit === 'cover' ? 'object-cover' : 'object-contain p-4',
          )}
        />

        {/* Category Pill */}
        <span className="absolute top-3 left-3 rounded-full bg-brand-dark/90 px-3 py-1 text-[11px] font-bold tracking-wide text-brand-gold uppercase">
          {item.category}
        </span>

        {/* Availability Badge */}
        <span
          className={cn(
            'absolute top-3 right-3 rounded-full px-2.5 py-1 text-[11px] font-bold',
            item.isAvailable
              ? 'bg-emerald-600 text-white'
              : 'bg-slate-700 text-slate-100',
          )}
        >
          {item.isAvailable ? 'Available' : 'Unavailable'}
        </span>
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          {item.isVegetarian && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
              <span
                className="flex size-4 items-center justify-center rounded-[3px] border border-emerald-400"
                aria-hidden="true"
              >
                <span className="size-2 rounded-full bg-emerald-400" />
              </span>
              <span>Pure Veg</span>
            </span>
          )}

          {!item.menuItemId && (
            <span className="text-[11px] font-medium text-[var(--color-text-on-dark-muted)]">
              Sample Preview
            </span>
          )}
        </div>

        <h2 className="mt-2.5 text-lg leading-snug font-bold text-white">{item.name}</h2>

        <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-text-on-dark-muted)]">
          {item.description}
        </p>

        {/* Variant selector when multiple portions/sizes exist */}
        {variants.length > 1 && (
          <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={`Size options for ${item.name}`}>
            {variants.map((variant) => {
              const isSelected = variant.id === activeVariant?.id;
              return (
                <button
                  key={variant.id}
                  type="button"
                  onClick={() => setSelectedVariantId(variant.id)}
                  className={cn(
                    'cursor-pointer rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors',
                    isSelected
                      ? 'border-brand-gold bg-brand-gold text-brand-dark'
                      : 'border-white/20 text-white/85 hover:border-brand-gold/60',
                  )}
                >
                  {variant.name}
                </button>
              );
            })}
          </div>
        )}

        {/* Optional paid add-ons */}
        {addons.length > 0 && (
          <div className="mt-3 space-y-1.5" role="group" aria-label={`Add-ons for ${item.name}`}>
            <span className="block text-[11px] font-semibold tracking-wider text-[var(--color-text-on-dark-muted)] uppercase">
              Add-ons
            </span>
            <div className="flex flex-wrap gap-1.5">
              {addons.map((addon) => {
                const isSelected = selectedAddonIds.includes(addon.id);
                return (
                  <button
                    key={addon.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => toggleAddon(addon.id)}
                    className={cn(
                      'inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors',
                      isSelected
                        ? 'border-brand-gold bg-brand-gold/20 text-brand-gold'
                        : 'border-white/20 text-white/80 hover:border-brand-gold/60',
                    )}
                  >
                    {isSelected && <Check className="size-3" aria-hidden="true" />}
                    <span>
                      {addon.name} (+{formatCurrency(addon.price)})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-white/10 pt-4">
          <div>
            <span className="block text-[10px] font-semibold tracking-wider text-[var(--color-text-on-dark-muted)] uppercase">
              {item.menuItemId
                ? activeVariant?.name ?? 'Price'
                : 'Sample Price'}
            </span>
            <span className="text-xl font-bold text-brand-gold">
              {formatCurrency(displayPrice)}
            </span>
          </div>

          <Button
            variant="primary"
            size="sm"
            disabled={!item.isAvailable}
            leftIcon={<ShoppingBag className="size-4" />}
            onClick={() => onAddToCart(item, activeVariant, selectedAddons)}
          >
            {item.isAvailable ? 'Add to Cart' : 'Unavailable'}
          </Button>
        </div>
      </div>
    </article>
  );
}
