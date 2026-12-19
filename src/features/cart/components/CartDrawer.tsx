import { useEffect, useId, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, ShoppingBag, X } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui';
import { useCart } from '../hooks/useCart';
import { CartEmptyState } from './CartEmptyState';
import { CartItemRow } from './CartItemRow';
import { CartOrderSummary } from './CartOrderSummary';

/**
 * Responsive slide-over cart drawer accessible from any page via the Navbar cart button.
 */
export function CartDrawer() {
  const {
    items,
    totalItemCount,
    subtotal,
    isDrawerOpen,
    closeDrawer,
    incrementItem,
    decrementItem,
    removeItem,
  } = useCart();

  const titleId = useId();
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const { pathname } = useLocation();
  const prevPathnameRef = useRef(pathname);

  // Close drawer automatically when navigating to a new route
  useEffect(() => {
    if (prevPathnameRef.current !== pathname) {
      prevPathnameRef.current = pathname;
      closeDrawer();
    }
  }, [pathname, closeDrawer]);

  // Escape-key dismissal and focus move when opened
  useEffect(() => {
    if (!isDrawerOpen) return;

    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeDrawer();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isDrawerOpen, closeDrawer]);

  if (!isDrawerOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-[1px] transition-opacity"
        aria-hidden="true"
        onClick={closeDrawer}
      />

      {/* Drawer Panel */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 flex h-dvh w-full max-w-md flex-col bg-surface-light text-brand-dark shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--color-border-subtle)] bg-brand-dark px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="size-5 text-brand-gold" aria-hidden="true" />
            <h2 id={titleId} className="font-display text-2xl font-bold text-white">
              Your Cart
            </h2>
            {totalItemCount > 0 && (
              <span className="rounded-full bg-brand-gold px-2.5 py-0.5 text-xs font-bold text-brand-dark">
                {totalItemCount}
              </span>
            )}
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            aria-label="Close cart drawer"
            onClick={closeDrawer}
            className="inline-flex size-10 cursor-pointer items-center justify-center rounded-full border border-white/15 text-white transition-colors hover:border-brand-gold hover:text-brand-gold"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {items.length === 0 ? (
            <CartEmptyState onAction={closeDrawer} />
          ) : (
            <div className="space-y-3">
              {items.map((item) => (
                <CartItemRow
                  key={item.id}
                  item={item}
                  compact
                  onIncrement={incrementItem}
                  onDecrement={decrementItem}
                  onRemove={removeItem}
                />
              ))}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        {items.length > 0 && (
          <div className="border-t border-[var(--color-border-subtle)] bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgba(0,0,0,0.06)] sm:p-5">
            <CartOrderSummary totalItemCount={totalItemCount} subtotal={subtotal} />

            <div className="mt-4 flex flex-col gap-2.5">
              <Link
                to="/checkout"
                onClick={closeDrawer}
                className={buttonVariants({ variant: 'primary', size: 'md', fullWidth: true })}
              >
                <span>Proceed to Checkout</span>
                <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
              </Link>

              <div className="grid grid-cols-2 gap-2.5">
                <Button variant="outline" size="sm" fullWidth onClick={closeDrawer}>
                  Continue Shopping
                </Button>
                <Link
                  to="/cart"
                  onClick={closeDrawer}
                  className={buttonVariants({ variant: 'dark', size: 'sm', fullWidth: true })}
                >
                  Full Cart Page
                </Link>
              </div>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
