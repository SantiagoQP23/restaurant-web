// Copied from fast-serve-app core/transactions/dto/filter-transactions.dto.ts (decision 9 of plans/completar-web.md). Keep in step.
import { TransactionStatus } from "../models/transaction-status.enum";

export interface FilterTransactionsDto {
  limit?: number;
  offset?: number;
  startDate?: string;
  endDate?: string;
  paymentMethodId?: number;
  accountId?: number;
  createdById?: string;
  status?: TransactionStatus;
  /** Leave register withdrawals and deposits out (the Incomes list). */
  excludeCashMovements?: boolean;
}
