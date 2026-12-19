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

        <div className="mt-8 grid grid-cols-2 gap-3.5 sm:mt-10 sm:grid-cols-3 sm:gap-5 lg:grid-cols-5">
          {FOOD_CATEGORIES.map((category, index) => (
            <Link
              key={category.id}
              to={`/menu?category=${encodeURIComponent(category.name)}`}
              className={cn(
                'group flex flex-col items-center rounded-[var(--radius-card)] bg-brand-dark p-4 text-center text-white shadow-[var(--shadow-card)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-card-hover)] sm:p-6',
                index === FOOD_CATEGORIES.length - 1 &&
                  FOOD_CATEGORIES.length % 2 === 1 &&
                  'col-span-2 sm:col-span-1',
              )}
            >
              <div className="relative flex size-20 items-center justify-center overflow-hidden rounded-full border-[3px] border-brand-gold bg-surface-light shadow-inner sm:size-28 sm:border-4">
                <img
                  src={category.image}
                  alt={category.imageAlt}
                  width={240}
                  height={240}
                  loading="lazy"
                  decoding="async"
                  className={cn(
                    'size-full transition-transform duration-300 group-hover:scale-108',
                    category.imageFit === 'cover' ? 'object-cover' : 'object-contain p-2',
                  )}
                />
              </div>

              <h3 className="mt-3 font-display text-2xl font-bold text-brand-gold sm:mt-4 sm:text-3xl">
                {category.name}
              </h3>

              <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-on-dark-muted)] sm:mt-1.5">
                {category.tagline}
              </p>

              <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-white/90 transition-colors group-hover:text-brand-gold sm:mt-4">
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
