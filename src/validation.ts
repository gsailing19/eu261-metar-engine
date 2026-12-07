const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const FLIGHT_NUMBER_RE = /^[A-Z0-9]{2,3} ?\d{1,4}[A-Z]?$/i;

export const MIN_FLIGHT_YEAR = 2004;

export function getMaxFlightYear(referenceDate = new Date()): number {
  return referenceDate.getUTCFullYear() + 2;
}

/**
 * Validates that `isoDate` is a real YYYY-MM-DD UTC calendar date (rejecting rollovers
 * like 2026-02-31 or 2026-04-31) within [2004, currentUtcYear + 2].
 */
export function isValidIsoCalendarDate(isoDate: string): boolean {
  if (typeof isoDate !== "string" || !ISO_DATE_RE.test(isoDate)) {
    return false;
  }
  const [yearStr, monthStr, dayStr] = isoDate.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    year < MIN_FLIGHT_YEAR ||
    year > getMaxFlightYear() ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return false;
  }

  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Asserts `isoDate` is a valid calendar flight date; throws descriptive error otherwise.
 */
export function assertValidFlightDate(isoDate: string, fieldName = "flightDate"): string {
  if (!isValidIsoCalendarDate(isoDate)) {
    throw new Error(
      `Invalid ${fieldName} "${isoDate}". Expected a real calendar date YYYY-MM-DD (${MIN_FLIGHT_YEAR}–${getMaxFlightYear()}).`
    );
  }
  return isoDate;
}

/**
 * Strictly sanitizes optional flight numbers (e.g. "FR5992", "LH 400", "BAW123A")
 * to uppercase compact form (max 10 chars). Rejects control chars, backticks, and prose.
 */
export function sanitizeFlightNumber(raw?: string | null): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 10) return undefined;
  if (!FLIGHT_NUMBER_RE.test(trimmed)) return undefined;
  const normalized = trimmed.replace(/ /g, "").toUpperCase();
  return normalized.length <= 10 ? normalized : undefined;
}
