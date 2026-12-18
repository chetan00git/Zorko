import { useState, type FormEvent } from 'react';
import { Navigate, Link, useLocation } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Lock, Mail, UtensilsCrossed } from 'lucide-react';
import { Button } from '@/components/ui';
import { useAdminAuth } from '@/features/admin/auth/useAdminAuth';
import { useDocumentTitle } from '@/hooks';
import { APP_CONFIG } from '@/services';

/**
 * Email + Password authentication screen exclusively for pre-provisioned admin/manager accounts.
 * Contains no public signup and no hardcoded credentials.
 */
export function AdminLoginPage() {
  useDocumentTitle('Admin Sign In');
  const { status, authError, signIn } = useAdminAuth();
  const location = useLocation();
  const redirectTarget =
    (location.state as { from?: string } | null)?.from || '/admin';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (status === 'authenticated') {
    return <Navigate to={redirectTarget} replace />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setFormError('Please enter both your admin email and password.');
      return;
    }

    setFormError(null);
    setIsSubmitting(true);
    const { error } = await signIn(trimmedEmail, password);
    if (error) {
      setFormError(error);
    }
    setIsSubmitting(false);
  };

  const displayError = formError ?? authError;

  return (
    <div className="flex min-h-dvh flex-col justify-center bg-brand-dark px-4 py-12">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 text-center">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-semibold text-white/75 transition-colors hover:text-brand-gold"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span>Back to {APP_CONFIG.brandName} Storefront</span>
          </Link>

          <div className="mt-5 flex items-center justify-center gap-2.5">
            <span
              className="flex size-10 items-center justify-center rounded-full bg-brand-gold text-brand-dark"
              aria-hidden="true"
            >
              <UtensilsCrossed className="size-5" />
            </span>
            <h1 className="font-display text-4xl font-bold text-white">{APP_CONFIG.brandName}</h1>
          </div>
          <p className="mt-1.5 text-sm text-[var(--color-text-on-dark-muted)]">
            Management Portal &middot; Authorized Staff Only
          </p>
        </div>

        <form
          noValidate
          onSubmit={handleSubmit}
          className="space-y-5 rounded-[var(--radius-card)] bg-white p-6 shadow-2xl sm:p-8"
        >
          <div>
            <h2 className="text-xl font-bold text-brand-dark">Admin Sign In</h2>
            <p className="mt-1 text-xs text-ink-muted">
              Sign in with your provisioned Email &amp; Password credentials.
            </p>
          </div>

          {displayError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs font-medium text-red-700 sm:text-sm"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{displayError}</span>
            </div>
          )}

          <div>
            <label htmlFor="admin-email" className="block text-sm font-semibold text-brand-dark">
              Admin Email
            </label>
            <div className="relative mt-1.5">
              <Mail
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                id="admin-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@houseofflavours.co"
                className="min-h-12 w-full rounded-xl border border-[var(--color-border-strong)] bg-surface-light/40 py-2.5 pr-3.5 pl-10 text-base text-brand-dark focus:border-brand-gold focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="admin-password" className="block text-sm font-semibold text-brand-dark">
              Password
            </label>
            <div className="relative mt-1.5">
              <Lock
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                id="admin-password"
                name="password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="min-h-12 w-full rounded-xl border border-[var(--color-border-strong)] bg-surface-light/40 py-2.5 pr-3.5 pl-10 text-base text-brand-dark focus:border-brand-gold focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            isLoading={isSubmitting}
          >
            {isSubmitting ? 'Signing In...' : 'Sign In to Dashboard'}
          </Button>

          <p className="border-t border-[var(--color-border-subtle)] pt-4 text-center text-xs text-ink-muted">
            Admin accounts are provisioned directly by the owner via Supabase Auth.
          </p>
        </form>
      </div>
    </div>
  );
}
