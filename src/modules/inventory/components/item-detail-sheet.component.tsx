import { useState } from "react";
import { useTranslation } from "react-i18next";
import dayjs from "dayjs";
import { Minus, Pencil, Plus, Trash2 } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/shared/components/ui/sheet";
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
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Progress } from "@/shared/components/ui/progress";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { formatCurrency } from "@/shared/lib/utils";
import { useIsAdmin } from "@/modules/auth/hooks/useIsAdmin";
import { formatUnitCost } from "../models/inventory-cost.model";
import {
  getInventoryStockRatio,
  getInventoryStockStatus,
  type InventoryItem,
} from "../models/inventory-item.model";
import { sortRecipeLines } from "../models/inventory-recipe.model";
import {
  useInventoryItem,
  useInventoryMutations,
  useItemCost,
  useItemMovements,
} from "../hooks/useInventory";
import { StockStatusBadge } from "./stock-status-badge.component";
import { MovementList } from "./movement-list.component";
import {
  AdjustStockDialog,
  type AdjustMode,
} from "./adjust-stock-dialog.component";
import { ItemFormDialog } from "./item-form-dialog.component";
import { formatAmount, formatQuantity } from "./inventory-format";

const MOVEMENTS_SHOWN = 10;

/** Costo por unidad: owner/admin set it by hand or it comes from purchases. */
const CostSection = ({ item }: { item: InventoryItem }) => {
  const { t } = useTranslation();
  const cost = useItemCost(item.id);
  const { setCost } = useInventoryMutations();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const unit = t(`inventory.units.${item.unit}`, { count: 1 });
  const unitCost =
    cost.data?.unitCost == null ? null : Number(cost.data.unitCost);
  const last = cost.data?.lastPurchase;

  const save = async (next: number | null) => {
    try {
      await setCost.mutateAsync({ id: item.id, unitCost: next });
      setEditing(false);
    } catch {
      // toast already shown
    }
  };

  return (
    <section className="grid gap-2 rounded-md border p-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">
          {t("inventory.costs.perUnit", { unit })}
        </h3>
        {!editing && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setValue(unitCost === null ? "" : String(unitCost));
              setEditing(true);
            }}
          >
            {unitCost === null
              ? t("inventory.costs.add")
              : t("inventory.costs.change")}
          </Button>
        )}
      </div>
      {cost.isLoading ? (
        <Skeleton className="h-5 w-32" />
      ) : editing ? (
        <form
          className="grid gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const next = Number(value);
            if (value === "" || !Number.isFinite(next) || next < 0) return;
            save(next);
          }}
        >
          <Input
            autoFocus
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            value={value}
            aria-label={t("inventory.costs.perUnit", { unit })}
            onChange={(event) => setValue(event.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            {t("inventory.costs.sheetHint", { unit })}
          </p>
          <div className="flex justify-end gap-2">
            {unitCost !== null && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => save(null)}
              >
                {t("inventory.costs.clear")}
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEditing(false)}
            >
              {t("inventory.cancel")}
            </Button>
            <Button type="submit" size="sm" disabled={setCost.isPending}>
              {t("inventory.save")}
            </Button>
          </div>
        </form>
      ) : (
        <div className="text-sm">
          {unitCost === null ? (
            <span className="text-muted-foreground">
              {t("inventory.costs.none")}
            </span>
          ) : (
            <span className="font-semibold">
              {t("inventory.costs.perUnitValue", {
                cost: formatUnitCost(unitCost),
                unit,
              })}
            </span>
          )}
          {cost.data?.unitCostSource === "MANUAL" && unitCost !== null && (
            <span className="text-muted-foreground">
              {" "}
              · {t("inventory.costs.typedByHand")}
            </span>
          )}
          {last && (
            <p className="text-xs text-muted-foreground">
              {t("inventory.costs.lastPurchase", {
                total: formatCurrency(last.totalCost),
                quantity: formatAmount(last.quantity),
                unit: t(`inventory.units.${item.unit}`, {
                  count: Number(last.quantity),
                }),
                date: dayjs(last.date).format("DD/MM/YYYY"),
              })}
            </p>
          )}
        </div>
      )}
    </section>
  );
};

/** The app's item detail in a side sheet: stock, actions, cost, use, history. */
export const ItemDetailSheet = ({
  itemId,
  onClose,
}: {
  itemId: string | null;
  onClose: () => void;
}) => {
  const { t } = useTranslation();
  const isAdmin = useIsAdmin();
  const { data: item, isLoading } = useInventoryItem(itemId);
  const movements = useItemMovements(itemId);
  const { removeItem } = useInventoryMutations();
  const [adjustMode, setAdjustMode] = useState<AdjustMode | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const status = item ? getInventoryStockStatus(item) : null;
  const quantity = Number(item?.quantity ?? 0);
  const minimum = item?.minimumQuantity ? Number(item.minimumQuantity) : null;
  const lines = sortRecipeLines(item?.productOptions);
  const allMovements = movements.data ?? [];

  const confirmDelete = async () => {
    if (!item) return;
    try {
      await removeItem.mutateAsync(item.id);
      setDeleteOpen(false);
      onClose();
    } catch {
      // toast already shown
    }
  };

  return (
    <Sheet open={itemId !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{item?.name ?? t("inventory.loading")}</SheetTitle>
          <SheetDescription>
            {item?.category?.name ?? t("inventory.categories.uncategorized")}
          </SheetDescription>
        </SheetHeader>

        {isLoading || !item ? (
          <div className="grid gap-3 px-4">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-6 w-full" />
            ))}
          </div>
        ) : (
          <div className="grid gap-6 px-4 pb-6">
            <div className="flex flex-wrap gap-2">
              {!item.isUnlimited && (
                <>
                  <Button size="sm" onClick={() => setAdjustMode("restock")}>
                    <Plus data-icon="inline-start" />
                    {t("inventory.restock")}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setAdjustMode("decrease")}
                  >
                    <Minus data-icon="inline-start" />
                    {t("inventory.decrease")}
                  </Button>
                </>
              )}
              <Button
                size="sm"
                variant="outline"
                onClick={() => setEditOpen(true)}
              >
                <Pencil data-icon="inline-start" />
                {t("inventory.editItem")}
              </Button>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={t("inventory.deleteItem")}
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 />
              </Button>
            </div>

            <section className="grid gap-3 rounded-md border p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm text-muted-foreground">
                  {t("inventory.detail.currentStock")}
                </span>
                {status && <StockStatusBadge status={status} />}
              </div>
              {item.isUnlimited ? (
                <p className="text-sm text-muted-foreground">
                  {t("inventory.unlimited.hint")}
                </p>
              ) : (
                <>
                  <div className="text-3xl font-semibold tabular-nums">
                    {formatQuantity(t, quantity, item.unit)}
                  </div>
                  {minimum !== null && (
                    <Progress value={getInventoryStockRatio(item) * 100} />
                  )}
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">
                      {t("inventory.detail.minimumStock")}
                    </span>
                    <span>
                      {minimum !== null
                        ? formatQuantity(t, minimum, item.unit)
                        : t("inventory.detail.minimumNotSet")}
                    </span>
                  </div>
                  {quantity < 0 && (
                    <p className="text-xs text-red-700">
                      {t("inventory.detail.negativeStockHint")}
                    </p>
                  )}
                </>
              )}
            </section>

            {isAdmin && <CostSection item={item} />}

            <section className="grid gap-2">
              <h3 className="text-sm font-semibold">
                {t("inventory.detail.linkedProducts")}
              </h3>
              {lines.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t("inventory.detail.noLinkedProducts")}
                </p>
              ) : (
                <div className="divide-y rounded-md border">
                  {lines.map((line) => (
                    <div
                      key={line.id}
                      className="flex justify-between gap-3 px-3 py-2 text-sm"
                    >
                      <span className="min-w-0 truncate">
                        {line.productOption?.product?.name ??
                          t("inventory.detail.unknownProduct")}
                        {line.productOption?.name && (
                          <span className="text-muted-foreground">
                            {" "}
                            · {line.productOption.name}
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        {line.quantity === null
                          ? t("inventory.productRecipe.noAmountShort")
                          : formatQuantity(t, line.quantity, item.unit)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="grid gap-2">
              <h3 className="text-sm font-semibold">
                {t("inventory.detail.movementHistory")}
              </h3>
              {movements.isLoading ? (
                <Skeleton className="h-16 w-full" />
              ) : allMovements.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t("inventory.detail.noMovements")}
                </p>
              ) : (
                <>
                  <MovementList
                    movements={allMovements}
                    unit={item.unit}
                    limit={showAll ? undefined : MOVEMENTS_SHOWN}
                  />
                  {allMovements.length > MOVEMENTS_SHOWN && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowAll((value) => !value)}
                    >
                      {showAll
                        ? t("inventory.detail.showLess")
                        : t("inventory.detail.showAll", {
                            count: allMovements.length,
                          })}
                    </Button>
                  )}
                </>
              )}
            </section>
          </div>
        )}

        {item && adjustMode && (
          <AdjustStockDialog
            item={item}
            mode={adjustMode}
            onClose={() => setAdjustMode(null)}
          />
        )}
        <ItemFormDialog
          open={editOpen}
          item={item}
          onOpenChange={setEditOpen}
        />
        <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t("inventory.deleteTitle")}</AlertDialogTitle>
              <AlertDialogDescription>
                {lines.length > 0
                  ? t("inventory.deleteMessageLinked", {
                      name: item?.name,
                      count: lines.length,
                    })
                  : t("inventory.deleteMessage", { name: item?.name })}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("inventory.cancel")}</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={confirmDelete}>
                {t("inventory.delete")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </SheetContent>
    </Sheet>
  );
};
