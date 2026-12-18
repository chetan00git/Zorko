import { cn } from '@/utils';

type BadgeTone = 'neutral' | 'gold' | 'orange' | 'success' | 'danger' | 'info';

const TONE_MAP: Record<string, BadgeTone> = {
  pending: 'gold',
  confirmed: 'info',
  preparing: 'orange',
  ready: 'success',
  out_for_delivery: 'info',
  completed: 'success',
  seated: 'info',
  paid: 'success',
  unpaid: 'gold',
  refunded: 'neutral',
  failed: 'danger',
  cancelled: 'danger',
  active: 'success',
  available: 'success',
  inactive: 'neutral',
  unavailable: 'danger',
};

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  gold: 'bg-amber-50 text-amber-800 border-amber-200',
  orange: 'bg-orange-50 text-orange-800 border-orange-200',
  success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  danger: 'bg-red-50 text-red-700 border-red-200',
  info: 'bg-sky-50 text-sky-700 border-sky-200',
};

export interface AdminStatusBadgeProps {
  value: string;
  label?: string;
  className?: string;
}

export function AdminStatusBadge({ value, label, className }: AdminStatusBadgeProps) {
  const tone = TONE_MAP[value.toLowerCase()] ?? 'neutral';
  const display = label ?? value.replace(/_/g, ' ');

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize',
        TONE_CLASSES[tone],
        className,
      )}
    >
      {display}
    </span>
  );
}
