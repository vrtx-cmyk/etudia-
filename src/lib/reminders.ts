import { addDaysIso } from './dates.ts';

const DEFAULT_TIMEZONE = 'Africa/Casablanca';

function getZonedWallParts(utcMs: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date(utcMs));

  const map: Record<string, number> = {};
  for (const p of parts) {
    if (p.type !== 'literal') {
      map[p.type] = Number(p.value);
    }
  }
  const hour = map.hour === 24 ? 0 : map.hour;
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour,
    minute: map.minute,
  };
}

/**
 * Converts a local calendar date (YYYY-MM-DD) + wall clock time (HH:MM)
 * in the given IANA timezone into an exact UTC ISO-8601 timestamp.
 */
export function zonedDateTimeToUtcIso(
  dateIso: string,
  timeHHMM: string,
  timeZone = DEFAULT_TIMEZONE,
  second = 0,
): string {
  const [year, month, day] = dateIso.split('-').map(Number);
  const [hourStr, minStr] = timeHHMM.split(':');
  const hour = Number(hourStr ?? 18);
  const minute = Number(minStr ?? 0);

  const targetAsUtcMs = Date.UTC(year, month - 1, day, hour, minute, second, 0);
  let candidateUtcMs = targetAsUtcMs;

  // Two iterations converge accurately across DST boundaries.
  for (let i = 0; i < 2; i += 1) {
    let zoned;
    try {
      zoned = getZonedWallParts(candidateUtcMs, timeZone);
    } catch {
      zoned = getZonedWallParts(candidateUtcMs, DEFAULT_TIMEZONE);
    }
    const zonedAsUtcMs = Date.UTC(
      zoned.year,
      zoned.month - 1,
      zoned.day,
      zoned.hour,
      zoned.minute,
      second,
      0,
    );
    const diffMs = targetAsUtcMs - zonedAsUtcMs;
    candidateUtcMs += diffMs;
  }

  return new Date(candidateUtcMs).toISOString();
}

/**
 * Converts a YYYY-MM-DD school year end date into the end of that day (23:59:59) in Africa/Casablanca.
 */
export function getSchoolYearEndUtcIso(
  dateIso: string,
  timeZone = DEFAULT_TIMEZONE,
): string | null {
  const clean = dateIso.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return null;
  return zonedDateTimeToUtcIso(clean, '23:59', timeZone, 59);
}

/**
 * Computes the default reminder timestamp: the evening before `dueDateIso`
 * at `reminderTimeHHMM` in the user's timezone.
 */
export function computeEveningBeforeRemindAt(
  dueDateIso: string,
  reminderTimeHHMM = '18:00',
  timeZone = DEFAULT_TIMEZONE,
): string {
  const eveningBeforeIso = addDaysIso(dueDateIso, -1);
  return zonedDateTimeToUtcIso(eveningBeforeIso, reminderTimeHHMM, timeZone);
}

/**
 * Extracts HH:MM in the user's timezone from an ISO timestamp, falling back to defaultTime.
 */
export function extractLocalTimeFromIso(
  isoTimestamp: string | null,
  timeZone = DEFAULT_TIMEZONE,
  fallbackTime = '18:00',
): string {
  if (!isoTimestamp) return fallbackTime;
  const parsed = Date.parse(isoTimestamp);
  if (Number.isNaN(parsed)) return fallbackTime;
  try {
    const parts = getZonedWallParts(parsed, timeZone);
    return `${String(parts.hour).padStart(2, '0')}:${String(parts.minute).padStart(2, '0')}`;
  } catch {
    return fallbackTime;
  }
}
