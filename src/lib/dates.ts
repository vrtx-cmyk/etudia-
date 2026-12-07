const DEFAULT_TIMEZONE = 'Africa/Casablanca';

function formatPartsInTimezone(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      map[part.type] = part.value;
    }
  }
  return `${map.year}-${map.month}-${map.day}`;
}

/**
 * Normalizes a date or timestamp string to YYYY-MM-DD.
 */
export function normalizeDateStr(value: string): string {
  return value.trim().slice(0, 10);
}

/**
 * Pure Gregorian calendar conversion: YYYY-MM-DD -> integer days since 1970-01-01.
 */
function isoToDayNumber(isoDate: string): number {
  const [rawY, m, d] = normalizeDateStr(isoDate).split('-').map(Number);
  const y = rawY - (m <= 2 ? 1 : 0);
  const era = Math.floor((y >= 0 ? y : y - 399) / 400);
  const yoe = y - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

/**
 * Pure Gregorian calendar conversion: integer days since 1970-01-01 -> YYYY-MM-DD.
 */
function dayNumberToIso(dayNum: number): string {
  const z = dayNum + 719468;
  const era = Math.floor((z >= 0 ? z : z - 146096) / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor(
    (doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365,
  );
  const yBase = yoe + era * 400;
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp + (mp < 10 ? 3 : -9);
  const y = yBase + (m <= 2 ? 1 : 0);
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/**
 * Returns today's calendar date (YYYY-MM-DD) in the given IANA timezone.
 */
export function todayStr(timeZone = DEFAULT_TIMEZONE, now = new Date()): string {
  try {
    return formatPartsInTimezone(now, timeZone);
  } catch {
    return formatPartsInTimezone(now, DEFAULT_TIMEZONE);
  }
}

/**
 * Alias kept for backward compatibility; uses `todayStr`.
 */
export function getTodayIsoInTimezone(timeZone = DEFAULT_TIMEZONE, now = new Date()): string {
  return todayStr(timeZone, now);
}

/**
 * Returns tomorrow's calendar date (YYYY-MM-DD) in the given IANA timezone.
 */
export function tomorrowStr(timeZone = DEFAULT_TIMEZONE, now = new Date()): string {
  return addDaysIso(todayStr(timeZone, now), 1);
}

/**
 * Formats today's date in French, e.g. "Dimanche 6 décembre".
 */
export function formatFrenchTodayDate(timeZone = DEFAULT_TIMEZONE): string {
  try {
    const formatted = new Intl.DateTimeFormat('fr-FR', {
      timeZone,
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(new Date());
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  } catch {
    const formatted = new Intl.DateTimeFormat('fr-FR', {
      timeZone: DEFAULT_TIMEZONE,
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(new Date());
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  }
}

/**
 * Adds a signed number of calendar days to a YYYY-MM-DD date string.
 */
export function addDaysIso(isoDate: string, days: number): string {
  return dayNumberToIso(isoToDayNumber(isoDate) + days);
}

/**
 * Computes whole-day difference (targetIso - baseIso) between two YYYY-MM-DD dates.
 */
export function diffDaysIso(targetIso: string, baseIso: string): number {
  return isoToDayNumber(targetIso) - isoToDayNumber(baseIso);
}

/**
 * Returns the upcoming Monday (strictly after todayIso) in YYYY-MM-DD format.
 */
export function getNextMondayIso(todayIso: string): string {
  const dayOfWeek = (((isoToDayNumber(todayIso) + 4) % 7) + 7) % 7; // 0=Sun..6=Sat
  const daysUntilMonday = dayOfWeek === 0 ? 1 : 8 - dayOfWeek;
  return addDaysIso(todayIso, daysUntilMonday);
}

/**
 * Returns a target date within the "Cette semaine" bucket (2..6 days ahead).
 */
export function getThisWeekIso(todayIso: string): string {
  const dayOfWeek = (((isoToDayNumber(todayIso) + 4) % 7) + 7) % 7; // 0=Sun..6=Sat
  const offsetMap: Record<number, number> = {
    0: 5,
    1: 4,
    2: 3,
    3: 2,
    4: 2,
    5: 2,
    6: 4,
  };
  return addDaysIso(todayIso, offsetMap[dayOfWeek] ?? 3);
}

const FRENCH_MONTHS_SHORT = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
];

const FRENCH_WEEKDAYS_LONG = [
  'Dimanche',
  'Lundi',
  'Mardi',
  'Mercredi',
  'Jeudi',
  'Vendredi',
  'Samedi',
];

const FRENCH_WEEKDAYS_SHORT = ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'];

/**
 * Formats a YYYY-MM-DD date in short French form, e.g. "7 déc.".
 */
export function formatShortFrenchDate(isoDate: string): string {
  const [, m, d] = normalizeDateStr(isoDate).split('-').map(Number);
  return `${d} ${FRENCH_MONTHS_SHORT[m - 1] ?? ''}`.trim();
}

/**
 * Formats a YYYY-MM-DD date with weekday + short month, e.g. "Mardi 8 déc.".
 */
export function formatFrenchWeekdayShortDate(isoDate: string): string {
  const clean = normalizeDateStr(isoDate);
  const [, m, d] = clean.split('-').map(Number);
  const dow = (((isoToDayNumber(clean) + 4) % 7) + 7) % 7;
  return `${FRENCH_WEEKDAYS_LONG[dow]} ${d} ${FRENCH_MONTHS_SHORT[m - 1] ?? ''}`.trim();
}

/**
 * Formats a YYYY-MM-DD date for the Examens hero card, e.g. "Ven. 18 déc. 2026".
 */
export function formatExamHeroDate(isoDate: string): string {
  const clean = normalizeDateStr(isoDate);
  const [y, m, d] = clean.split('-').map(Number);
  const dow = (((isoToDayNumber(clean) + 4) % 7) + 7) % 7;
  return `${FRENCH_WEEKDAYS_SHORT[dow]} ${d} ${FRENCH_MONTHS_SHORT[m - 1] ?? ''} ${y}`;
}

export type TaskGroupKey = 'overdue' | 'today' | 'tomorrow' | 'thisWeek' | 'later';

export function classifyTaskDueDate(
  dueDateIso: string,
  todayOrTimezone = DEFAULT_TIMEZONE,
): TaskGroupKey {
  const todayIso = /^\d{4}-\d{2}-\d{2}/.test(todayOrTimezone)
    ? normalizeDateStr(todayOrTimezone)
    : todayStr(todayOrTimezone);
  const diff = diffDaysIso(dueDateIso, todayIso);
  if (diff < 0) return 'overdue';
  if (diff === 0) return 'today';
  if (diff === 1) return 'tomorrow';
  if (diff <= 6) return 'thisWeek';
  return 'later';
}
