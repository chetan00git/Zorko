import { useEffect, useState } from 'react';
import { Clock, Compass, MapPin, Phone, UtensilsCrossed } from 'lucide-react';
import { Container, buttonVariants } from '@/components/ui';
import { APP_CONFIG, fetchPublicRestaurantSettings } from '@/services';
import type { PublicRestaurantSettings } from '@/types';
import { formatOpeningHoursSchedule } from '@/utils';
import { SectionHeading } from './SectionHeading';

/**
 * Contact details, live Supabase opening hours, and verified location landmark section.
 */
export function ContactSection() {
  const [settings, setSettings] = useState<PublicRestaurantSettings | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchPublicRestaurantSettings().then((data) => {
      if (!cancelled && data) setSettings(data);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const openingHoursRows = settings?.openingHours
    ? formatOpeningHoursSchedule(settings.openingHours)
    : null;
  return (
    <section
      id="contact"
      aria-labelledby="contact-heading"
      className="bg-surface-light py-16 sm:py-20 lg:py-24"
    >
      <Container>
        <SectionHeading
          headingId="contact-heading"
          eyebrow="Visit or Reach Out"
          title="Contact & Location"
          subtitle="Stop by for dine-in, takeaway, or call ahead for group tables and party enquiries."
        />

        <div className="mt-10 grid gap-6 lg:grid-cols-12 lg:gap-8">
          {/* Address & Phone Details */}
          <div className="flex flex-col justify-between rounded-[var(--radius-card)] bg-brand-dark p-7 text-white shadow-[var(--shadow-card)] sm:p-9 lg:col-span-6">
            <div>
              <h3 className="font-display text-3xl font-bold text-brand-gold">
                {APP_CONFIG.brandName}
              </h3>
              <p className="mt-1.5 text-sm text-[var(--color-text-on-dark-muted)]">
                {APP_CONFIG.restaurantType} &middot; {APP_CONFIG.cuisines.join(' · ')}
              </p>

              <dl className="mt-7 space-y-5 text-sm sm:text-base">
                <div className="flex items-start gap-3.5">
                  <dt className="sr-only">Address</dt>
                  <span
                    className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-gold/15 text-brand-gold"
                    aria-hidden="true"
                  >
                    <MapPin className="size-5" />
                  </span>
                  <dd>
                    <span className="block text-xs font-semibold tracking-wider text-brand-gold uppercase">
                      Address
                    </span>
                    <span className="mt-1 block leading-relaxed text-white">
                      {APP_CONFIG.address.line1}
                      <br />
                      {APP_CONFIG.address.cityState}
                    </span>
                  </dd>
                </div>

                <div className="flex items-start gap-3.5">
                  <dt className="sr-only">Phone Number</dt>
                  <span
                    className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-gold/15 text-brand-gold"
                    aria-hidden="true"
                  >
                    <Phone className="size-5" />
                  </span>
                  <dd>
                    <span className="block text-xs font-semibold tracking-wider text-brand-gold uppercase">
                      Phone
                    </span>
                    <a
                      href={APP_CONFIG.contact.phoneHref}
                      className="mt-1 inline-block text-lg font-bold text-white transition-colors hover:text-brand-gold"
                    >
                      {APP_CONFIG.contact.phoneDisplay}
                    </a>
                  </dd>
                </div>

                {openingHoursRows && (
                  <div className="flex items-start gap-3.5">
                    <dt className="sr-only">Opening Hours</dt>
                    <span
                      className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-gold/15 text-brand-gold"
                      aria-hidden="true"
                    >
                      <Clock className="size-5" />
                    </span>
                    <dd className="w-full">
                      <span className="block text-xs font-semibold tracking-wider text-brand-gold uppercase">
                        Opening Hours
                      </span>
                      <ul className="mt-2 grid grid-cols-1 gap-x-4 gap-y-1 text-xs sm:grid-cols-2">
                        {openingHoursRows.map((row) => (
                          <li key={row.day} className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-white/90">{row.label}</span>
                            <span className={row.closed ? 'text-amber-300' : 'text-white/75'}>
                              {row.hoursLabel}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            <div className="mt-8 flex flex-wrap gap-3 border-t border-white/10 pt-6">
              <a
                href={APP_CONFIG.contact.phoneHref}
                className={buttonVariants({ variant: 'primary', size: 'md' })}
              >
                <Phone className="size-4 shrink-0" aria-hidden="true" />
                <span>Call {APP_CONFIG.contact.phoneDisplay}</span>
              </a>
              <a
                href="#menu"
                className={buttonVariants({ variant: 'outline-light', size: 'md' })}
              >
                View Sample Menu
              </a>
            </div>
          </div>

          {/* Location Placeholder Card */}
          <div className="flex flex-col justify-between rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-white p-7 shadow-[var(--shadow-card)] sm:p-9 lg:col-span-6">
            <div>
              <div className="flex items-center justify-between gap-4">
                <span className="inline-flex items-center gap-2 rounded-full bg-brand-orange/10 px-3.5 py-1 text-xs font-bold tracking-wider text-brand-orange uppercase">
                  <Compass className="size-3.5" aria-hidden="true" />
                  <span>Landmark Guide</span>
                </span>
                <span className="text-xs font-medium text-ink-muted">Nahan, HP</span>
              </div>

              {/* Clean Architectural Map Placeholder */}
              <div className="mt-5 flex min-h-56 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--color-border-strong)] bg-surface-light p-6 text-center">
                <div
                  className="flex size-14 items-center justify-center rounded-full bg-brand-dark text-brand-gold shadow-sm"
                  aria-hidden="true"
                >
                  <MapPin className="size-6" />
                </div>
                <p className="mt-4 font-display text-2xl font-bold text-brand-dark">
                  Near Delhi Gate
                </p>
                <p className="mt-1 max-w-xs text-sm text-ink-muted">
                  Opposite Hindu Ashram, 11/7, Nahan, Himachal Pradesh
                </p>
                <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-brand-dark shadow-xs">
                  <UtensilsCrossed className="size-3.5 text-brand-orange" aria-hidden="true" />
                  <span>Interactive map embed coming in a later update</span>
                </p>
              </div>
            </div>

            <p className="mt-5 text-xs leading-relaxed text-ink-muted">
              Need help finding us or planning a group table? Call{' '}
              <a
                href={APP_CONFIG.contact.phoneHref}
                className="font-semibold text-brand-dark underline decoration-brand-gold underline-offset-2 hover:text-brand-orange"
              >
                {APP_CONFIG.contact.phoneDisplay}
              </a>{' '}
              for quick directions.
            </p>
          </div>
        </div>
      </Container>
    </section>
  );
}
