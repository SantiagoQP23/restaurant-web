// Copied from fast-serve-app core/orders/dto/best-selling-categories.dto.ts (decision 9 of plans/completar-web.md). Keep in step.
export interface BestSellingCategoryDto {
  categoryId: string;
  categoryName: string;
  totalSold: number;
  totalAmountSold: number;
}

export interface BestSellingCategoriesResponseDto {
  categories: BestSellingCategoryDto[];
  count: number;
}

export interface BestSellingCategoriesFiltersDto {
  startDate?: string;
  endDate?: string;
  limit?: number;
  offset?: number;
  userId?: string;
}
