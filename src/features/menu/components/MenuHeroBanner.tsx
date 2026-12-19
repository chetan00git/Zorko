import { Info, Leaf } from 'lucide-react';
import aboutRestaurantImg from '@/assets/images/about-restaurant.jpg';
import { Container } from '@/components/ui';
import { APP_CONFIG } from '@/services';

export interface MenuHeroBannerProps {
  isLiveCatalog?: boolean;
}

/**
 * Compact food-photography banner introducing the Menu page.
 */
export function MenuHeroBanner({ isLiveCatalog = false }: MenuHeroBannerProps) {
  return (
    <section
      aria-labelledby="menu-page-heading"
      className="relative isolate overflow-hidden bg-brand-dark text-white"
    >
      <img
        src={aboutRestaurantImg}
        alt="Assorted vegetarian dishes including pizza, burger, momos, pasta, and mint mojitos"
        width={960}
        height={720}
        fetchPriority="high"
        decoding="async"
        className="absolute inset-0 -z-20 size-full object-cover object-center"
      />
      <div
        className="absolute inset-0 -z-10 bg-gradient-to-r from-brand-dark/95 via-brand-dark/88 to-brand-dark/70"
        aria-hidden="true"
      />

      <Container className="py-9 sm:py-14">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-brand-gold/35 bg-brand-gold/15 px-3.5 py-1 text-xs font-semibold tracking-wider text-brand-gold uppercase">
              <Leaf className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{APP_CONFIG.restaurantType}</span>
            </span>

            <h1
              id="menu-page-heading"
              className="mt-3 font-display text-4xl leading-tight font-bold text-white sm:text-5xl"
            >
              Our Menu
            </h1>

            <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-on-dark-muted)] sm:text-base">
              Explore our freshly prepared favourites.
            </p>
          </div>

          {!isLiveCatalog && (
            <div className="inline-flex max-w-sm items-start gap-2 rounded-xl border border-brand-gold/30 bg-brand-dark/80 px-3.5 py-2.5 text-xs text-[var(--color-text-on-dark-muted)]">
              <Info className="mt-0.5 size-4 shrink-0 text-brand-gold" aria-hidden="true" />
              <span>
                Sample menu preview — prices and availability shown are illustrative placeholders
                until live menu sync is enabled.
              </span>
            </div>
          )}
        </div>
      </Container>
    </section>
  );
}
