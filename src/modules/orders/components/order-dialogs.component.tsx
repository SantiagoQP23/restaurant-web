import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Search } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { cn, formatCurrency } from "@/shared/lib/utils";
import type { Table } from "@/shared/models/table.model";
import { OrderType } from "@/core/orders/enums/order-type.enum";
import type { Order } from "@/core/orders/models/order.model";
import type { UpdateOrderDto } from "@/core/orders/dto/update-order.dto";
import { OrderPlaceFields } from "@/modules/pos/components/cart-panel.component";
import { orderPlace } from "../models/order-labels";

/** Yes/no before an action, like the app's DialogModal. */
export const ConfirmDialog = ({
  open,
  title,
  message,
  confirmLabel,
  destructive,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) => {
  const { t } = useTranslation();
  return (
    <AlertDialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{message}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("appCommon.actions.cancel")}</AlertDialogCancel>
          <AlertDialogAction
            variant={destructive ? "destructive" : "default"}
            onClick={onConfirm}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

interface EditOrderFormProps {
  order: Order;
  tables: Table[];
  occupiedIds: Set<string>;
  canChangeType: boolean;
  onCancel: () => void;
  onSave: (dto: UpdateOrderDto) => void;
}

const EditOrderForm = ({
  order,
  tables,
  occupiedIds,
  canChangeType,
  onCancel,
  onSave,
}: EditOrderFormProps) => {
  const { t } = useTranslation();
  const [type, setType] = useState(order.type);
  const [tableId, setTableId] = useState<string | null>(
    order.table?.id ?? null,
  );
  const [people, setPeople] = useState(order.people ?? 0);
  const [notes, setNotes] = useState(order.notes ?? "");
  const needsTable = type === OrderType.IN_PLACE && !tableId;
  // Its own table isn't "occupied" for this order.
  const occupied = new Set(occupiedIds);
  if (order.table?.id) occupied.delete(order.table.id);

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t("orders.edit.title")}</DialogTitle>
      </DialogHeader>
      <OrderPlaceFields
        orderType={type}
        tableId={tableId}
        people={people}
        notes={notes}
        tables={tables}
        occupiedIds={occupied}
        onType={(next) => canChangeType && setType(next)}
        onTable={(table) => setTableId(table?.id ?? null)}
        onPeople={setPeople}
        onNotes={setNotes}
      />
      {needsTable && (
        <p className="text-sm text-muted-foreground">
          {t("orders.alerts.selectTable")}
        </p>
      )}
      <DialogFooter>
        <Button variant="outline" onClick={onCancel}>
          {t("appCommon.actions.cancel")}
        </Button>
        <Button
          disabled={needsTable}
          onClick={() =>
            onSave({
              id: order.id,
              notes,
              people,
              typeOrder: type,
              tableId:
                type === OrderType.IN_PLACE
                  ? (tableId ?? undefined)
                  : undefined,
            })
          }
        >
          {t("orders.edit.saveChanges")}
        </Button>
      </DialogFooter>
    </>
  );
};

/** Type, table, people and notes of an order (the app's edit order sheet). */
export const EditOrderDialog = ({
  open,
  ...props
}: EditOrderFormProps & { open: boolean }) => (
  <Dialog open={open} onOpenChange={(o) => !o && props.onCancel()}>
    <DialogContent className="sm:max-w-md">
      {open && <EditOrderForm {...props} />}
    </DialogContent>
  </Dialog>
);

/** Picks the open order that receives this one's items, tickets and payments. */
export const MergeOrderDialog = ({
  order,
  orders,
  open,
  onCancel,
  onPick,
}: {
  order: Order;
  orders: Order[];
  open: boolean;
  onCancel: () => void;
  onPick: (target: Order) => void;
}) => {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const candidates = useMemo(() => {
    const term = search.trim().toLowerCase();
    return orders
      .filter((o) => o.id !== order.id && !o.isClosed)
      .filter(
        (o) =>
          !term ||
          String(o.num).includes(term) ||
          (o.table?.name ?? "").toLowerCase().includes(term),
      );
  }, [orders, order.id, search]);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("orders.merge.title")}</DialogTitle>
        </DialogHeader>
        <div className="relative">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            value={search}
            placeholder={t("orders.merge.search")}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <div className="grid max-h-80 gap-1 overflow-y-auto">
          {candidates.map((candidate) => (
            <button
              key={candidate.id}
              type="button"
              onClick={() => onPick(candidate)}
              className={cn(
                "flex items-center justify-between rounded-md border px-3 py-2 text-left text-sm hover:bg-muted/50",
              )}
            >
              <span>
                <span className="font-medium">#{candidate.num}</span> ·{" "}
                {orderPlace(t, candidate)}
                {candidate.user?.person?.firstName && (
                  <span className="text-muted-foreground">
                    {" "}
                    · {candidate.user.person.firstName}
                  </span>
                )}
              </span>
              <span className="tabular-nums">
                {formatCurrency(candidate.total)}
              </span>
            </button>
          ))}
          {candidates.length === 0 && (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {t("orders.list.noOrders")}
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
