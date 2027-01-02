// Copied from fast-serve-app core/orders/dto/dashboard-stats.dto.ts (decision 9 of plans/completar-web.md). Keep in step.
export interface DashboardStatsDto {
  startDate: string;
  endDate: string;
  ordersQuantity: number;
  salesQuantity: number;
  totalSales: number;
  totalAmount: number;
  totalIncome: number;
  // Orders only (no direct sales). Optional until the backend ships it.
  ordersAmount?: number;
  averageOrderAmount?: number;
}
