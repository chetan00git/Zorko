import { Suspense, lazy } from 'react';
import { BrowserRouter, Outlet, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AdminAuthProvider, AdminProtectedRoute } from '@/features/admin';
import { MainLayout } from '@/layouts';
import {
  CartPage,
  CheckoutPage,
  EventsPage,
  HomePage,
  MenuPage,
  NotFoundPage,
  ReservationsPage,
} from '@/pages';

const AdminLayout = lazy(() =>
  import('@/layouts/AdminLayout').then((m) => ({ default: m.AdminLayout })),
);
const AdminLoginPage = lazy(() =>
  import('@/features/admin/pages/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage })),
);
const AdminOverviewPage = lazy(() =>
  import('@/features/admin/pages/AdminOverviewPage').then((m) => ({
    default: m.AdminOverviewPage,
  })),
);
const AdminOrdersPage = lazy(() =>
  import('@/features/admin/pages/AdminOrdersPage').then((m) => ({ default: m.AdminOrdersPage })),
);
const AdminMenuPage = lazy(() =>
  import('@/features/admin/pages/AdminMenuPage').then((m) => ({ default: m.AdminMenuPage })),
);
const AdminMenuScannerPage = lazy(() =>
  import('@/features/admin/pages/AdminMenuScannerPage').then((m) => ({
    default: m.AdminMenuScannerPage,
  })),
);
const AdminImagesPage = lazy(() =>
  import('@/features/admin/pages/AdminImagesPage').then((m) => ({ default: m.AdminImagesPage })),
);
const AdminTablesPage = lazy(() =>
  import('@/features/admin/pages/AdminTablesPage').then((m) => ({ default: m.AdminTablesPage })),
);
const AdminReservationsPage = lazy(() =>
  import('@/features/admin/pages/AdminReservationsPage').then((m) => ({
    default: m.AdminReservationsPage,
  })),
);
const AdminReportsPage = lazy(() =>
  import('@/features/admin/pages/AdminReportsPage').then((m) => ({ default: m.AdminReportsPage })),
);
const AdminSettingsPage = lazy(() =>
  import('@/features/admin/pages/AdminSettingsPage').then((m) => ({
    default: m.AdminSettingsPage,
  })),
);

function AdminRouteFallback() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-surface-light p-6">
      <div className="flex items-center gap-3 rounded-2xl bg-white px-6 py-4 shadow-[var(--shadow-card)]">
        <Loader2 className="size-5 animate-spin text-brand-orange" aria-hidden="true" />
        <span className="text-sm font-semibold text-brand-dark">Loading admin module...</span>
      </div>
    </div>
  );
}

function AdminAuthBoundary() {
  return (
    <AdminAuthProvider>
      <Suspense fallback={<AdminRouteFallback />}>
        <Outlet />
      </Suspense>
    </AdminAuthProvider>
  );
}

/**
 * Central application router separating public customer routes and lazy-loaded Admin routes.
 */
export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public Customer Storefront */}
        <Route element={<MainLayout />}>
          <Route index element={<HomePage />} />
          <Route path="menu" element={<MenuPage />} />
          <Route path="cart" element={<CartPage />} />
          <Route path="checkout" element={<CheckoutPage />} />
          <Route path="reservations" element={<ReservationsPage />} />
          <Route path="events" element={<EventsPage />} />
        </Route>

        {/* Protected Admin Portal */}
        <Route path="admin" element={<AdminAuthBoundary />}>
          <Route path="login" element={<AdminLoginPage />} />
          <Route element={<AdminProtectedRoute />}>
            <Route element={<AdminLayout />}>
              <Route index element={<AdminOverviewPage />} />
              <Route path="orders" element={<AdminOrdersPage />} />
              <Route path="menu" element={<AdminMenuPage />} />
              <Route path="menu-scanner" element={<AdminMenuScannerPage />} />
              <Route path="images" element={<AdminImagesPage />} />
              <Route path="tables" element={<AdminTablesPage />} />
              <Route path="reservations" element={<AdminReservationsPage />} />
              <Route path="reports" element={<AdminReportsPage />} />
              <Route path="settings" element={<AdminSettingsPage />} />
            </Route>
          </Route>
        </Route>

        {/* Fallback 404 */}
        <Route element={<MainLayout />}>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
