// Copied from fast-serve-app core/orders/dto/payment-method-report-response.dto.ts (decision 9 of plans/completar-web.md). Keep in step.
import { PaymentMethod } from "../enums/payment-method";

export interface PaymentMethodReportSummaryDto {
  startDate: string;
  endDate: string;
  totalIncome: number;
  totalBills: number;
}

export interface PaymentMethodStatsDto {
  paymentMethod: PaymentMethod;
  totalIncome: number;
  billCount: number;
  percentage: number;
  avgBillAmount: number;
}

export interface PaymentMethodReportResponseDto {
  summary: PaymentMethodReportSummaryDto;
  paymentMethods: PaymentMethodStatsDto[];
}
