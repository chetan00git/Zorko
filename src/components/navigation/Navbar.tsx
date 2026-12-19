import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, ShoppingBag, UtensilsCrossed, X } from 'lucide-react';
import { Container, buttonVariants } from '@/components/ui';
import { useCart } from '@/features/cart';
import { useMediaQuery, useScrolled } from '@/hooks';
import { APP_CONFIG } from '@/services';
import type { NavItem } from '@/types';
import { cn } from '@/utils';
import { PRIMARY_NAV_ITEMS } from './navItems';

/**
 * Sticky, mobile-first primary site header with live Cart badge and responsive navigation.
 */
export function Navbar() {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const menuId = useId();
  const toggleButtonRef = useRef<HTMLButtonElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const isScrolled = useScrolled(12);
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const { totalItemCount, openDrawer } = useCart();

  const currentKey = `${location.pathname}${location.hash}`;
  const isMenuOpen = !isDesktop && openKey === currentKey;

  // Close on Escape and outside pointer interaction while open
  useEffect(() => {
    if (!isMenuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenKey(null);
        toggleButtonRef.current?.focus();
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setOpenKey(null);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [isMenuOpen]);

  const handleNavClick = (item: NavItem) => {
    setOpenKey(null);

    if (!item.hash) {
      navigate(item.to);
      return;
    }

    if (item.hash === '#top') {
      if (location.pathname !== '/' || location.hash) {
        navigate('/');
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }

    if (location.pathname !== '/') {
      navigate(`/${item.hash}`);
      return;
    }

    const target = document.querySelector(item.hash);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const isNavItemActive = (item: NavItem) => {
    if (!item.hash) {
      return location.pathname === item.to;
    }
    if (location.pathname !== '/') return false;
    if (!location.hash && item.hash === '#top') return true;
    return location.hash === item.hash;
  };

  return (
    <header
      ref={headerRef}
      className={cn(
        'sticky top-0 z-40 w-full bg-brand-dark text-white transition-shadow duration-200',
        isScrolled
          ? 'border-b border-white/10 shadow-[var(--shadow-header)]'
          : 'border-b border-transparent',
      )}
    >
      <Container>
        <div className="flex h-[var(--header-height)] items-center justify-between gap-2 sm:gap-3">
          {/* Brand Wordmark */}
          <Link
            to="/"
            onClick={() => setOpenKey(null)}
            className="group inline-flex min-w-0 items-center gap-2 rounded-lg py-1 text-white no-underline sm:gap-2.5"
          >
            <span
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-gold text-brand-dark transition-transform duration-200 group-hover:scale-105 sm:size-9"
              aria-hidden="true"
            >
              <UtensilsCrossed className="size-4 sm:size-4.5" />
            </span>
            <span className="truncate font-display text-[1.35rem] leading-none font-bold tracking-wide sm:text-[1.8rem] lg:text-[2rem]">
              {APP_CONFIG.brandName}
            </span>
          </Link>

          {/* Desktop Navigation + Cart + CTA */}
          <nav aria-label="Primary" className="flex items-center gap-2 md:gap-4">
            <ul className="hidden items-center gap-1 md:flex" role="list">
              {PRIMARY_NAV_ITEMS.map((item) => {
                const active = isNavItemActive(item);
                return (
                  <li key={item.label}>
                    <a
                      href={item.to}
                      aria-current={active ? 'page' : undefined}
                      onClick={(event) => {
                        event.preventDefault();
                        handleNavClick(item);
                      }}
                      className={cn(
                        'relative inline-flex min-h-10 items-center rounded-full px-4 py-1.5 text-sm font-semibold whitespace-nowrap transition-colors duration-200',
                        active
                          ? 'text-brand-gold after:absolute after:inset-x-4 after:bottom-1 after:h-0.5 after:rounded-full after:bg-brand-gold'
                          : 'text-white/90 hover:text-brand-gold',
                      )}
                    >
                      {item.label}
                    </a>
                  </li>
                );
              })}
            </ul>

            {/* Cart Button with Live Item Count Badge */}
            <button
              type="button"
              onClick={() => {
                setOpenKey(null);
                openDrawer();
              }}
              aria-label={`Open cart, ${totalItemCount} ${totalItemCount === 1 ? 'item' : 'items'}`}
              className="relative inline-flex size-11 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/5 text-white transition-colors hover:border-brand-gold hover:text-brand-gold"
            >
              <ShoppingBag className="size-5" aria-hidden="true" />
              {totalItemCount > 0 && (
                <span className="absolute -top-1 -right-1 flex min-w-5 items-center justify-center rounded-full bg-brand-orange px-1.5 py-0.5 text-[11px] leading-none font-bold text-white shadow-xs">
                  {totalItemCount}
                </span>
              )}
            </button>

            <Link
              to="/menu"
              onClick={() => setOpenKey(null)}
              className={cn(
                buttonVariants({ variant: 'primary', size: 'sm' }),
                'hidden sm:inline-flex',
              )}
            >
              <span>Order Online</span>
            </Link>

            {/* Mobile Menu Toggle */}
            <button
              ref={toggleButtonRef}
              type="button"
              className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full border border-white/15 text-white transition-colors hover:border-brand-gold hover:text-brand-gold md:hidden"
              aria-expanded={isMenuOpen}
              aria-controls={menuId}
              aria-label={isMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              onClick={() => setOpenKey((prev) => (prev === currentKey ? null : currentKey))}
            >
              {isMenuOpen ? (
                <X className="size-5" aria-hidden="true" />
              ) : (
                <Menu className="size-5" aria-hidden="true" />
              )}
            </button>
          </nav>
        </div>
      </Container>

      {/* Mobile Navigation Drawer */}
      <div
        id={menuId}
        hidden={!isMenuOpen}
        className="border-t border-white/10 bg-brand-dark-deep md:hidden"
      >
        <Container className="py-4">
          <ul className="flex flex-col gap-1" role="list">
            {PRIMARY_NAV_ITEMS.map((item) => {
              const active = isNavItemActive(item);
              return (
                <li key={item.label}>
                  <a
                    href={item.to}
                    aria-current={active ? 'page' : undefined}
                    onClick={(event) => {
                      event.preventDefault();
                      handleNavClick(item);
                    }}
                    className={cn(
                      'flex min-h-11 items-center justify-between rounded-xl px-4 py-2.5 text-[15px] font-semibold transition-colors duration-150',
                      active
                        ? 'border-s-4 border-brand-gold bg-white/10 text-brand-gold'
                        : 'text-white/90 hover:bg-white/5 hover:text-brand-gold',
                    )}
                  >
                    <span>{item.label}</span>
                  </a>
                </li>
              );
            })}
          </ul>

          <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-white/10 pt-4 sm:hidden">
            <Link
              to="/menu"
              onClick={() => setOpenKey(null)}
              className={buttonVariants({ variant: 'primary', size: 'md', fullWidth: true })}
            >
              <span>Order Online</span>
            </Link>
            <Link
              to="/cart"
              onClick={() => setOpenKey(null)}
              className={buttonVariants({ variant: 'outline-light', size: 'md', fullWidth: true })}
            >
              <span>Cart ({totalItemCount})</span>
            </Link>
          </div>
        </Container>
      </div>
    </header>
  );
}
