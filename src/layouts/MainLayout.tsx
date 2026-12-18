import { useEffect, useSyncExternalStore } from 'react';
import { AlertTriangle, QrCode, X } from 'lucide-react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { Footer, Navbar } from '@/components/navigation';
import {
  CartDrawer,
  clearQrError,
  clearQrTableToken,
  loadQrError,
  loadQrTableSession,
  parseQrTableParam,
  saveQrTableToken,
  subscribeQrTableToken,
  verifyAndSyncQrTableToken,
} from '@/features/cart';

/**
 * Primary application shell wrapping all public storefront routes.
 */
export function MainLayout() {
  const { pathname, hash, search } = useLocation();
  const qrSession = useSyncExternalStore(
    subscribeQrTableToken,
    loadQrTableSession,
    () => null,
  );
  const qrError = useSyncExternalStore(subscribeQrTableToken, loadQrError, () => null);

  const activeToken = qrSession?.token ?? null;
  const activeVerified = qrSession?.verified ?? false;

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams(search);
    const hasRawTableParam = params.has('table');
    const scannedToken = parseQrTableParam(search);

    if (hasRawTableParam && !scannedToken) {
      clearQrTableToken(
        'This table QR code is invalid or malformed. Please scan a valid QR code at your table.',
      );
      return () => {
        cancelled = true;
      };
    }

    const tokenToCheck = scannedToken ?? (!activeVerified ? activeToken : null);

    if (scannedToken) {
      saveQrTableToken(scannedToken);
    }

    if (!tokenToCheck) {
      return () => {
        cancelled = true;
      };
    }

    verifyAndSyncQrTableToken(tokenToCheck)
      .then(() => {
        if (cancelled) return;
      })
      .catch(() => {
        // Keep existing state cleanly on transient network errors
      });

    return () => {
      cancelled = true;
    };
  }, [search, activeToken, activeVerified]);

  useEffect(() => {
    if (hash) {
      const target = document.querySelector(hash);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname, hash]);

  return (
    <div id="top" className="flex min-h-dvh flex-col bg-white text-ink">
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>

      <Navbar />

      {qrError && !qrSession && (
        <div
          role="alert"
          className="border-b border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800 sm:text-sm"
        >
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <p className="inline-flex items-center gap-2 font-semibold">
              <AlertTriangle className="size-4 shrink-0 text-red-600" aria-hidden="true" />
              <span>{qrError}</span>
            </p>
            <button
              type="button"
              aria-label="Dismiss invalid QR notice"
              onClick={clearQrError}
              className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-red-700 hover:bg-red-100"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {qrSession && (
        <div
          role="status"
          className="border-b border-brand-gold/30 bg-brand-gold-soft px-4 py-2 text-xs text-brand-dark sm:text-sm"
        >
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
            <p className="inline-flex items-center gap-2 font-semibold">
              <QrCode className="size-4 shrink-0 text-brand-orange" aria-hidden="true" />
              <span>
                {qrSession.verified && qrSession.tableNumber
                  ? `Dine-in Table ${qrSession.tableNumber} verified (${qrSession.tableName ?? `Table ${qrSession.tableNumber}`}).`
                  : 'Verifying scanned table QR code...'}
              </span>
            </p>
            <div className="flex items-center gap-3">
              {pathname !== '/menu' && (
                <Link to="/menu" className="font-bold text-brand-orange hover:underline">
                  Browse Menu
                </Link>
              )}
              <Link to="/checkout" className="font-bold text-brand-dark hover:underline">
                Go to Checkout
              </Link>
              <button
                type="button"
                aria-label="Clear linked QR table"
                onClick={() => clearQrTableToken()}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--color-border-strong)] bg-white px-2.5 py-0.5 text-xs font-semibold text-ink-muted hover:text-brand-dark"
              >
                <X className="size-3.5" aria-hidden="true" />
                <span>Clear</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        <Outlet />
      </main>

      <Footer />

      <CartDrawer />
    </div>
  );
}
