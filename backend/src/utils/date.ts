export const DEFAULT_TIMEZONE = 'Asia/Kolkata';

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Formats an instant as YYYY-MM-DD in the given IANA timezone.
 * Falls back to DEFAULT_TIMEZONE if none is provided.
 */
export function formatDateInTimeZone(
  instant: Date,
  timeZone: string = DEFAULT_TIMEZONE,
): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  const parts = formatter.formatToParts(instant);
  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;

  if (!year || !month || !day) {
    throw new Error(`Failed to format date in timezone: ${timeZone}`);
  }

  return `${year}-${month}-${day}`;
}

/**
 * Validates that a string is a real YYYY-MM-DD calendar date (rejects e.g. 2026-02-31).
 */
export function isValidDateOnly(value: string): boolean {
  if (!DATE_ONLY_PATTERN.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/**
 * Converts a validated YYYY-MM-DD string into a UTC-midnight Date suitable for Prisma @db.Date.
 */
export function parseDateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

/**
 * Serializes a Prisma @db.Date value back to YYYY-MM-DD.
 */
export function formatDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Rounds floating-point nutrition/currency sums to 2 decimal places.
 */
export function roundTo2(value: number): number {
  return Math.round(value * 100) / 100;
}

function getTimeZoneOffsetMs(instant: Date, timeZone: string): number {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });

  const parts = formatter.formatToParts(instant);
  const year = Number(parts.find((p) => p.type === 'year')?.value);
  const month = Number(parts.find((p) => p.type === 'month')?.value);
  const day = Number(parts.find((p) => p.type === 'day')?.value);
  const hour = Number(parts.find((p) => p.type === 'hour')?.value);
  const minute = Number(parts.find((p) => p.type === 'minute')?.value);
  const second = Number(parts.find((p) => p.type === 'second')?.value);

  const asUtcMs = Date.UTC(year, month - 1, day, hour, minute, second);
  return asUtcMs - Math.floor(instant.getTime() / 1000) * 1000;
}

/**
 * Computes the UTC half-open interval [start, end) covering a YYYY-MM-DD calendar
 * date in the given IANA timezone. Used for querying timestamp columns like Workout.startedAt.
 */
export function getUtcRangeForLocalDate(
  dateStr: string,
  timeZone: string = DEFAULT_TIMEZONE,
): { start: Date; end: Date } {
  const startUtcMidnight = parseDateOnly(dateStr);
  const nextUtcMidnight = new Date(startUtcMidnight.getTime() + 24 * 60 * 60 * 1000);

  const startOffset = getTimeZoneOffsetMs(startUtcMidnight, timeZone);
  const endOffset = getTimeZoneOffsetMs(nextUtcMidnight, timeZone);

  return {
    start: new Date(startUtcMidnight.getTime() - startOffset),
    end: new Date(nextUtcMidnight.getTime() - endOffset),
  };
}
