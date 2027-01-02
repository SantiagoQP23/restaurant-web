import { useTranslation } from "react-i18next";
import { Badge } from "@/shared/components/ui/badge";
import type { InventoryStockStatus } from "../models/inventory-item.model";

const VARIANT = {
  critical: "error",
  low: "warning",
  optimal: "success",
  noMinimum: "neutral",
  unlimited: "info",
  inactive: "neutral",
} as const;

export const StockStatusBadge = ({
  status,
}: {
  status: InventoryStockStatus;
}) => {
  const { t } = useTranslation();
  return (
    <Badge variant={VARIANT[status]}>{t(`inventory.status.${status}`)}</Badge>
  );
};
