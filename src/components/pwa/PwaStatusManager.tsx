import { useState } from 'react';
import { RefreshCw, WifiOff, X } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useOnlineStatus } from '@/hooks';

/**
 * Global PWA status controller:
 * - Displays an unobtrusive offline banner when internet connectivity is lost.
 * - Prompts users gently when an updated Service Worker is ready instead of
 *   force-reloading mid-checkout or mid-admin session.
 */
export function PwaStatusManager() {
  const isOnline = useOnlineStatus();
  const [updateDismissed, setUpdateDismissed] = useState(false);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  const showUpdatePrompt = needRefresh && !updateDismissed;

  return (
    <>
      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-x-0 bottom-0 z-50 border-t border-amber-300/40 bg-brand-dark px-4 py-3 text-white shadow-2xl"
        >
          <div className="mx-auto flex max-w-6xl items-center gap-3 text-xs sm:text-sm">
            <span
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-orange/20 text-brand-gold"
              aria-hidden="true"
            >
              <WifiOff className="size-4" />
            </span>
            <p className="leading-snug text-white/95">
              <strong className="text-brand-gold">You are offline.</strong> Previously cached static
              pages remain viewable. Live menu prices, availability, reservations, checkout, and
              order placement require an active internet connection.
            </p>
          </div>
        </div>
      )}

      {showUpdatePrompt && (
        <div
          role="region"
          aria-label="Application update available"
          className="fixed right-4 bottom-4 z-50 max-w-sm rounded-[var(--radius-card)] border border-brand-gold/40 bg-brand-dark p-4 text-white shadow-2xl sm:right-6 sm:bottom-6"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-brand-gold">App Update Available</p>
              <p className="mt-1 text-xs leading-relaxed text-white/80">
                A newer version of House of Flavours is ready. Refresh when convenient.
              </p>
            </div>
            <button
              type="button"
              aria-label="Dismiss update prompt"
              onClick={() => {
                setUpdateDismissed(true);
                setNeedRefresh(false);
              }}
              className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-white/60 hover:bg-white/10 hover:text-white"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => void updateServiceWorker(true)}
              className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full bg-brand-gold px-4 py-1.5 text-xs font-bold text-brand-dark transition-colors hover:bg-brand-orange hover:text-white"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              <span>Refresh Now</span>
            </button>
            <button
              type="button"
              onClick={() => setUpdateDismissed(true)}
              className="inline-flex min-h-9 cursor-pointer items-center rounded-full border border-white/20 px-3 py-1.5 text-xs font-semibold text-white/80 hover:text-white"
            >
              Later
            </button>
          </div>
        </div>
      )}
    </>
  );
}
