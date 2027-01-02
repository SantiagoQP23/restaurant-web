import type { TFunction } from "i18next";
import type { BadgeVariant } from "@/shared/components/ui/badge";
import {
  BillSource,
  BillStatus,
  type Bill,
} from "@/core/orders/models/bill.model";
import {
  getBillAmountDue,
  getBillCommittedAmount,
} from "@/core/orders/utils/bill-payment.util";

/** "Ana", or "Cuenta #3" / "Venta #3" (the app's getBillTitle). */
export const billTitle = (
  t: TFunction,
  bill: { label?: string | null; num: number; source?: string },
) =>
  bill.label?.trim() ||
  t(
    bill.source === BillSource.DIRECT
      ? "bills.list.direct"
      : "bills.list.order",
    { number: bill.num },
  );

export const billStatus = (t: TFunction, bill: Bill) => {
  if (bill.status === BillStatus.PAID)
    return {
      text: t("bills.details.paid"),
      variant: "success" as BadgeVariant,
    };
  // A transfer waiting for approval covers what's left.
  if (getBillAmountDue(bill) <= 0)
    return {
      text: t("bills.details.awaitingTransfer"),
      variant: "info" as BadgeVariant,
    };
  if (getBillCommittedAmount(bill) > 0)
    return {
      text: t("bills.details.partiallyPaid"),
      variant: "info" as BadgeVariant,
    };
  return {
    text: t("bills.details.unpaid"),
    variant: "warning" as BadgeVariant,
  };
};
