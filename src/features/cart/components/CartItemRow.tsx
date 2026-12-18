import { Minus, Plus, Trash2 } from 'lucide-react';
import type { CartItem } from '@/types';
import { cn, formatCurrency } from '@/utils';

export interface CartItemRowProps {
  item: CartItem;
  onIncrement: (id: string) => void;
  onDecrement: (id: string) => void;
  onRemove: (id: string) => void;
  compact?: boolean;
}

/**
 * Reusable line-item row shared across the Cart Drawer and Cart Page.
 */
export function CartItemRow({
  item,
  onIncrement,
  onDecrement,
  onRemove,
  compact = false,
}: CartItemRowProps) {
  const lineTotal = item.price * item.quantity;

  return (
    <div
      className={cn(
        'flex gap-3.5 rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-white p-3.5 shadow-2xs sm:gap-4 sm:p-4',
      )}
    >
      {/* Food Image */}
      <div
        className={cn(
          'shrink-0 overflow-hidden rounded-xl bg-surface-light',
          compact ? 'size-18' : 'size-20 sm:size-24',
        )}
      >
        <img
          src={item.image}
          alt={item.imageAlt}
          width={96}
          height={96}
          loading="lazy"
          decoding="async"
          className={cn(
            'size-full',
            item.imageFit === 'cover' ? 'object-cover' : 'object-contain p-1.5',
          )}
        />
      </div>

      {/* Item Info & Controls */}
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[11px] font-semibold tracking-wider text-brand-orange uppercase">
              {item.category}
            </span>
            <h3 className="truncate text-sm font-bold text-brand-dark sm:text-base">{item.name}</h3>
            {(item.variantName || (item.addonNames && item.addonNames.length > 0)) && (
              <p className="mt-0.5 text-xs font-medium text-ink-muted">
                {item.variantName ? item.variantName : ''}
                {item.variantName && item.addonNames && item.addonNames.length > 0 ? ' · ' : ''}
                {item.addonNames && item.addonNames.length > 0
                  ? `+ ${item.addonNames.join(', ')}`
                  : ''}
              </p>
            )}
            <p className="text-xs text-ink-muted">
              {formatCurrency(item.price)} each{' '}
              {!item.menuItemId && <span className="opacity-75">(sample)</span>}
            </p>
          </div>

          <button
            type="button"
            aria-label={`Remove ${item.name} from cart`}
            onClick={() => onRemove(item.id)}
            className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-red-50 hover:text-red-600"
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {/* Quantity Controls */}
          <div
            className="inline-flex items-center rounded-full border border-[var(--color-border-strong)] bg-surface-light/70 p-0.5"
            role="group"
            aria-label={`Quantity controls for ${item.name}`}
          >
            <button
              type="button"
              disabled={item.quantity <= 1}
              aria-label={`Decrease quantity of ${item.name}`}
              onClick={() => onDecrement(item.id)}
              className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-brand-dark transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Minus className="size-3.5" aria-hidden="true" />
            </button>
            <span
              className="min-w-7 text-center text-sm font-bold text-brand-dark"
              aria-label={`Selected quantity ${item.quantity}`}
            >
              {item.quantity}
            </span>
            <button
              type="button"
              aria-label={`Increase quantity of ${item.name}`}
              onClick={() => onIncrement(item.id)}
              className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-brand-dark transition-colors hover:bg-white"
            >
              <Plus className="size-3.5" aria-hidden="true" />
            </button>
          </div>

          <span className="text-sm font-bold text-brand-dark sm:text-base">
            {formatCurrency(lineTotal)}
          </span>
        </div>
      </div>
    </div>
  );
}
