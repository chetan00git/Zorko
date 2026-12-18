import { ArrowLeft, ArrowRight, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, Container, buttonVariants } from '@/components/ui';
import {
  CartEmptyState,
  CartItemRow,
  CartOrderSummary,
  useCart,
} from '@/features/cart';
import { useDocumentTitle } from '@/hooks';

/**
 * Dedicated full-page Cart view with quantity adjustments, order summary, and checkout CTA.
 */
export function CartPage() {
  useDocumentTitle('Your Cart');
  const { items, totalItemCount, subtotal, incrementItem, decrementItem, removeItem, clearCart } =
    useCart();

  return (
    <section className="min-h-[70dvh] bg-surface-light py-10 sm:py-14">
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-border-subtle)] pb-6">
          <div>
            <p className="text-xs font-bold tracking-[0.16em] text-brand-orange uppercase">
              Order Review
            </p>
            <h1 className="mt-1 font-display text-4xl font-bold text-brand-dark sm:text-5xl">
              Your Cart
            </h1>
          </div>

          {items.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<Trash2 className="size-4" />}
              onClick={clearCart}
              className="text-red-600 hover:bg-red-50 hover:text-red-700"
            >
              Clear Cart
            </Button>
          )}
        </div>

        <div className="mt-8">
          {items.length === 0 ? (
            <CartEmptyState />
          ) : (
            <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
              {/* Items List */}
              <div className="space-y-4 lg:col-span-7">
                {items.map((item) => (
                  <CartItemRow
                    key={item.id}
                    item={item}
                    onIncrement={incrementItem}
                    onDecrement={decrementItem}
                    onRemove={removeItem}
                  />
                ))}

                <div className="pt-2">
                  <Link
                    to="/menu"
                    className={buttonVariants({ variant: 'outline', size: 'sm' })}
                  >
                    <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
                    <span>Continue Shopping</span>
                  </Link>
                </div>
              </div>

              {/* Order Summary Card */}
              <aside
                aria-label="Order summary"
                className="rounded-[var(--radius-card)] bg-brand-dark p-6 text-white shadow-[var(--shadow-card)] sm:p-7 lg:sticky lg:top-24 lg:col-span-5"
              >
                <h2 className="font-display text-3xl font-bold text-brand-gold">Order Summary</h2>

                <div className="mt-5">
                  <CartOrderSummary
                    totalItemCount={totalItemCount}
                    subtotal={subtotal}
                    tone="dark"
                  />
                </div>

                <div className="mt-6 flex flex-col gap-3">
                  <Link
                    to="/checkout"
                    className={buttonVariants({ variant: 'primary', size: 'lg', fullWidth: true })}
                  >
                    <span>Proceed to Checkout</span>
                    <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
                  </Link>

                  <Link
                    to="/menu"
                    className={buttonVariants({
                      variant: 'outline-light',
                      size: 'md',
                      fullWidth: true,
                    })}
                  >
                    Continue Shopping
                  </Link>
                </div>
              </aside>
            </div>
          )}
        </div>
      </Container>
    </section>
  );
}
