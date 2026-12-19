import { ArrowRight, Leaf, Sparkles, Utensils } from 'lucide-react';
import { Link } from 'react-router-dom';
import heroFeastImg from '@/assets/images/hero-feast.jpg';
import { Container, buttonVariants } from '@/components/ui';
import { APP_CONFIG } from '@/services';

const HERO_HIGHLIGHTS = [
  { icon: Leaf, label: '100% Vegetarian Kitchen' },
  { icon: Utensils, label: 'Fast Food, Pizza & Chinese' },
  { icon: Sparkles, label: 'Freshly Prepared to Order' },
] as const;

/**
 * Full-width restaurant hero showcasing food photography, brand headline,
 * concise introduction, and primary navigation CTAs.
 */
export function HeroSection() {
  return (
    <section
      aria-labelledby="hero-heading"
      className="relative isolate overflow-hidden bg-brand-dark text-white"
    >
      {/* Background photography (LCP candidate) */}
      <img
        src={heroFeastImg}
        alt="Freshly crafted gourmet burger and golden fries on a wooden board"
        width={1280}
        height={720}
        fetchPriority="high"
        decoding="async"
        className="absolute inset-0 -z-20 size-full object-cover object-center sm:object-right"
      />

      {/* Contrast scrim ensuring crisp legibility across mobile and desktop */}
      <div
        className="absolute inset-0 -z-10 bg-gradient-to-r from-brand-dark/95 via-brand-dark/80 to-brand-dark/45"
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 -z-10 bg-gradient-to-t from-brand-dark/70 via-transparent to-brand-dark/30 sm:hidden"
        aria-hidden="true"
      />

      <Container className="flex min-h-[25rem] items-center py-12 sm:min-h-[29rem] sm:py-16 lg:min-h-[33rem] lg:py-20">
        <div className="max-w-xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-gold/35 bg-brand-gold/15 px-3.5 py-1 text-xs font-semibold tracking-wider text-brand-gold uppercase">
            <Leaf className="size-3.5 shrink-0" aria-hidden="true" />
            <span>{APP_CONFIG.restaurantType} &middot; Nahan</span>
          </span>

          <h1
            id="hero-heading"
            className="mt-4 font-display text-4xl leading-[1.08] font-bold tracking-wide text-white sm:text-6xl lg:text-7xl"
          >
            {APP_CONFIG.brandName}
          </h1>

          <p className="mt-4 max-w-lg text-base leading-relaxed text-[var(--color-text-on-dark-muted)] sm:text-lg">
            Crafted vegetarian pizzas, gourmet burgers, steamed momos, creamy pasta, and chilled
            mojitos — made fresh near Delhi Gate, Nahan for dine-in, takeaway, and celebrations.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3.5">
            <a href="#menu" className={buttonVariants({ variant: 'primary', size: 'lg' })}>
              <span>Order Online</span>
              <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
            </a>
            <Link
              to="/menu"
              className={buttonVariants({ variant: 'outline-light', size: 'lg' })}
            >
              <span>Explore Menu</span>
            </Link>
          </div>

          <ul
            className="mt-10 flex flex-wrap gap-x-6 gap-y-2.5 border-t border-white/15 pt-6 text-xs font-medium text-white/90 sm:text-sm"
            role="list"
          >
            {HERO_HIGHLIGHTS.map(({ icon: Icon, label }) => (
              <li key={label} className="inline-flex items-center gap-2">
                <Icon className="size-4 shrink-0 text-brand-gold" aria-hidden="true" />
                <span>{label}</span>
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  );
}
