import dayjs from "dayjs";

/**
 * Copied from the app (core/orders/enums/date-range-filter.enum.ts) so the
 * web and the phone show the same totals for "Hoy", "Esta semana", etc.
 * Weeks start on Monday; ranges end at the end of today.
 */
export enum DateRangeFilter {
  TODAY = "today",
  WEEK_TO_DATE = "week_to_date",
  MONTH_TO_DATE = "month_to_date",
  YEAR_TO_DATE = "year_to_date",
  CUSTOM = "custom",
}

export interface DateRange {
  /** ISO timestamps (start of the first day, end of the last day). */
  startDate: string;
  endDate: string;
}

export interface CustomRange {
  startDate: Date;
  endDate: Date;
}

const endOfDay = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
const startOfDay = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate());

export function getDateRangeFor(
  filter: DateRangeFilter,
  custom?: CustomRange,
): DateRange {
  const now = new Date();
  const end = endOfDay(now).toISOString();

  switch (filter) {
    case DateRangeFilter.TODAY:
      return { startDate: startOfDay(now).toISOString(), endDate: end };
    case DateRangeFilter.WEEK_TO_DATE: {
      const daysSinceMonday = (now.getDay() + 6) % 7;
      const start = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - daysSinceMonday,
      );
      return { startDate: start.toISOString(), endDate: end };
    }
    case DateRangeFilter.MONTH_TO_DATE:
      return {
        startDate: new Date(now.getFullYear(), now.getMonth(), 1).toISOString(),
        endDate: end,
      };
    case DateRangeFilter.YEAR_TO_DATE:
      return {
        startDate: new Date(now.getFullYear(), 0, 1).toISOString(),
        endDate: end,
      };
    case DateRangeFilter.CUSTOM: {
      const range = custom ?? { startDate: now, endDate: now };
      return {
        startDate: startOfDay(range.startDate).toISOString(),
        endDate: endOfDay(range.endDate).toISOString(),
      };
    }
  }
}

/** Day-only strings ("YYYY-MM-DD"), what the report and transaction routes take. */
export const toDayStrings = (range: DateRange) => ({
  startDate: dayjs(range.startDate).format("YYYY-MM-DD"),
  endDate: dayjs(range.endDate).format("YYYY-MM-DD"),
});
