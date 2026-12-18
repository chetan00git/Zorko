import { Cake, PartyPopper, Phone, Users } from 'lucide-react';
import partyFeastImg from '@/assets/images/party-feast.jpg';
import { Container, buttonVariants } from '@/components/ui';
import { APP_CONFIG } from '@/services';
import { SectionHeading } from './SectionHeading';

const OCCASION_TYPES = [
  { icon: Cake, label: 'Birthday Celebrations' },
  { icon: Users, label: 'Kitty Parties' },
  { icon: PartyPopper, label: 'Family Get-Togethers' },
] as const;

/**
 * Promotional section highlighting group dining and party celebrations
 * without inventing unverified pricing or package commitments.
 */
export function PartyPackagesSection() {
  return (
    <section
      id="parties"
      aria-labelledby="parties-heading"
      className="bg-brand-dark py-16 text-white sm:py-20 lg:py-24"
    >
      <Container>
        <div className="grid items-center gap-10 rounded-[var(--radius-card)] border border-white/10 bg-brand-dark-elevated p-6 shadow-[var(--shadow-card)] sm:p-10 lg:grid-cols-12 lg:gap-12">
          {/* Copy & CTA */}
          <div className="lg:col-span-6">
            <SectionHeading
              headingId="parties-heading"
              eyebrow="Celebrate With Us"
              title="Party Packages & Special Occasions"
              align="left"
              tone="dark"
            />

            <p className="mt-4 text-sm leading-relaxed text-[var(--color-text-on-dark-muted)] sm:text-base">
              Planning a birthday bash, a lively kitty party, or a relaxed family get-together in
              Nahan? Our kitchen puts together customisable vegetarian spreads featuring pizzas,
              burgers, Chinese starters, fries, desserts, and chilled mojitos tailored to your
              group size.
            </p>

            <ul className="mt-6 flex flex-wrap gap-3" role="list">
              {OCCASION_TYPES.map(({ icon: Icon, label }) => (
                <li
                  key={label}
                  className="inline-flex items-center gap-2 rounded-full border border-brand-gold/30 bg-brand-dark/60 px-3.5 py-1.5 text-xs font-semibold text-white sm:text-sm"
                >
                  <Icon className="size-4 shrink-0 text-brand-gold" aria-hidden="true" />
                  <span>{label}</span>
                </li>
              ))}
            </ul>

            <p className="mt-5 text-xs text-[var(--color-text-on-dark-muted)]">
              Reach out to our team to discuss guest count, preferred dishes, and table
              arrangements.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3.5">
              <a href="#contact" className={buttonVariants({ variant: 'primary', size: 'md' })}>
                <span>Contact Us</span>
              </a>
              <a
                href={APP_CONFIG.contact.phoneHref}
                className={buttonVariants({ variant: 'outline-light', size: 'md' })}
              >
                <Phone className="size-4 shrink-0" aria-hidden="true" />
                <span>Call {APP_CONFIG.contact.phoneDisplay}</span>
              </a>
            </div>
          </div>

          {/* Celebration Spread Photo */}
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-[var(--radius-card)] border-t-4 border-brand-gold shadow-[var(--shadow-card)]">
              <img
                src={partyFeastImg}
                alt="Celebration feast table with vegetarian pizzas, burgers, peri-peri fries, brownie dessert, and refreshing mojitos"
                width={1024}
                height={768}
                loading="lazy"
                decoding="async"
                className="aspect-[4/3] w-full object-cover transition-transform duration-500 hover:scale-[1.03]"
              />
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
