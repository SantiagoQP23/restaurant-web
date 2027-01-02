// Copied from fast-serve-app core/orders/dto/sales-by-production-area.dto.ts (decision 9 of plans/completar-web.md). Keep in step.
export interface ProductionAreaSalesDto {
  productionAreaId: number | null;
  productionAreaName: string | null;
  totalSold: number;
  totalAmountSold: number;
}

export interface SalesByProductionAreaResponseDto {
  areas: ProductionAreaSalesDto[];
  totalAmountSold: number;
}

export interface SalesByProductionAreaFiltersDto {
  startDate?: string;
  endDate?: string;
  userId?: string;
}
