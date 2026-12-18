export type IstReportPeriod = 'daily' | 'weekly' | 'monthly';

const IST_TIMEZONE = 'Asia/Kolkata';

const istDatePartsFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: IST_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/**
 * Returns the calendar date (YYYY-MM-DD) in Asia/Kolkata (IST, UTC+05:30).
 */
export function getIstDateKey(date: Date = new Date()): string {
  const parts = istDatePartsFormatter.formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/**
 * Shifts a YYYY-MM-DD calendar date key by `deltaDays` without local timezone drift.
 */
export function shiftIstDateKey(dateKey: string, deltaDays: number): string {
  const [yearStr, monthStr, dayStr] = dateKey.split('-');
  const shifted = new Date(
    Date.UTC(Number(yearStr), Number(monthStr) - 1, Number(dayStr) + deltaDays),
  );
  return shifted.toISOString().slice(0, 10);
}

/**
 * Computes an IST calendar date `months` months prior to `now`, clamping day-of-month
 * safely (e.g. May 31 minus 3 months -> Feb 28/29).
 */
export function getIstMonthsAgoDateKey(months: number, now: Date = new Date()): string {
  const todayKey = getIstDateKey(now);
  const [yearStr, monthStr, dayStr] = todayKey.split('-');
  const year = Number(yearStr);
  const monthIndex = Number(monthStr) - 1 - months;
  const targetMonthFirst = new Date(Date.UTC(year, monthIndex, 1));
  const lastDayOfTargetMonth = new Date(
    Date.UTC(targetMonthFirst.getUTCFullYear(), targetMonthFirst.getUTCMonth() + 1, 0),
  ).getUTCDate();
  const clampedDay = Math.min(Number(dayStr), lastDayOfTargetMonth);
  const result = new Date(
    Date.UTC(targetMonthFirst.getUTCFullYear(), targetMonthFirst.getUTCMonth(), clampedDay),
  );
  return result.toISOString().slice(0, 10);
}

/**
 * Converts an IST YYYY-MM-DD calendar day start or end into a UTC ISO string
 * suitable for PostgreSQL `timestamptz` range filters.
 */
export function istDayBoundaryToUtcIso(dateKey: string, boundary: 'start' | 'end'): string {
  const timePart = boundary === 'start' ? '00:00:00.000' : '23:59:59.999';
  return new Date(`${dateKey}T${timePart}+05:30`).toISOString();
}

/**
 * Resolves a flexible cutoff date (`YYYY-MM-DD`) in IST for archiving/cleaning up orders:
 * - Today (`cutoffDateKey >= todayIstKey`): uses `now - 1s` to capture completed orders up to the current moment.
 * - Any past day: uses `23:59:59.999+05:30` of that calendar day.
 */
export function resolveOldOrdersCutoffIso(
  cutoffDateKey: string,
  todayIstKey: string,
  nowMs: number = Date.now(),
): string {
  if (cutoffDateKey >= todayIstKey) {
    return new Date(nowMs - 1000).toISOString();
  }
  return istDayBoundaryToUtcIso(cutoffDateKey, 'end');
}

export function getIstPeriodRange(
  period: IstReportPeriod,
  now: Date = new Date(),
): { dateKey: string; startIso: string; endIso: string; label: string } {
  const todayKey = getIstDateKey(now);
  const endIso = istDayBoundaryToUtcIso(todayKey, 'end');

  if (period === 'weekly') {
    const startKey = shiftIstDateKey(todayKey, -6);
    return {
      dateKey: todayKey,
      startIso: istDayBoundaryToUtcIso(startKey, 'start'),
      endIso,
      label: 'Last 7 Days (IST)',
    };
  }

  if (period === 'monthly') {
    const startKey = `${todayKey.slice(0, 7)}-01`;
    const monthLabel = new Intl.DateTimeFormat('en-IN', {
      timeZone: IST_TIMEZONE,
      month: 'long',
      year: 'numeric',
    }).format(now);
    return {
      dateKey: todayKey,
      startIso: istDayBoundaryToUtcIso(startKey, 'start'),
      endIso,
      label: `${monthLabel} (IST)`,
    };
  }

  return {
    dateKey: todayKey,
    startIso: istDayBoundaryToUtcIso(todayKey, 'start'),
    endIso,
    label: 'Today (IST)',
  };
}

export function formatIstDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-IN', {
    timeZone: IST_TIMEZONE,
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}
