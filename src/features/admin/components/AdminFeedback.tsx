import type { ReactNode } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';

export function AdminLoadingState({ label = 'Loading data...' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-white px-6 py-14 text-sm font-medium text-ink-muted">
      <Loader2 className="size-5 animate-spin text-brand-orange" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function AdminErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
    >
      <div className="flex items-center gap-2.5">
        <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="cursor-pointer rounded-full bg-red-600 px-3 py-1 text-xs font-semibold text-white hover:bg-red-700"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function AdminEmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[var(--radius-card)] border border-dashed border-[var(--color-border-strong)] bg-white px-6 py-12 text-center">
      <span
        className="flex size-12 items-center justify-center rounded-full bg-brand-gold/20 text-brand-orange"
        aria-hidden="true"
      >
        {icon}
      </span>
      <h3 className="mt-3 text-base font-bold text-brand-dark">{title}</h3>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-ink-muted sm:text-sm">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
