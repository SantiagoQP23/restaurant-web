import { useTranslation } from "react-i18next";
import { Badge } from "@/shared/components/ui/badge";
import { TransactionStatus } from "../models/transaction.model";

const VARIANT = {
  [TransactionStatus.PENDING_PROOF]: "warning",
  [TransactionStatus.PENDING_APPROVAL]: "warning",
  [TransactionStatus.COMPLETED]: "success",
  [TransactionStatus.REJECTED]: "error",
  [TransactionStatus.CANCELLED]: "neutral",
} as const;

export const TransactionStatusBadge = ({
  status,
}: {
  status: TransactionStatus;
}) => {
  const { t } = useTranslation();
  return (
    <Badge variant={VARIANT[status] ?? "neutral"}>
      {t(`incomes.status.${status}`)}
    </Badge>
  );
};
