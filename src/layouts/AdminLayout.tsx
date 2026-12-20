import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  BellOff,
  BellRing,
  CalendarDays,
  ExternalLink,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Menu,
  QrCode,
  Settings,
  ShoppingBag,
  UtensilsCrossed,
  Volume2,
  X,
} from 'lucide-react';
import { useAdminAuth } from '@/features/admin/auth/useAdminAuth';
import { useAdminOrderBell } from '@/features/admin/hooks/useAdminOrderBell';
import { APP_CONFIG } from '@/services';
import type { AdminOrder } from '@/types/admin';
import { cn, formatCurrency } from '@/utils';

const ORDER_TYPE_LABELS: Record<AdminOrder['orderType'], string> = {
  dine_in: 'Dine-In',
  takeaway: 'Takeaway',
  home_delivery: 'Home Delivery',
};

const ADMIN_NAV_ITEMS = [
  { label: 'Overview', to: '/admin', end: true, icon: LayoutDashboard },
  { label: 'Orders', to: '/admin/orders', end: false, icon: ShoppingBag },
  { label: 'Menu & Addons', to: '/admin/menu', end: false, icon: UtensilsCrossed },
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
  const {
    bellEnabled,
    audioBlocked,
    realtimeStatus,
    latestAlert,
    unreadCount,
    toggleBellEnabled,
    testBell,
    dismissAlert,
  } = useAdminOrderBell(Boolean(profile));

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

          <div className="flex items-center gap-2 sm:gap-2.5">
            {audioBlocked && bellEnabled ? (
              <button
                type="button"
                onClick={() => {
                  void testBell();
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-brand-gold px-3 py-1.5 text-xs font-bold text-brand-dark shadow-sm transition-colors hover:bg-brand-gold/90"
                title="Browser paused autoplay. Tap once to enable order bell sound."
              >
                <BellRing className="size-3.5 animate-pulse" aria-hidden="true" />
                <span>Enable Bell Sound</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleBellEnabled}
                  aria-pressed={bellEnabled}
                  title={
                    bellEnabled
                      ? 'Order arrival bell is active (tap to mute)'
                      : 'Order arrival bell is muted (tap to enable)'
                  }
                  className={cn(
                    'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-semibold transition-colors',
                    bellEnabled
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                      : 'border-[var(--color-border-strong)] bg-surface-light text-ink-muted hover:text-brand-dark'
                  )}
                >
                  {bellEnabled ? (
                    <Bell className="size-3.5" aria-hidden="true" />
                  ) : (
                    <BellOff className="size-3.5" aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">
                    {bellEnabled ? 'Bell ON' : 'Bell OFF'}
                  </span>
                  {bellEnabled && realtimeStatus === 'connected' && (
                    <span
                      className="size-2 rounded-full bg-emerald-500"
                      aria-label="Live order alerts connected"
                    />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void testBell();
                  }}
                  title="Test order bell sound"
                  aria-label="Test order bell sound"
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--color-border-strong)] bg-white px-2.5 py-1.5 text-xs font-semibold text-brand-dark transition-colors hover:border-brand-gold hover:bg-brand-gold/10"
                >
                  <Volume2 className="size-3.5" aria-hidden="true" />
                  <span className="hidden md:inline">Test Bell</span>
                </button>
              </div>
            )}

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
          <div className="mx-auto max-w-7xl space-y-5">
            {latestAlert && (
              <div
                role="alert"
                className="flex flex-col gap-3 rounded-2xl border border-brand-gold/60 bg-brand-dark px-4 py-3.5 text-white shadow-lg sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-gold text-brand-dark">
                    <BellRing className="size-5 animate-bounce" aria-hidden="true" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-brand-gold sm:text-base">
                        New {ORDER_TYPE_LABELS[latestAlert.orderType]} Order! (
                        {latestAlert.orderNumber})
                      </p>
                      {unreadCount > 1 && (
                        <span className="rounded-full bg-white/15 px-2 py-0.5 text-xs font-semibold text-white">
                          {unreadCount} new
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-white/85 sm:text-sm">
                      {latestAlert.customerName}
                      {latestAlert.customerPhone ? ` • ${latestAlert.customerPhone}` : ' • No mobile'}
                      {' • '}
                      <span className="font-semibold text-white">
                        {formatCurrency(latestAlert.totalAmount)}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 self-end sm:self-center">
                  {audioBlocked && bellEnabled && (
                    <button
                      type="button"
                      onClick={() => {
                        void testBell();
                      }}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-brand-gold/60 bg-white/10 px-3 py-1.5 text-xs font-semibold text-brand-gold transition-colors hover:bg-white/20"
                    >
                      <Volume2 className="size-3.5" aria-hidden="true" />
                      <span>Ring &amp; Enable Sound</span>
                    </button>
                  )}
                  <Link
                    to="/admin/orders"
                    onClick={dismissAlert}
                    className="inline-flex items-center rounded-full bg-brand-gold px-4 py-1.5 text-xs font-bold text-brand-dark transition-colors hover:bg-brand-gold/90"
                  >
                    View Orders
                  </Link>
                  <button
                    type="button"
                    onClick={dismissAlert}
                    aria-label="Dismiss new order alert"
                    className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full border border-white/20 text-white/80 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
