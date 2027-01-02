// Copied from fast-serve-app core/orders/dto/best-selling-products.dto.ts (decision 9 of plans/completar-web.md). Keep in step.
export interface BestSellingProductDto {
  productId: string;
  productName: string;
  productPrice: number;
  categoryName: string;
  productOptionId: number | null;
  productOptionName: string | null;
  totalSold: number;
}

export interface BestSellingProductsResponseDto {
  products: BestSellingProductDto[];
  count: number;
}

export interface BestSellingProductsFiltersDto {
  startDate?: string;
  endDate?: string;
  limit?: number;
  offset?: number;
  userId?: string;
}
