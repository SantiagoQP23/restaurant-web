// Copied from fast-serve-app core/restaurant/models/account.model.ts (decision 9 of plans/completar-web.md). Keep in step.
export enum AccountType {
  CASH = "CASH",
  BANK = "BANK",
}

export interface Account {
  id: number;
  name: string;
  description: string;
  num: string;
  type: AccountType;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
