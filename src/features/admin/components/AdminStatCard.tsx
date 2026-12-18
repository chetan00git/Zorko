import type { ReactNode } from 'react';
import { cn } from '@/utils';

export interface AdminStatCardProps {
  label: string;
  value: string;
  helper?: string;
  icon: ReactNode;
  accent?: 'gold' | 'orange' | 'dark' | 'emerald';
}

const ACCENT_STYLES = {
  gold: 'bg-brand-gold/20 text-brand-dark',
  orange: 'bg-brand-orange/15 text-brand-orange',
  dark: 'bg-brand-dark text-brand-gold',
  emerald: 'bg-emerald-100 text-emerald-700',
} as const;

export function AdminStatCard({
  label,
  value,
  helper,
  icon,
  accent = 'gold',
}: AdminStatCardProps) {
  return (
    <div className="rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-white p-5 shadow-2xs">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-wider text-ink-muted uppercase">{label}</p>
          <p className="mt-2 text-2xl font-bold text-brand-dark sm:text-3xl">{value}</p>
          {helper && <p className="mt-1 text-xs text-ink-muted">{helper}</p>}
        </div>
        <span
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-xl',
            ACCENT_STYLES[accent],
          )}
          aria-hidden="true"
        >
          {icon}
        </span>
      </div>
    </div>
  );
}
