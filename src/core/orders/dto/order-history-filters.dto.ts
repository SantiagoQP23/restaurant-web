// Copied from fast-serve-app core/orders/dto/order-history-filters.dto.ts (decision 9 of plans/completar-web.md). Keep in step.
export interface OrderHistoryFiltersDto {
  startDate?: string;
  endDate?: string;
  userId?: string;
  limit?: number;
  offset?: number;
}
