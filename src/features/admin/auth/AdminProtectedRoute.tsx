import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loader2, LogOut, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui';
import { useAdminAuth } from './useAdminAuth';

/**
 * Route guard protecting all `/admin/*` views behind verified admin/manager authentication.
 */
export function AdminProtectedRoute() {
  const { status, userEmail, profile, authError, signOut } = useAdminAuth();
  const location = useLocation();

  if (status === 'loading') {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-surface-light p-6">
        <div className="flex items-center gap-3 rounded-2xl bg-white px-6 py-4 shadow-[var(--shadow-card)]">
          <Loader2 className="size-5 animate-spin text-brand-orange" aria-hidden="true" />
          <span className="text-sm font-semibold text-brand-dark">
            Verifying admin session...
          </span>
        </div>
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  }

  if (status === 'unauthorized') {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-surface-light p-6">
        <div className="w-full max-w-md rounded-[var(--radius-card)] bg-white p-8 text-center shadow-[var(--shadow-card)]">
          <span
            className="mx-auto flex size-14 items-center justify-center rounded-full bg-red-100 text-red-600"
            aria-hidden="true"
          >
            <ShieldAlert className="size-7" />
          </span>
          <h1 className="mt-4 font-display text-3xl font-bold text-brand-dark">
            Access Restricted
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            {authError ?? 'This account does not have permission to access the Admin Dashboard.'}
          </p>
          {userEmail && (
            <p className="mt-3 rounded-lg bg-surface-light px-3 py-2 text-xs text-brand-dark">
              Signed in as <strong>{userEmail}</strong>
              {profile ? ` (role: ${profile.role})` : ''}
            </p>
          )}
          <div className="mt-6 flex justify-center gap-3">
            <Button
              variant="dark"
              size="md"
              leftIcon={<LogOut className="size-4" />}
              onClick={() => {
                void signOut();
              }}
            >
              Sign Out
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return <Outlet />;
}
