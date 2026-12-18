import { ShoppingBag } from 'lucide-react';
import { Link } from 'react-router-dom';
import { buttonVariants } from '@/components/ui';

export interface CartEmptyStateProps {
  onAction?: () => void;
  title?: string;
  description?: string;
}

/**
 * Friendly empty-cart view guiding visitors back to the menu.
 */
export function CartEmptyState({
  onAction,
  title = 'Your cart is empty',
  description = 'Browse our freshly crafted vegetarian pizzas, burgers, momos, pasta, and mojitos to start your order.',
}: CartEmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[var(--radius-card)] border border-dashed border-[var(--color-border-strong)] bg-white px-6 py-12 text-center">
      <span
        className="flex size-14 items-center justify-center rounded-full bg-brand-gold/20 text-brand-orange"
        aria-hidden="true"
      >
        <ShoppingBag className="size-6" />
      </span>

      <h2 className="mt-4 font-display text-3xl font-bold text-brand-dark">{title}</h2>
      <p className="mt-2 max-w-sm text-sm text-ink-muted">{description}</p>

      <div className="mt-6">
        <Link
          to="/menu"
          onClick={onAction}
          className={buttonVariants({ variant: 'primary', size: 'md' })}
        >
          Explore Menu
        </Link>
      </div>
    </div>
  );
}
