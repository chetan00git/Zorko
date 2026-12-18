import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Container } from '@/components/ui';
import { cn } from '@/utils';
import { FOOD_CATEGORIES } from '../data/homeData';
import { SectionHeading } from './SectionHeading';

/**
 * Showcases the five core culinary categories at House of Flavours.
 */
export function CategoryGrid() {
  return (
    <section
      id="categories"
      aria-labelledby="categories-heading"
      className="bg-white py-16 sm:py-20 lg:py-24"
    >
      <Container>
        <SectionHeading
          headingId="categories-heading"
          eyebrow="Explore Our Kitchen"
          title="Food Categories"
          subtitle="From oven-fresh pizzas and loaded burgers to comforting Chinese momos, pasta, and chilled mojitos."
        />

        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
          {FOOD_CATEGORIES.map((category) => (
            <Link
              key={category.id}
              to={`/menu?category=${encodeURIComponent(category.name)}`}
              className="group flex flex-col items-center rounded-[var(--radius-card)] bg-brand-dark p-6 text-center text-white shadow-[var(--shadow-card)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-card-hover)]"
            >
              <div className="relative flex size-28 items-center justify-center overflow-hidden rounded-full border-4 border-brand-gold bg-surface-light shadow-inner sm:size-32">
                <img
                  src={category.image}
                  alt={category.imageAlt}
                  width={240}
                  height={240}
                  loading="lazy"
                  decoding="async"
                  className={cn(
                    'size-full transition-transform duration-300 group-hover:scale-108',
                    category.imageFit === 'cover' ? 'object-cover' : 'object-contain p-2.5',
                  )}
                />
              </div>

              <h3 className="mt-4 font-display text-3xl font-bold text-brand-gold">
                {category.name}
              </h3>

              <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-text-on-dark-muted)]">
                {category.tagline}
              </p>

              <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-white/90 transition-colors group-hover:text-brand-gold">
                <span>Browse {category.name}</span>
                <ArrowUpRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      </Container>
    </section>
  );
}
