// Copied from fast-serve-app core/transactions/models/transaction-status.enum.ts (decision 9 of plans/completar-web.md). Keep in step.
export enum TransactionStatus {
  PENDING_PROOF = "PENDING_PROOF",
  PENDING_APPROVAL = "PENDING_APPROVAL",
  COMPLETED = "COMPLETED",
  REJECTED = "REJECTED",
  CANCELLED = "CANCELLED",
}
