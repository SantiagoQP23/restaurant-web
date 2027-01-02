import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pencil, ShoppingBag, Trash2, UtensilsCrossed } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Chip } from "@/shared/components/ui/chip";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { cn, formatCurrency } from "@/shared/lib/utils";
import { formatModifierLines } from "@/core/menu/models/customization.model";
import { OrderType } from "@/core/orders/enums/order-type.enum";
import type { NewOrderDetail } from "@/core/orders/dto/new-order-detail.dto";
import type { Table } from "@/shared/models/table.model";
import type { Table as DraftTable } from "@/core/tables/models/table.model";
import { QuantityStepper } from "./quantity-stepper.component";

/** One cart line: quantity, what was picked, note and price. */
export const CartLine = ({
  line,
  showType,
  onQuantity,
  onEdit,
  onRemove,
}: {
  line: NewOrderDetail;
  showType: boolean;
  onQuantity: (quantity: number) => void;
  onEdit: () => void;
  onRemove: () => void;
}) => {
  const { t } = useTranslation();
  const price = Number(line.price ?? line.productOption.price);
  const variant =
    (line.product.options?.filter((o) => o.isActive).length ?? 0) > 1
      ? line.productOption.name
      : null;
  const labels = { without: t("menu.customization.without") };
  const picks = line.combo?.picks;
  // A combo's rows are built in pick order, so row `order` i is pick i:
  // its own options (Sabor, Sin hielo…) go right after it.
  const rows = picks
    ? [...(line.modifiers ?? [])]
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        .flatMap((row) => {
          const [own] = formatModifierLines([row], labels);
          const pick = picks[row.order ?? -1];
          const extra = pick?.modifiers?.length
            ? formatModifierLines(pick.modifiers, labels).join(" · ")
            : null;
          return extra ? [own, `   ${extra}`] : [own];
        })
    : formatModifierLines(line.modifiers, labels);
  return (
    <div className="grid gap-1 py-2">
      <div className="flex items-start gap-2">
        <button
          type="button"
          className="min-w-0 flex-1 text-left"
          onClick={onEdit}
        >
          <div className="font-medium">
            {line.product.name}
            {variant && (
              <span className="font-normal text-muted-foreground">
                {" "}
                · {variant}
              </span>
            )}
          </div>
          {rows.map((row) => (
            <div
              key={row}
              className="text-xs whitespace-pre text-muted-foreground"
            >
              {row}
            </div>
          ))}
          {line.description && (
            <div className="text-xs italic text-muted-foreground">
              “{line.description}”
            </div>
          )}
          {showType && line.typeOrderDetail === OrderType.TAKE_AWAY && (
            <div className="text-xs font-medium">
              {t("appCommon.orderType.takeAway")}
            </div>
          )}
        </button>
        <span className="tabular-nums">
          {formatCurrency(price * line.quantity)}
        </span>
      </div>
      <div className="flex items-center justify-between">
        <QuantityStepper
          size="xs"
          value={line.quantity}
          max={99}
          onChange={onQuantity}
          label={line.product.name}
        />
        <div className="flex">
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label={`${t("appCommon.actions.edit")} ${line.product.name}`}
            onClick={onEdit}
          >
            <Pencil />
          </Button>
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label={`${t("appCommon.actions.remove")} ${line.product.name}`}
            onClick={onRemove}
          >
            <Trash2 />
          </Button>
        </div>
      </div>
    </div>
  );
};

/** Which cart lines also change type with the order (the app's sheet). */
export const ChangeItemsTypeDialog = ({
  change,
  lines,
  onConfirm,
  onCancel,
}: {
  change: { type: OrderType; table: DraftTable | null } | null;
  lines: NewOrderDetail[];
  onConfirm: (ids: string[]) => void;
  onCancel: () => void;
}) => {
  const { t } = useTranslation();
  const typeLabel = (type: OrderType) =>
    type === OrderType.IN_PLACE
      ? t("appCommon.orderType.inPlace")
      : t("appCommon.orderType.takeAway");
  const [checked, setChecked] = useState<Set<string> | null>(null);
  const ids = checked ?? new Set(lines.map((line) => line.id!));
  return (
    <Dialog
      open={change !== null}
      onOpenChange={(open) => {
        if (!open) {
          setChecked(null);
          onCancel();
        }
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {change &&
              t("orders.changeItemsType.title", {
                type: typeLabel(change.type),
              })}
          </DialogTitle>
          <DialogDescription>
            {t("orders.changeItemsType.subtitle")}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-2">
          {lines.map((line) => (
            <label key={line.id} className="flex items-center gap-3 text-sm">
              <Checkbox
                checked={ids.has(line.id!)}
                onCheckedChange={(on) => {
                  const next = new Set(ids);
                  if (on) next.add(line.id!);
                  else next.delete(line.id!);
                  setChecked(next);
                }}
              />
              <span className="flex-1">
                {line.quantity} × {line.product.name}
              </span>
              <span className="text-muted-foreground">
                {typeLabel(line.typeOrderDetail)}
              </span>
            </label>
          ))}
        </div>
        <DialogFooter>
          <Button
            onClick={() => {
              onConfirm([...ids]);
              setChecked(null);
            }}
          >
            {change &&
              t("orders.options.changeType", { type: typeLabel(change.type) })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

/** Order type, table and people of the new order. */
export const OrderPlaceFields = ({
  orderType,
  tableId,
  people,
  notes,
  tables,
  occupiedIds,
  onType,
  onTable,
  onPeople,
  onNotes,
}: {
  orderType: OrderType;
  tableId: string | null;
  people: number;
  notes: string;
  tables: Table[];
  occupiedIds: Set<string>;
  onType: (type: OrderType) => void;
  onTable: (table: Table | null) => void;
  onPeople: (people: number) => void;
  onNotes: (notes: string) => void;
}) => {
  const { t } = useTranslation();
  return (
    <div className="grid gap-3">
      <div className="flex gap-2">
        <Chip
          selected={orderType === OrderType.IN_PLACE}
          onClick={() => onType(OrderType.IN_PLACE)}
        >
          <UtensilsCrossed className="size-3.5" />
          {t("appCommon.orderType.inPlace")}
        </Chip>
        <Chip
          selected={orderType === OrderType.TAKE_AWAY}
          onClick={() => onType(OrderType.TAKE_AWAY)}
        >
          <ShoppingBag className="size-3.5" />
          {t("appCommon.orderType.takeAway")}
        </Chip>
      </div>
      <div
        className={cn(
          "grid gap-3",
          orderType === OrderType.IN_PLACE && "grid-cols-[1fr_auto]",
        )}
      >
        {orderType === OrderType.IN_PLACE && (
          <div className="grid gap-1.5">
            <Label>{t("menu.cart.table")}</Label>
            <Select
              value={tableId ?? ""}
              onValueChange={(id) =>
                onTable(tables.find((table) => table.id === id) ?? null)
              }
            >
              <SelectTrigger aria-label={t("menu.cart.table")}>
                <SelectValue placeholder={t("orders.newOrder.selectTable")} />
              </SelectTrigger>
              <SelectContent>
                {tables.map((table) => (
                  <SelectItem key={table.id} value={table.id}>
                    {t("tables.card.table", { name: table.name })}
                    {occupiedIds.has(table.id)
                      ? ` · ${t("tables.details.occupied")}`
                      : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        <div className="grid gap-1.5">
          <Label>{t("orders.form.people")}</Label>
          <QuantityStepper
            value={people}
            min={0}
            max={50}
            onChange={onPeople}
            label={t("orders.form.people")}
          />
        </div>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="order-notes">{t("menu.cart.notes")}</Label>
        <Input
          id="order-notes"
          value={notes}
          placeholder={t("orders.newOrder.notesPlaceholder")}
          onChange={(event) => onNotes(event.target.value)}
        />
      </div>
    </div>
  );
};
