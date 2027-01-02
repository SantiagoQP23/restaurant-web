// Copied from fast-serve-app core/orders/dto/pay-bill-transaction.dto.ts (decision 9 of plans/completar-web.md). Keep in step.
export interface PayBillTransactionDto {
  idempotencyKey: string;
  name: string;
  description?: string;
  amount: number;
  paymentMethodId: number;
  accountId: number;
  billId?: number;
  /** Transfers only. `false` approves the payment right away (owner/admin). */
  requestApproval?: boolean;
}
