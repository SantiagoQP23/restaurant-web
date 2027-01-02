// Copied from fast-serve-app core/orders/dto/daily-report-filters.dto.ts (decision 9 of plans/completar-web.md). Keep in step.
export enum ReportMode {
  SUMMARY = "summary",
  FULL = "full",
}

export interface FilterDailyReportDto {
  startDate?: string;
  endDate?: string;
  userId?: string;
  mode?: ReportMode;
  includeOrderDetails?: boolean;
}
