import { Info } from 'lucide-react';
import { PRICING_CONFIG } from '@/services';
import type { OrderType, PublicRestaurantSettings } from '@/types';
import { formatCurrency } from '@/utils';

export interface CartOrderSummaryProps {
  totalItemCount: number;
  subtotal: number;
  orderType?: OrderType;
  restaurantSettings?: PublicRestaurantSettings | null;
  tone?: 'light' | 'dark';
}

/**
 * Displays item subtotal separately from configured delivery/tax settings.
 */
export function CartOrderSummary({
  totalItemCount,
  subtotal,
  orderType,
  restaurantSettings,
  tone = 'light',
}: CartOrderSummaryProps) {
  const isDark = tone === 'dark';
  const showDeliveryLine = !orderType || orderType === 'delivery';

  const configuredDelivery = restaurantSettings
    ? restaurantSettings.deliveryCharge
    : PRICING_CONFIG.deliveryCharge;
  const hasConfiguredDelivery = configuredDelivery !== null;

  const deliveryAmount =
    orderType === 'delivery' && hasConfiguredDelivery ? Number(configuredDelivery) : 0;

  const estimatedTax =
    restaurantSettings?.taxEnabled && restaurantSettings.taxRatePercent > 0
      ? Math.round(subtotal * restaurantSettings.taxRatePercent) / 100
      : 0;

  const estimatedTotal = Math.round((subtotal + deliveryAmount + estimatedTax) * 100) / 100;

  return (
    <div className="space-y-3 text-sm">
      <div className="flex items-center justify-between gap-4">
        <span className={isDark ? 'text-[var(--color-text-on-dark-muted)]' : 'text-ink-muted'}>
          Items Subtotal ({totalItemCount} {totalItemCount === 1 ? 'item' : 'items'})
        </span>
        <span className={isDark ? 'font-bold text-white' : 'font-bold text-brand-dark'}>
          {formatCurrency(subtotal)}
        </span>
      </div>

      {showDeliveryLine && (
        <div className="flex items-start justify-between gap-4">
          <span className={isDark ? 'text-[var(--color-text-on-dark-muted)]' : 'text-ink-muted'}>
            Delivery Charge
          </span>
          <span
            className={
              hasConfiguredDelivery
                ? isDark
                  ? 'font-semibold text-white'
                  : 'font-semibold text-brand-dark'
                : 'text-right text-xs font-medium text-brand-orange'
            }
          >
            {hasConfiguredDelivery
              ? formatCurrency(Number(configuredDelivery))
              : PRICING_CONFIG.deliveryChargeUnsetLabel}
          </span>
        </div>
      )}

      {restaurantSettings?.taxEnabled && restaurantSettings.taxRatePercent > 0 && (
        <div className="flex items-center justify-between gap-4">
          <span className={isDark ? 'text-[var(--color-text-on-dark-muted)]' : 'text-ink-muted'}>
            {restaurantSettings.taxLabel} ({restaurantSettings.taxRatePercent}%)
          </span>
          <span className={isDark ? 'font-semibold text-white' : 'font-semibold text-brand-dark'}>
            {formatCurrency(estimatedTax)}
          </span>
        </div>
      )}

      <div
        className={
          isDark
            ? 'flex items-center justify-between gap-4 border-t border-white/15 pt-3 text-base font-bold text-white'
            : 'flex items-center justify-between gap-4 border-t border-[var(--color-border-subtle)] pt-3 text-base font-bold text-brand-dark'
        }
      >
        <span>{restaurantSettings ? 'Estimated Total' : 'Subtotal Total'}</span>
        <span className="text-lg text-brand-gold">{formatCurrency(estimatedTotal)}</span>
      </div>

      <p
        className={
          isDark
            ? 'flex items-start gap-2 rounded-xl bg-white/5 p-2.5 text-xs text-[var(--color-text-on-dark-muted)]'
            : 'flex items-start gap-2 rounded-xl bg-brand-gold-soft p-2.5 text-xs text-brand-dark'
        }
      >
        <Info className="mt-0.5 size-3.5 shrink-0 text-brand-orange" aria-hidden="true" />
        <span>
          Final prices, availability, and applicable charges are verified and calculated on the
          server when you place your order.
        </span>
      </p>
    </div>
  );
}
