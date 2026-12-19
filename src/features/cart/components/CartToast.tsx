import { ShoppingBag, X } from 'lucide-react';

export interface CartToastProps {
  message: string | null;
  onViewCart: () => void;
  onDismiss: () => void;
}

/**
 * Reusable live-status toast displayed when a dish is added to the cart.
 */
export function CartToast({ message, onViewCart, onDismiss }: CartToastProps) {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-4 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl border border-brand-gold/40 bg-brand-dark px-4 py-3 text-xs font-medium text-white shadow-[var(--shadow-header)] sm:text-sm"
    >
      <span className="min-w-0 truncate">{message}</span>

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={onViewCart}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-brand-gold px-3 py-1 text-xs font-bold text-brand-dark transition-colors hover:bg-brand-gold-hover"
        >
          <ShoppingBag className="size-3.5" aria-hidden="true" />
          <span>View Cart</span>
        </button>

        <button
          type="button"
          aria-label="Dismiss notification"
          onClick={onDismiss}
          className="inline-flex size-7 cursor-pointer items-center justify-center rounded-full text-white/75 transition-colors hover:bg-white/10 hover:text-white"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
