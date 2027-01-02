import { useTranslation } from "react-i18next";
import { Users } from "lucide-react";
import { cn, formatCurrency } from "@/shared/lib/utils";
import { Badge } from "@/shared/components/ui/badge";
import type { Table } from "@/shared/models/table.model";
import { useTableOrders } from "../hooks/useTableOrders";

/** One table in the service grid: status, and its open orders when it has any. */
export const TableCard = ({
  table,
  active,
  onSelect,
}: {
  table: Table;
  active: boolean;
  onSelect: (table: Table) => void;
}) => {
  const { t } = useTranslation();
  const { orders, totalAmount, isOccupied } = useTableOrders(
    table.id,
    table.isAvailable,
  );

  return (
    <button
      type="button"
      onClick={() => onSelect(table)}
      className={cn(
        "grid gap-2 rounded-md border bg-card p-3 text-left transition-colors hover:bg-muted/50",
        active && "ring-2 ring-foreground",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="font-medium whitespace-nowrap">
          {t("tables.card.table", { name: table.name })}
        </span>
        <Badge variant={isOccupied ? "warning" : "success"}>
          {isOccupied
            ? t("tables.details.occupied")
            : t("tables.details.available")}
        </Badge>
      </div>
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span className="flex items-center gap-1">
          <Users className="size-3.5" />
          {table.chairs ?? "—"}
        </span>
        {orders.length > 0 && (
          <span className="tabular-nums">
            {t("tables.activeCount", { count: orders.length })} ·{" "}
            {formatCurrency(totalAmount)}
          </span>
        )}
      </div>
    </button>
  );
};
