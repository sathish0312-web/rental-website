const DAY_IN_MILLISECONDS = 86_400_000;

const indiaDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

type RentalDateRangeError =
  | "INVALID_DATE_RANGE"
  | "START_DATE_IN_PAST"
  | "MINIMUM_RENTAL_DAYS";

type ParsedRentalDateRange = {
  startDate: Date;
  endDate: Date;
  rentalDays: number;
};

export function getIndiaToday(now = new Date()) {
  return indiaDateFormatter.format(now);
}

export function rentalDaysBetween(startDate: string, endDate: string) {
  if (!isValidDateString(startDate) || !isValidDateString(endDate)) return null;
  if (endDate < startDate) return null;
  const start = Date.parse(`${startDate}T00:00:00.000Z`);
  const end = Date.parse(`${endDate}T00:00:00.000Z`);
  return Math.floor((end - start) / DAY_IN_MILLISECONDS) + 1;
}

export function parseRentalDateRange(
  startDate: string,
  endDate: string,
  minimumDays: number,
  now = new Date(),
): ParsedRentalDateRange | { error: RentalDateRangeError } {
  const rentalDays = rentalDaysBetween(startDate, endDate);
  if (rentalDays === null) return { error: "INVALID_DATE_RANGE" as const };
  if (startDate < getIndiaToday(now)) {
    return { error: "START_DATE_IN_PAST" as const };
  }
  if (rentalDays < minimumDays) {
    return { error: "MINIMUM_RENTAL_DAYS" as const };
  }

  return {
    startDate: new Date(`${startDate}T00:00:00.000Z`),
    endDate: new Date(`${endDate}T00:00:00.000Z`),
    rentalDays,
  };
}

function isValidDateString(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
