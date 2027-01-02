import type { Account } from "@/shared/models/account.model";
import type { PaymentMethod } from "@/shared/models/payment-method.model";

// Copied from the app (core/transactions/models).

export enum TransactionStatus {
  PENDING_PROOF = "PENDING_PROOF",
  PENDING_APPROVAL = "PENDING_APPROVAL",
  COMPLETED = "COMPLETED",
  REJECTED = "REJECTED",
  CANCELLED = "CANCELLED",
}

export enum TransactionCategoryCode {
  SALES = "SALES",
  CASH_WITHDRAWAL = "CASH_WITHDRAWAL",
  CASH_DEPOSIT = "CASH_DEPOSIT",
}

export enum PaymentProofStatus {
  PENDING = "PENDING",
  APPROVED = "APPROVED",
  REJECTED = "REJECTED",
}

interface PersonRef {
  id: string;
  username?: string;
  person?: { firstName: string; lastName: string };
}

export interface PaymentProof {
  id: number;
  transactionId: number;
  fileUrl: string;
  fileName: string;
  mimeType: string;
  status: PaymentProofStatus;
  rejectionReason?: string;
  notes?: string;
  uploadedBy?: PersonRef;
  reviewedBy?: PersonRef;
  createdAt: string;
}

export interface Transaction {
  id: number;
  num: number;
  amount: number;
  commissionPercentage?: number;
  commissionChargedToCustomer?: boolean;
  grossAmount?: number;
  commissionAmount?: number;
  netAmount?: number;
  description: string;
  name: string;
  paymentMethod?: PaymentMethod;
  account?: Account;
  category?: { id: number; code: string; name: string };
  createdBy?: PersonRef;
  approvedBy?: PersonRef | null;
  createdAt: string;
  status: TransactionStatus;
  bill?: {
    id: number;
    num: number;
    label?: string | null;
    order?: { id: string; num: number } | null;
  } | null;
  metadata:
    | { type: "TRANSFER"; bankReference?: string; senderName?: string }
    | { type: "CASH"; cashReceived?: number; changeGiven?: number }
    | null;
  cashSession?: { id: number; status: "OPEN" | "CLOSED" } | null;
}

export interface TransactionList {
  transactions: Transaction[];
  count: number;
  totalIncome: number;
  totalExpense: number;
  statusCounts?: Partial<Record<TransactionStatus, number>>;
}

export interface TransactionFilters {
  startDate?: string;
  endDate?: string;
  paymentMethodId?: number;
  accountId?: number;
  createdById?: string;
  status?: TransactionStatus;
  excludeCashMovements?: boolean;
  limit?: number;
  offset?: number;
}

export const isCashWithdrawal = (t?: Pick<Transaction, "category">) =>
  t?.category?.code === TransactionCategoryCode.CASH_WITHDRAWAL;

export const isCashDeposit = (t?: Pick<Transaction, "category">) =>
  t?.category?.code === TransactionCategoryCode.CASH_DEPOSIT;

export const personName = (p?: PersonRef | null) =>
  p?.person
    ? `${p.person.firstName} ${p.person.lastName}`.trim()
    : (p?.username ?? "");
