import { useTranslation } from "react-i18next";
import { Plus } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/shared/components/ui/sheet";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import type { Table } from "@/shared/models/table.model";
import { OrderCard } from "@/modules/orders/components/order-card.component";
import { useTableOrders } from "../hooks/useTableOrders";
import { useSetTableAvailability } from "../hooks/useTableAreas";

/**
 * A table's side sheet: its open orders, a new order for it, and the manual
 * Disponible / Ocupada switch (blocked while it has open orders).
 */
export const TableOrdersPanel = ({
  table,
  onClose,
  onNewOrder,
  onOpenOrder,
}: {
  table: Table | null;
  onClose: () => void;
  onNewOrder?: (table: Table) => void;
  onOpenOrder?: (orderId: string) => void;
}) => {
  const { t } = useTranslation();
  const { orders, hasOrders, isOccupied } = useTableOrders(
    table?.id ?? "",
    table?.isAvailable ?? true,
  );
  const setAvailability = useSetTableAvailability();
  const blocked = isOccupied && hasOrders;

  return (
    <Sheet open={table !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        {table && (
          <>
            <SheetHeader>
              <div className="flex items-center gap-3 pr-8">
                <SheetTitle>
                  {t("tables.details.table", { name: table.name })}
                </SheetTitle>
                <Badge variant={isOccupied ? "warning" : "success"}>
                  {isOccupied
                    ? t("tables.details.occupied")
                    : t("tables.details.available")}
                </Badge>
              </div>
              <SheetDescription>
                {table.description ||
                  t("tables.settings.chairsCount", {
                    count: table.chairs ?? 0,
                  })}
              </SheetDescription>
            </SheetHeader>
            <div className="grid gap-4 px-4 pb-6">
              <div className="grid gap-2">
                {onNewOrder && (
                  <Button onClick={() => onNewOrder(table)}>
                    <Plus data-icon="inline-start" />
                    {t("orders.actions.createOrder")}
                  </Button>
                )}
                <Button
                  variant="outline"
                  disabled={blocked || setAvailability.isPending}
                  onClick={() =>
                    setAvailability.mutate(
                      { id: table.id, isAvailable: isOccupied },
                      { onSuccess: onClose },
                    )
                  }
                >
                  {isOccupied
                    ? t("tables.details.status.markAvailable")
                    : t("tables.details.status.markOccupied")}
                </Button>
                {blocked && (
                  <p className="text-center text-sm text-muted-foreground">
                    {t("tables.details.status.hasOrders")}
                  </p>
                )}
              </div>
              {orders.length === 0 ? (
                <div className="rounded-md border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
                  <p className="font-medium text-foreground">
                    {t("tables.details.noOrders")}
                  </p>
                  <p>{t("tables.details.noOrdersDescription")}</p>
                </div>
              ) : (
                orders.map((order) => (
                  <OrderCard
                    key={order.id}
                    order={order}
                    onClick={
                      onOpenOrder ? () => onOpenOrder(order.id) : undefined
                    }
                  />
                ))
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
};
