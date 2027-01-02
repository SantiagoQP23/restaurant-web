// Copied from fast-serve-app core/orders/models/bill.model.ts (decision 9 of plans/completar-web.md). Keep in step.
import { type User } from "@/core/auth/models/user.model";
import { PaymentMethod } from "../enums/payment-method";
import { type BillDetail } from "./bill.detail.model";
import { type Transaction } from "@/core/transactions/models/transaction.model";
import { type Order } from "./order.model";

export enum BillStatus {
  OPEN = "open",
  PARTIALLY_PAID = "partially_paid",
  PAID = "paid",
}

export enum BillSource {
  DIRECT = "direct",
  ORDER = "order",
}

export interface Bill {
  id: number;
  num: number;
  /** Who the bill is for ("Ana"); null shows as "Bill #num". */
  label?: string | null;
  comments: string;
  paymentMethod: PaymentMethod;
  receivedAmount: number;
  source: BillSource;

  change: number;
  subtotal: number;

  discount: number;

  total: number;
  status: BillStatus;

  // client: IClient;

  createdBy?: User;

  owner?: User;

  createdAt: Date;
  updatedAt: Date;

  isActive: boolean;

  details: BillDetail[];
  transactions: Transaction[];
  order?: Order;
}
