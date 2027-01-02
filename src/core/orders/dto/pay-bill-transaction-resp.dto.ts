// Copied from fast-serve-app core/orders/dto/pay-bill-transaction-resp.dto.ts (decision 9 of plans/completar-web.md). Keep in step.
import { type Transaction } from "@/core/transactions/models/transaction.model";

export interface PayBillTransactionRespDto {
  transaction: Transaction;
  billId?: number;
  orderId?: string;
}
