// Copied from fast-serve-app core/restaurant/models/payment-method.model.ts (decision 9 of plans/completar-web.md). Keep in step.
import { type Account } from "./account.model";

export enum PaymentMethodCategory {
  CASH = "CASH",
  CARD = "CARD",
  TRANSFER = "TRANSFER",
  DIGITAL_WALLET = "DIGITAL_WALLET",
  OTHER = "OTHER",
}

export interface PaymentMethod {
  id: number;
  name: string;
  commissionPercentage: number;
  /** CARD only: add the commission to what the customer pays (off: the restaurant absorbs it). */
  chargeCommissionToCustomer?: boolean;
  type: PaymentMethodCategory;
  allowedDestinationAccounts: Account[];
  defaultDestinationAccount?: Account;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
