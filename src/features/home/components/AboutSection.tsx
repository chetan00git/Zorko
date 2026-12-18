import { ChefHat, Flame, Leaf } from 'lucide-react';
import aboutRestaurantImg from '@/assets/images/about-restaurant.jpg';
import { Container, buttonVariants } from '@/components/ui';
import { APP_CONFIG } from '@/services';
import { SectionHeading } from './SectionHeading';

const KITCHEN_PILLARS = [
  {
    icon: Leaf,
    title: '100% Pure Vegetarian',
    description: 'Every dish on our menu is thoughtfully prepared in a vegetarian kitchen.',
  },
  {
    icon: ChefHat,
    title: 'Freshly Prepared',
    description: 'Hand-stretched pizzas, crisp patties, steamed momos, and sauces made fresh.',
  },
  {
    icon: Flame,
    title: 'Multi-Cuisine Favourites',
    description: 'A welcoming mix of Fast Food, Pizza, Chinese comfort dishes, and Mojitos.',
  },
] as const;

/**
 * Brand story section introducing House of Flavours as a vegetarian destination in Nahan.
 */
export function AboutSection() {
  return (
    <section id="about" aria-labelledby="about-heading" className="bg-white py-16 sm:py-20 lg:py-24">
      <Container>
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Editorial Food Photography */}
          <div className="lg:col-span-6">
            <div className="relative overflow-hidden rounded-[var(--radius-card)] bg-surface-light shadow-[var(--shadow-card)]">
              <img
                src={aboutRestaurantImg}
                alt="Freshly served vegetarian paneer pizza, gourmet burger, steamed momos, pasta, and mint mojitos at House of Flavours"
                width={1024}
                height={768}
                loading="lazy"
                decoding="async"
                className="aspect-[4/3] w-full object-cover transition-transform duration-500 hover:scale-[1.03]"
              />
              <div className="absolute inset-x-0 bottom-0 h-1.5 bg-gradient-to-r from-brand-gold via-brand-orange to-brand-gold" />
            </div>
          </div>

          {/* Story Copy */}
          <div className="lg:col-span-6">
            <SectionHeading
              headingId="about-heading"
              eyebrow="Our Story"
              title={`Welcome to ${APP_CONFIG.brandName}`}
              align="left"
            />

            <p className="mt-4 text-sm leading-relaxed text-ink-muted sm:text-base">
              Located near Delhi Gate in Nahan, Himachal Pradesh, {APP_CONFIG.brandName} is a warm
              neighbourhood vegetarian restaurant built around bold flavours and casual comfort.
              Whether you are stopping by for a sizzling slice of pizza, comforting Chinese momos, a
              loaded burger, or a chilled mojito with friends, every plate is cooked fresh to
              order.
            </p>

            <ul className="mt-6 space-y-4" role="list">
              {KITCHEN_PILLARS.map(({ icon: Icon, title, description }) => (
                <li key={title} className="flex items-start gap-3.5">
                  <span
                    className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-gold/20 text-brand-dark"
                    aria-hidden="true"
                  >
                    <Icon className="size-4.5 text-brand-orange" />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-brand-dark sm:text-base">{title}</h3>
                    <p className="text-xs leading-relaxed text-ink-muted sm:text-sm">
                      {description}
                    </p>
                  </div>
                </li>
              ))}
            </ul>

            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#menu" className={buttonVariants({ variant: 'dark', size: 'md' })}>
                Browse Featured Dishes
              </a>
              <a href="#contact" className={buttonVariants({ variant: 'outline', size: 'md' })}>
                Visit Us in Nahan
              </a>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
