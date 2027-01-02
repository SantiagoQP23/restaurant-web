import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Info, Minus, Plus } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Chip } from "@/shared/components/ui/chip";
import {
  DECREASE_REASONS,
  InventoryAdjustmentReason,
  InventoryMovementType,
} from "../models/inventory-movement.model";
import {
  getSuggestedPurchaseQuantity,
  InventoryUnit,
  type InventoryItem,
} from "../models/inventory-item.model";
import { useInventoryMutations } from "../hooks/useInventory";
import { formatAmount, formatQuantity } from "./inventory-format";

export type AdjustMode = "restock" | "decrease";

const round = (value: number) => Number(value.toFixed(2));
const RESTOCK_STEPS = [5, 10];

/** Restock opens on what's missing to reach the minimum; decrease on one unit. */
const initialAmount = (item: InventoryItem, mode: AdjustMode) => {
  if (mode === "restock") return getSuggestedPurchaseQuantity(item);
  return item.unit === InventoryUnit.UNIT && Number(item.quantity) >= 1 ? 1 : 0;
};

/**
 * Reabastecer / Disminuir, like the app's sheet: the amount is what goes in
 * or out, never the result; a decrease can carry a reason; the toast offers
 * an undo that writes the opposite movement as a correction.
 */
export const AdjustStockDialog = ({
  item,
  mode: initialMode,
  onClose,
}: {
  item: InventoryItem | null;
  mode: AdjustMode;
  onClose: () => void;
}) => {
  const { t } = useTranslation();
  const { adjust } = useInventoryMutations();
  // Mounted fresh for each item (the caller renders it only while open).
  const [mode, setMode] = useState<AdjustMode>(initialMode);
  const [amount, setAmount] = useState(() =>
    item ? formatAmount(initialAmount(item, initialMode)) : "0",
  );
  const [reason, setReason] = useState<InventoryAdjustmentReason | null>(null);
  const [note, setNote] = useState("");

  if (!item) return null;
  const current = Number(item.quantity);
  const isDecrease = mode === "decrease";
  const value = Math.max(0, Number(amount) || 0);
  const delta = round(isDecrease ? -value : value);
  const newQuantity = round(current + delta);
  const suggested = getSuggestedPurchaseQuantity(item);
  const step = item.unit === InventoryUnit.UNIT ? 1 : 0.1;

  const undo = async (applied: number) => {
    try {
      await adjust.mutateAsync({
        inventoryItemId: item.id,
        delta: -applied,
        type:
          applied > 0
            ? InventoryMovementType.MANUAL_ADJUSTMENT
            : InventoryMovementType.MANUAL_RESTOCK,
        reason: InventoryAdjustmentReason.CORRECTION,
      });
      toast(t("inventoryWeb.undone"));
    } catch {
      // The mutation shows the error.
    }
  };

  const submit = async () => {
    if (value <= 0 || adjust.isPending) return;
    try {
      await adjust.mutateAsync({
        inventoryItemId: item.id,
        delta,
        type: isDecrease
          ? InventoryMovementType.MANUAL_ADJUSTMENT
          : InventoryMovementType.MANUAL_RESTOCK,
        reason: isDecrease ? (reason ?? undefined) : undefined,
        note: note.trim() || undefined,
      });
    } catch {
      return;
    }
    onClose();
    toast(
      t("inventory.adjust.stockChanged", {
        name: item.name,
        before: formatAmount(current),
        after: formatQuantity(t, newQuantity, item.unit),
      }),
      {
        duration: 8000,
        action: { label: t("inventoryWeb.undo"), onClick: () => undo(delta) },
      },
    );
  };

  const nothingToTakeOut = isDecrease && current <= 0;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <DialogHeader>
            <DialogTitle>{t(`inventory.${mode}`)}</DialogTitle>
            <DialogDescription>
              {item.name} · {t("inventory.currentStock")}:{" "}
              {formatQuantity(t, current, item.unit)}
            </DialogDescription>
          </DialogHeader>

          {nothingToTakeOut ? (
            <div className="flex gap-3 rounded-md border p-3 text-sm">
              <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                <p className="font-medium">
                  {t("inventory.adjust.nothingToDecreaseTitle")}
                </p>
                <p className="text-muted-foreground">
                  {current < 0
                    ? t("inventory.adjust.negativeStockReason")
                    : t("inventory.adjust.emptyStockReason")}
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="grid gap-1.5">
                <Label htmlFor="adjust-amount">{t("inventory.amount")}</Label>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label={t("inventory.adjust.remove")}
                    onClick={() =>
                      setAmount(formatAmount(Math.max(0, value - step)))
                    }
                  >
                    <Minus />
                  </Button>
                  <Input
                    id="adjust-amount"
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    className="text-center text-lg tabular-nums"
                    value={amount}
                    autoFocus
                    onChange={(event) => setAmount(event.target.value)}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label={t("inventory.adjust.add")}
                    onClick={() => setAmount(formatAmount(value + step))}
                  >
                    <Plus />
                  </Button>
                </div>
                {!isDecrease && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {RESTOCK_STEPS.map((stepValue) => (
                      <Chip
                        key={stepValue}
                        onClick={() =>
                          setAmount(formatAmount(value + stepValue))
                        }
                      >
                        +{stepValue}
                      </Chip>
                    ))}
                    {suggested > 0 && (
                      <Chip onClick={() => setAmount(formatAmount(suggested))}>
                        {t("inventory.adjust.toMinimum", {
                          amount: formatQuantity(t, suggested, item.unit),
                        })}
                      </Chip>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between rounded-md bg-muted px-3 py-2 text-sm">
                <span className="text-muted-foreground">
                  {t("inventory.newStock")}
                </span>
                <span className="font-semibold tabular-nums">
                  {formatQuantity(t, newQuantity, item.unit)}
                </span>
              </div>

              {isDecrease && (
                <div className="grid gap-1.5">
                  <Label>{t("inventory.adjust.reason")}</Label>
                  <div className="flex flex-wrap gap-2">
                    {DECREASE_REASONS.map((value) => (
                      <Chip
                        key={value}
                        selected={reason === value}
                        onClick={() =>
                          setReason(reason === value ? null : value)
                        }
                      >
                        {t(`inventory.adjust.reasons.${value}`)}
                      </Chip>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid gap-1.5">
                <Label htmlFor="adjust-note">
                  {t("inventory.reasonOptional")}
                </Label>
                <Input
                  id="adjust-note"
                  value={note}
                  placeholder={
                    isDecrease
                      ? t("inventory.adjust.decreaseNotePlaceholder")
                      : t("inventory.reasonPlaceholder")
                  }
                  onChange={(event) => setNote(event.target.value)}
                />
              </div>
            </>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t("inventory.cancel")}
            </Button>
            {nothingToTakeOut ? (
              <Button
                type="button"
                onClick={() => {
                  setMode("restock");
                  setAmount(formatAmount(initialAmount(item, "restock")));
                }}
              >
                <Plus data-icon="inline-start" />
                {t("inventory.restock")}
              </Button>
            ) : (
              <Button type="submit" disabled={value <= 0 || adjust.isPending}>
                {isDecrease
                  ? t("inventory.adjust.removeAmount", {
                      amount: formatQuantity(t, value, item.unit),
                    })
                  : t("inventory.adjust.addAmount", {
                      amount: formatQuantity(t, value, item.unit),
                    })}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
