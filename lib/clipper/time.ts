/**
 * Business-time helpers. Clipper operates in Korea Standard Time
 * (Asia/Seoul, UTC+9, no daylight saving), so a fixed offset is exact.
 * Safe to import from both server and client code.
 */

const KST_TIME_ZONE = "Asia/Seoul";
const MINUTE_MS = 60 * 1000;
const KST_OFFSET_MS = 9 * 60 * MINUTE_MS;
export const DAY_MS = 24 * 60 * MINUTE_MS;

/** Booking start times must fall on this grid (KST and UTC agree on minutes). */
export const SLOT_INTERVAL_MINUTES = 30;
export const SLOT_INTERVAL_MS = SLOT_INTERVAL_MINUTES * MINUTE_MS;
/** Earliest bookable start, measured from now. */
export const BOOKING_LEAD_TIME_MS = 2 * 60 * MINUTE_MS;
/** Customers may cancel online until this long before the visit starts. */
export const CANCELLATION_CUTOFF_MS = 24 * 60 * MINUTE_MS;

type KstParts = {
  /** Calendar date in KST, `YYYY-MM-DD`. */
  dateKey: string;
  /** 0 = Sunday … 6 = Saturday, in KST. */
  weekday: number;
  /** Wall-clock time in KST, `HH:MM`. */
  time: string;
};

const pad = (value: number) => String(value).padStart(2, "0");

export function kstParts(date: Date): KstParts {
  const shifted = new Date(date.getTime() + KST_OFFSET_MS);
  return {
    dateKey: `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}`,
    weekday: shifted.getUTCDay(),
    time: `${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}`,
  };
}

/** Converts a KST wall-clock date and time into the matching instant. */
export function kstDateTime(dateKey: string, time: string): Date {
  const [year, month, day] = dateKey.split("-").map(Number);
  const [hours, minutes] = time.split(":").map(Number);
  return new Date(Date.UTC(year, month - 1, day, hours, minutes) - KST_OFFSET_MS);
}

export function isOnSlotGrid(date: Date): boolean {
  return date.getTime() % SLOT_INTERVAL_MS === 0;
}

/** End of a visit that starts at `startsAt` and lasts `durationMinutes`. */
export function visitEndsAt(startsAt: Date, durationMinutes: number): Date {
  return new Date(startsAt.getTime() + durationMinutes * MINUTE_MS);
}

type DateInput = Date | string | number | null | undefined;

/** Formatters return "" for missing or invalid input, so callers can `|| fallback`. */
function toDate(value: DateInput): Date | null {
  if (value === null || value === undefined || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function kstFormatter(options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-US", { timeZone: KST_TIME_ZONE, ...options });
}

const shortDate = kstFormatter({ weekday: "short", month: "short", day: "numeric" });
const longDate = kstFormatter({ weekday: "long", month: "long", day: "numeric", year: "numeric" });
const longDateNoYear = kstFormatter({ weekday: "long", month: "long", day: "numeric" });
const clockTime = kstFormatter({ hour: "numeric", minute: "2-digit" });

/** e.g. "Fri, Aug 21" */
export function formatKstDate(value: DateInput): string {
  const date = toDate(value);
  return date ? shortDate.format(date) : "";
}

/** e.g. "Friday, August 21, 2026" or, with `withYear: false`, "Friday, August 21" */
export function formatKstLongDate(value: DateInput, { withYear = true } = {}): string {
  const date = toDate(value);
  if (!date) return "";
  return (withYear ? longDate : longDateNoYear).format(date);
}

/** e.g. "10:00 AM" */
export function formatKstTime(value: DateInput): string {
  const date = toDate(value);
  return date ? clockTime.format(date) : "";
}

/** e.g. "Fri, Aug 21 · 10:00 AM" */
export function formatKstDateTime(value: DateInput): string {
  const date = toDate(value);
  return date ? `${shortDate.format(date)} · ${clockTime.format(date)}` : "";
}
