export const HOSPITAL_TIMEZONE = process.env.HOSPITAL_TIMEZONE || 'Asia/Karachi';

export interface HospitalNowParts {
  dateStr: string;
  hours: number;
  minutes: number;
  totalMinutes: number;
}

/**
 * Extracts wall-clock date (YYYY-MM-DD) and time in HOSPITAL_TIMEZONE (default Asia/Karachi UTC+5),
 * independent of the host OS or Vercel UTC runtime timezone.
 */
export function getHospitalNowParts(
  now: Date = new Date(),
  timeZone: string = HOSPITAL_TIMEZONE
): HospitalNowParts {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const partMap: Record<string, string> = {};
  for (const part of fmt.formatToParts(now)) {
    partMap[part.type] = part.value;
  }
  const dateStr = `${partMap.year}-${partMap.month}-${partMap.day}`;
  const hours = Number(partMap.hour) % 24;
  const minutes = Number(partMap.minute);
  return {
    dateStr,
    hours,
    minutes,
    totalMinutes: hours * 60 + minutes,
  };
}

/** Returns current YYYY-MM-DD string in HOSPITAL_TIMEZONE. */
export function getHospitalTodayStr(
  now: Date = new Date(),
  timeZone: string = HOSPITAL_TIMEZONE
): string {
  return getHospitalNowParts(now, timeZone).dateStr;
}

/** Returns UTC midnight Date object used by Prisma `@db.Date` columns for a YYYY-MM-DD string. */
export function toDbDate(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00.000Z`);
}

/** Adds calendar days to a YYYY-MM-DD string safely. */
export function addDaysToDateStr(dateStr: string, days: number): string {
  const d = toDbDate(dateStr);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Converts a hospital-local wall clock date (`YYYY-MM-DD`) and time (`HH:mm`)
 * into an exact UTC epoch timestamp in milliseconds.
 */
export function getHospitalWallTimeMs(
  dateStr: string,
  hhmm: string,
  timeZone: string = HOSPITAL_TIMEZONE
): number {
  const [hStr, mStr] = hhmm.split(':');
  const guessUtcMs = Date.UTC(
    Number(dateStr.slice(0, 4)),
    Number(dateStr.slice(5, 7)) - 1,
    Number(dateStr.slice(8, 10)),
    Number(hStr),
    Number(mStr),
    0
  );
  const partsAtGuess = getHospitalNowParts(new Date(guessUtcMs), timeZone);
  const wallAtGuessUtcMs = Date.UTC(
    Number(partsAtGuess.dateStr.slice(0, 4)),
    Number(partsAtGuess.dateStr.slice(5, 7)) - 1,
    Number(partsAtGuess.dateStr.slice(8, 10)),
    partsAtGuess.hours,
    partsAtGuess.minutes,
    0
  );
  const offsetMs = wallAtGuessUtcMs - guessUtcMs;
  return guessUtcMs - offsetMs;
}

/**
 * Returns the UTC `[start, end]` timestamps corresponding to a full hospital calendar day (`YYYY-MM-DD`).
 */
export function getHospitalDayUtcBounds(
  dateStr: string,
  timeZone: string = HOSPITAL_TIMEZONE
): { start: Date; end: Date } {
  const startMs = getHospitalWallTimeMs(dateStr, '00:00', timeZone);
  const nextDateStr = addDaysToDateStr(dateStr, 1);
  const endMs = getHospitalWallTimeMs(nextDateStr, '00:00', timeZone) - 1;
  return { start: new Date(startMs), end: new Date(endMs) };
}
