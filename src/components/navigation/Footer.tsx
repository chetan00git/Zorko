import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, LockKeyhole, MapPin, Phone, UtensilsCrossed } from 'lucide-react';
import { Container } from '@/components/ui';
import { APP_CONFIG, fetchPublicRestaurantSettings } from '@/services';
import type { PublicRestaurantSettings } from '@/types';
import { formatOpeningHoursSchedule } from '@/utils';

const CURRENT_YEAR = new Date().getFullYear();

const FOOTER_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Our Menu', to: '/menu' },
  { label: 'Your Cart', to: '/cart' },
  { label: 'About Us', to: '/#about' },
  { label: 'Party Packages', to: '/#parties' },
  { label: 'Contact & Visit', to: '/#contact' },
] as const;

/**
 * Global site footer preserving the dark charcoal identity, quick links,
 * restaurant address, and telephone contact.
 */
export function Footer() {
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

  const openingRows = settings?.openingHours
    ? formatOpeningHoursSchedule(settings.openingHours)
    : null;

  return (
    <footer className="border-t border-white/10 bg-brand-dark text-white">
      <Container className="py-12 sm:py-14">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
          {/* Brand Summary */}
          <div>
            <div className="flex items-center gap-2.5">
              <span
                className="flex size-8 items-center justify-center rounded-full bg-brand-gold text-brand-dark"
                aria-hidden="true"
              >
                <UtensilsCrossed className="size-4" />
              </span>
              <p className="font-display text-3xl font-bold text-brand-gold">
                {APP_CONFIG.brandName}
              </p>
            </div>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-[var(--color-text-on-dark-muted)]">
              {APP_CONFIG.restaurantType} serving freshly prepared Fast Food, Pizza, Chinese,
              Mojitos, and celebration spreads in Nahan.
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h2 className="font-display text-2xl font-bold text-white">Quick Links</h2>
            <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm" role="list">
              {FOOTER_LINKS.map((link) => (
                <li key={link.label}>
                  <Link
                    to={link.to}
                    className="inline-block py-0.5 text-[var(--color-text-on-dark-muted)] transition-colors hover:text-brand-gold"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact Information */}
          <div>
            <h2 className="font-display text-2xl font-bold text-white">Contact Us</h2>
            <div className="mt-3 space-y-3 text-sm text-[var(--color-text-on-dark-muted)]">
              <p className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 size-4 shrink-0 text-brand-gold" aria-hidden="true" />
                <span>{APP_CONFIG.address.full}</span>
              </p>
              <p className="flex items-center gap-2.5">
                <Phone className="size-4 shrink-0 text-brand-gold" aria-hidden="true" />
                <a
                  href={APP_CONFIG.contact.phoneHref}
                  className="font-semibold text-brand-gold transition-colors hover:text-brand-gold-hover"
                >
                  {APP_CONFIG.contact.phoneDisplay}
                </a>
              </p>
              {openingRows && (
                <div className="flex items-start gap-2.5 pt-1">
                  <Clock className="mt-0.5 size-4 shrink-0 text-brand-gold" aria-hidden="true" />
                  <ul className="grid w-full grid-cols-1 gap-x-3 gap-y-0.5 text-xs">
                    {openingRows.map((row) => (
                      <li key={row.day} className="flex justify-between gap-2">
                        <span className="font-semibold text-white/85">{row.label}</span>
                        <span>{row.hoursLabel}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-2 border-t border-[var(--color-border-on-dark)] pt-6 text-center text-xs text-[var(--color-text-on-dark-muted)] sm:flex-row">
          <p>
            &copy; {CURRENT_YEAR} {APP_CONFIG.brandName}. All rights reserved.
          </p>
          <p>{APP_CONFIG.restaurantType} &middot; Nahan, Himachal Pradesh</p>
        </div>

        <div className="mt-3 flex justify-center sm:justify-end">
          <Link
            to="/admin/login"
            aria-label="Admin Login"
            className="inline-flex min-h-7 items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium text-white/45 transition-colors hover:text-brand-gold"
          >
            <LockKeyhole className="size-3 shrink-0" aria-hidden="true" />
            <span>Admin Login</span>
          </Link>
        </div>
      </Container>
    </footer>
  );
}
