import type { DayOfWeek, OpeningHoursSchedule } from '@/types';

export const ORDERED_DAYS: readonly DayOfWeek[] = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
];

export const DAY_SHORT_LABELS: Record<DayOfWeek, string> = {
  monday: 'Mon',
  tuesday: 'Tue',
  wednesday: 'Wed',
  thursday: 'Thu',
  friday: 'Fri',
  saturday: 'Sat',
  sunday: 'Sun',
};

export const DEFAULT_OPENING_HOURS: OpeningHoursSchedule = {
  monday: { open: '10:00', close: '22:00', closed: false },
  tuesday: { open: '10:00', close: '22:00', closed: false },
  wednesday: { open: '10:00', close: '22:00', closed: false },
  thursday: { open: '10:00', close: '22:00', closed: false },
  friday: { open: '10:00', close: '22:00', closed: false },
  saturday: { open: '10:00', close: '22:00', closed: false },
  sunday: { open: '10:00', close: '22:00', closed: false },
};

export function normalizeOpeningHours(raw: unknown): OpeningHoursSchedule {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_OPENING_HOURS };
  const record = raw as Record<string, Partial<{ open: string; close: string; closed: boolean }>>;
  const result = { ...DEFAULT_OPENING_HOURS };

  for (const day of ORDERED_DAYS) {
    const entry = record[day];
    if (entry && typeof entry === 'object') {
      result[day] = {
        open: typeof entry.open === 'string' && entry.open ? entry.open : DEFAULT_OPENING_HOURS[day].open,
        close:
          typeof entry.close === 'string' && entry.close
            ? entry.close
            : DEFAULT_OPENING_HOURS[day].close,
        closed: Boolean(entry.closed),
      };
    }
  }
  return result;
}

export function formatOpeningTime12h(hhmm: string): string {
  const [hourStr, minStr] = hhmm.split(':');
  const hour = Number(hourStr);
  const min = Number(minStr);
  if (!Number.isFinite(hour) || !Number.isFinite(min)) return hhmm;
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${String(min).padStart(2, '0')} ${suffix}`;
}

export interface OpeningHoursDisplayRow {
  day: DayOfWeek;
  label: string;
  hoursLabel: string;
  closed: boolean;
}

export function formatOpeningHoursSchedule(schedule: OpeningHoursSchedule): OpeningHoursDisplayRow[] {
  return ORDERED_DAYS.map((day) => {
    const entry = schedule[day];
    return {
      day,
      label: DAY_SHORT_LABELS[day],
      closed: entry.closed,
      hoursLabel: entry.closed
        ? 'Closed'
        : `${formatOpeningTime12h(entry.open)} – ${formatOpeningTime12h(entry.close)}`,
    };
  });
}
