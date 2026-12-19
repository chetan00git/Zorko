import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  BarChart3,
  CalendarDays,
  ExternalLink,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Menu,
  QrCode,
  ScanLine,
  Settings,
  ShoppingBag,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useAdminAuth } from '@/features/admin/auth/useAdminAuth';
import { APP_CONFIG } from '@/services';
import { cn } from '@/utils';

const ADMIN_NAV_ITEMS = [
  { label: 'Overview', to: '/admin', end: true, icon: LayoutDashboard },
  { label: 'Orders', to: '/admin/orders', end: false, icon: ShoppingBag },
  { label: 'Menu & Addons', to: '/admin/menu', end: false, icon: UtensilsCrossed },
  { label: 'AI Menu Scanner', to: '/admin/menu-scanner', end: false, icon: ScanLine },
  { label: 'Images', to: '/admin/images', end: false, icon: ImageIcon },
  { label: 'Tables & QR', to: '/admin/tables', end: false, icon: QrCode },
  { label: 'Reservations', to: '/admin/reservations', end: false, icon: CalendarDays },
  { label: 'Reports', to: '/admin/reports', end: false, icon: BarChart3 },
  { label: 'Settings', to: '/admin/settings', end: false, icon: Settings },
] as const;

/**
 * Responsive Admin Portal layout with collapsible sidebar, role badge, and logout.
 */
export function AdminLayout() {
  const { userEmail, profile, signOut } = useAdminAuth();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const renderNavLinks = (onNavigate?: () => void) => (
    <ul className="space-y-1" role="list">
      {ADMIN_NAV_ITEMS.map(({ label, to, end, icon: Icon }) => (
        <li key={to}>
          <NavLink
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors',
                isActive
                  ? 'bg-brand-gold text-brand-dark shadow-xs'
                  : 'text-white/80 hover:bg-white/10 hover:text-white',
              )
            }
          >
            <Icon className="size-4.5 shrink-0" aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="flex min-h-dvh bg-surface-light text-brand-dark">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col bg-brand-dark text-white lg:flex">
        <div className="flex items-center gap-2.5 border-b border-white/10 px-5 py-5">
          <span
            className="flex size-9 items-center justify-center rounded-full bg-brand-gold text-brand-dark"
            aria-hidden="true"
          >
            <UtensilsCrossed className="size-4.5" />
          </span>
          <div className="min-w-0">
            <p className="truncate font-display text-2xl leading-none font-bold text-white">
              {APP_CONFIG.brandName}
            </p>
            <p className="mt-1 text-[11px] font-semibold tracking-wider text-brand-gold uppercase">
              Admin Portal
            </p>
          </div>
        </div>

        <nav aria-label="Admin navigation" className="flex-1 overflow-y-auto px-3 py-4">
          {renderNavLinks()}
        </nav>

        <div className="space-y-3 border-t border-white/10 p-4">
          <div className="rounded-xl bg-white/5 px-3 py-2.5">
            <p className="truncate text-xs font-semibold text-white">
              {profile?.fullName || userEmail}
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-brand-gold capitalize">
              Role: {profile?.role}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-white/15 px-3 py-2 text-xs font-semibold text-white/90 transition-colors hover:border-brand-gold hover:text-brand-gold"
            >
              <ExternalLink className="size-3.5" aria-hidden="true" />
              <span>Storefront</span>
            </Link>

            <button
              type="button"
              onClick={() => {
                void signOut();
              }}
              className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-white/10 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-600"
            >
              <LogOut className="size-3.5" aria-hidden="true" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar (Mobile/Tablet navigation toggle + Desktop context strip) */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[var(--color-border-subtle)] bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label={mobileNavOpen ? 'Close admin menu' : 'Open admin menu'}
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen((prev) => !prev)}
              className="inline-flex size-10 cursor-pointer items-center justify-center rounded-xl border border-[var(--color-border-strong)] text-brand-dark hover:bg-surface-light lg:hidden"
            >
              {mobileNavOpen ? (
                <X className="size-5" aria-hidden="true" />
              ) : (
                <Menu className="size-5" aria-hidden="true" />
              )}
            </button>

            <div className="lg:hidden">
              <span className="font-display text-2xl font-bold text-brand-dark">
                {APP_CONFIG.brandName}
              </span>
            </div>
            <span className="hidden text-xs font-semibold tracking-wider text-ink-muted uppercase lg:inline">
              Restaurant Management Console
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden rounded-full bg-surface-light px-3 py-1 text-xs font-semibold text-brand-dark sm:inline-block">
              {userEmail}
            </span>
            <button
              type="button"
              onClick={() => {
                void signOut();
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--color-border-strong)] px-3 py-1.5 text-xs font-semibold text-brand-dark transition-colors hover:border-red-500 hover:text-red-600 lg:hidden"
            >
              <LogOut className="size-3.5" aria-hidden="true" />
              <span>Logout</span>
            </button>
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="border-b border-white/10 bg-brand-dark p-4 text-white lg:hidden">
            <nav aria-label="Mobile admin navigation">{renderNavLinks(() => setMobileNavOpen(false))}</nav>
            <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-xs text-white/80">
              <span>Role: {profile?.role}</span>
              <Link
                to="/"
                onClick={() => setMobileNavOpen(false)}
                className="font-semibold text-brand-gold"
              >
                View Storefront
              </Link>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
