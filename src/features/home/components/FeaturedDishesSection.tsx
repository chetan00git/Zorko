import { useEffect, useState } from 'react';
import { ArrowRight, Info, ShoppingBag } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, Container, buttonVariants } from '@/components/ui';
import { CartToast, useCart } from '@/features/cart';
import { fetchPublicMenuCatalog } from '@/services';
import { cn, formatCurrency } from '@/utils';
import { FEATURED_DISHES, type SampleDishCardItem } from '../data/homeData';
import { SectionHeading } from './SectionHeading';

/**
 * Displays a curated grid of dishes wired to live Supabase menu records when available
 * (falling back to sample preview dishes) and connected to global Cart state.
 */
export function FeaturedDishesSection() {
  const { addItem, openDrawer } = useCart();
  const [dishes, setDishes] = useState<readonly SampleDishCardItem[]>(FEATURED_DISHES);
  const [isLiveCatalog, setIsLiveCatalog] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchPublicMenuCatalog().then((liveCatalog) => {
      if (cancelled || !liveCatalog || liveCatalog.items.length === 0) return;

      const mapped: SampleDishCardItem[] = liveCatalog.items.slice(0, 6).map((item) => ({
        id: item.id,
        menuItemId: item.menuItemId,
        variantId: item.variantId,
        variantName: item.variantName,
        name: item.name,
        category: item.category,
        description: item.description,
        samplePrice: item.price,
        badge: item.variantName ?? '100% Veg',
        image: item.image,
        imageAlt: item.imageAlt,
        imageFit: item.imageFit ?? 'contain',
      }));

      setDishes(mapped);
      setIsLiveCatalog(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => {
      setToastMessage(null);
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  return (
    <section
      id="menu"
      aria-labelledby="featured-dishes-heading"
      className="bg-surface-light py-16 sm:py-20 lg:py-24"
    >
      <Container>
        <SectionHeading
          headingId="featured-dishes-heading"
          eyebrow={isLiveCatalog ? 'Fresh From Our Kitchen' : 'Sample Menu Preview'}
          title="Featured Dishes"
          subtitle="A glimpse of our vegetarian favourites across pizzas, burgers, momos, pasta, and refreshers."
        />

        {!isLiveCatalog && (
          <div className="mx-auto mt-6 flex max-w-2xl items-center justify-center gap-2 rounded-full border border-brand-gold/50 bg-brand-gold-soft px-4 py-2 text-center text-xs font-medium text-brand-dark sm:text-sm">
            <Info className="size-4 shrink-0 text-brand-orange" aria-hidden="true" />
            <span>
              Sample dishes &amp; illustrative prices shown until live menu items are loaded from
              the database.
            </span>
          </div>
        )}

        {/* Dish Cards Grid */}
        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {dishes.map((dish) => (
            <article
              key={dish.id}
              className="group flex flex-col overflow-hidden rounded-[var(--radius-card)] bg-brand-dark text-white shadow-[var(--shadow-card)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-card-hover)]"
            >
              {/* Signature curved light food stage inspired by reference design */}
              <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-bl-[var(--radius-corner-accent)] bg-white">
                <img
                  src={dish.image}
                  alt={dish.imageAlt}
                  width={480}
                  height={320}
                  loading="lazy"
                  decoding="async"
                  className={cn(
                    'size-full transition-transform duration-300 group-hover:scale-105',
                    dish.imageFit === 'cover' ? 'object-cover' : 'object-contain p-5',
                  )}
                />
                {dish.badge && (
                  <span className="absolute top-3 left-3 rounded-full bg-brand-dark/90 px-3 py-1 text-[11px] font-bold tracking-wide text-brand-gold uppercase">
                    {dish.badge}
                  </span>
                )}
              </div>

              {/* Card Details */}
              <div className="flex flex-1 flex-col p-6">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold tracking-wider text-brand-orange uppercase">
                    {dish.category}
                  </span>
                  <span className="rounded-full border border-white/15 px-2.5 py-0.5 text-[11px] font-medium text-[var(--color-text-on-dark-muted)]">
                    100% Veg
                  </span>
                </div>

                <h3 className="mt-2 text-lg leading-snug font-bold text-white">{dish.name}</h3>

                <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-text-on-dark-muted)]">
                  {dish.description}
                </p>

                <div className="mt-auto flex items-center justify-between gap-4 border-t border-white/10 pt-5">
                  <div>
                    <span className="block text-[11px] font-medium tracking-wide text-[var(--color-text-on-dark-muted)] uppercase">
                      {dish.menuItemId ? dish.variantName ?? 'Price' : 'Sample Price'}
                    </span>
                    <span className="text-xl font-bold text-brand-gold">
                      {formatCurrency(dish.samplePrice)}
                    </span>
                  </div>

                  <Button
                    variant="primary"
                    size="sm"
                    leftIcon={<ShoppingBag className="size-4" />}
                    onClick={() => {
                      addItem({
                        id: dish.id,
                        menuItemId: dish.menuItemId,
                        variantId: dish.variantId,
                        variantName: dish.variantName,
                        name: dish.name,
                        category: dish.category,
                        price: dish.samplePrice,
                        image: dish.image,
                        imageAlt: dish.imageAlt,
                        imageFit: dish.imageFit,
                      });
                      setToastMessage(`Added "${dish.name}" to your cart`);
                    }}
                  >
                    Add to Cart
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>

        <div className="mt-10 text-center">
          <Link to="/menu" className={buttonVariants({ variant: 'dark', size: 'lg' })}>
            <span>Explore Full Menu</span>
            <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
          </Link>
        </div>
      </Container>

      <CartToast
        message={toastMessage}
        onViewCart={() => {
          setToastMessage(null);
          openDrawer();
        }}
        onDismiss={() => setToastMessage(null)}
      />
    </section>
  );
}
