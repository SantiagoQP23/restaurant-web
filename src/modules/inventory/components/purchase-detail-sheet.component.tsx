import { useState } from "react";
import { useTranslation } from "react-i18next";
import dayjs from "dayjs";
import { Check, Pencil, Trash2, X } from "lucide-react";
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
import { Skeleton } from "@/shared/components/ui/skeleton";
import { formatCurrency } from "@/shared/lib/utils";
import { useIsAdmin } from "@/modules/auth/hooks/useIsAdmin";
import {
  getPurchaseCreatorName,
  type InventoryPurchaseItem,
} from "../models/inventory-purchase.model";
import { usePurchase, usePurchaseMutations } from "../hooks/usePurchases";
import { formatAmount, formatQuantity } from "./inventory-format";

/** One line, editable in place: quantity and (owner/admin) what was paid. */
const PurchaseLine = ({
  purchaseId,
  line,
  canRemove,
  onRemove,
}: {
  purchaseId: string;
  line: InventoryPurchaseItem;
  canRemove: boolean;
  onRemove: () => void;
}) => {
  const { t } = useTranslation();
  const isAdmin = useIsAdmin();
  const { updateItem } = usePurchaseMutations();
  const [editing, setEditing] = useState(false);
  const [quantity, setQuantity] = useState("");
  const [total, setTotal] = useState("");
  const item = line.inventoryItem;

  const save = async () => {
    const nextQuantity = Number(quantity);
    if (!Number.isFinite(nextQuantity) || nextQuantity <= 0) return;
    const nextTotal = total.trim() === "" ? null : Number(total);
    const quantityChanged = nextQuantity !== Number(line.quantity);
    const priceChanged =
      isAdmin &&
      nextTotal !== (line.totalCost == null ? null : Number(line.totalCost));
    try {
      if (quantityChanged || priceChanged)
        await updateItem.mutateAsync({
          purchaseId,
          itemId: line.id,
          ...(quantityChanged && { quantity: nextQuantity }),
          ...(priceChanged && { totalCost: nextTotal }),
        });
      setEditing(false);
    } catch {
      // toast already shown
    }
  };

  if (editing)
    return (
      <form
        className="grid gap-2 px-3 py-2"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <div className="text-sm font-medium">{item.name}</div>
        <div className="flex gap-2">
          <Input
            autoFocus
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            value={quantity}
            aria-label={t("inventory.purchases.quantityReceived")}
            onChange={(event) => setQuantity(event.target.value)}
          />
          {isAdmin && (
            <Input
              type="number"
              min="0"
              step="any"
              inputMode="decimal"
              value={total}
              placeholder={t("inventory.purchases.totalPaidPlaceholder")}
              aria-label={t("inventory.purchases.totalPaid")}
              onChange={(event) => setTotal(event.target.value)}
            />
          )}
          <Button
            type="submit"
            size="icon"
            variant="ghost"
            aria-label={t("inventory.save")}
          >
            <Check />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label={t("inventory.cancel")}
            onClick={() => setEditing(false)}
          >
            <X />
          </Button>
        </div>
      </form>
    );

  return (
    <div className="flex items-center gap-2 px-3 py-2 text-sm">
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium">{item.name}</div>
        {isAdmin && line.totalCost != null && (
          <div className="text-xs text-muted-foreground">
            {formatCurrency(line.totalCost)}
          </div>
        )}
      </div>
      <span className="tabular-nums">
        +{formatQuantity(t, line.quantity, item.unit)}
      </span>
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label={t("inventoryWeb.editLine")}
        onClick={() => {
          setQuantity(formatAmount(line.quantity));
          setTotal(
            line.totalCost == null ? "" : String(Number(line.totalCost)),
          );
          setEditing(true);
        }}
      >
        <Pencil />
      </Button>
      <Button
        size="icon-sm"
        variant="ghost"
        disabled={!canRemove}
        title={canRemove ? undefined : t("inventory.purchases.lastItemError")}
        aria-label={t("inventory.purchases.removeItemTitle")}
        onClick={onRemove}
      >
        <Trash2 />
      </Button>
    </div>
  );
};

/** A registered purchase; fixing a line moves the stock by the difference. */
export const PurchaseDetailSheet = ({
  purchaseId,
  onClose,
}: {
  purchaseId: string | null;
  onClose: () => void;
}) => {
  const { t } = useTranslation();
  const isAdmin = useIsAdmin();
  const { data: purchase, isLoading } = usePurchase(purchaseId);
  const { removeItem } = usePurchaseMutations();
  const [toRemove, setToRemove] = useState<InventoryPurchaseItem | null>(null);
  const lines = purchase?.items ?? [];
  const creator = purchase ? getPurchaseCreatorName(purchase) : null;

  return (
    <Sheet
      open={purchaseId !== null}
      onOpenChange={(open) => !open && onClose()}
    >
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{t("inventory.purchases.name")}</SheetTitle>
          <SheetDescription>
            {purchase &&
              [
                dayjs(purchase.createdAt).format("DD/MM/YYYY HH:mm"),
                creator &&
                  t("inventory.purchases.registeredBy", { name: creator }),
              ]
                .filter(Boolean)
                .join(" · ")}
          </SheetDescription>
        </SheetHeader>
        {isLoading || !purchase ? (
          <div className="grid gap-3 px-4">
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-6 w-full" />
          </div>
        ) : (
          <div className="grid gap-4 px-4 pb-6">
            {purchase.note && <p className="text-sm">{purchase.note}</p>}
            <div className="divide-y rounded-md border">
              {lines.map((line) => (
                <PurchaseLine
                  key={line.id}
                  purchaseId={purchase.id}
                  line={line}
                  canRemove={lines.length > 1}
                  onRemove={() => setToRemove(line)}
                />
              ))}
            </div>
            {isAdmin && purchase.totalCost != null && (
              <div className="flex justify-between text-sm font-semibold">
                <span>{t("inventory.purchases.totalPaid")}</span>
                <span className="tabular-nums">
                  {formatCurrency(purchase.totalCost)}
                </span>
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              {t("inventoryWeb.purchaseEditHint")}
            </p>
          </div>
        )}
        <AlertDialog
          open={!!toRemove}
          onOpenChange={(open) => !open && setToRemove(null)}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {t("inventory.purchases.removeItemTitle")}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {toRemove &&
                  t("inventory.purchases.removeItemMessage", {
                    quantity: formatAmount(toRemove.quantity),
                    unit: t(`inventory.units.${toRemove.inventoryItem.unit}`, {
                      count: Number(toRemove.quantity),
                    }),
                    name: toRemove.inventoryItem.name,
                  })}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("inventory.cancel")}</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={() =>
                  purchase &&
                  toRemove &&
                  removeItem.mutate({
                    purchaseId: purchase.id,
                    itemId: toRemove.id,
                  })
                }
              >
                {t("inventory.delete")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </SheetContent>
    </Sheet>
  );
};
