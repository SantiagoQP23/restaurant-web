import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Search, Trash2 } from "lucide-react";
import { Card } from "@/shared/components/ui/card";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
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
import { formatCurrency } from "@/shared/lib/utils";
import { useIsAdmin } from "@/modules/auth/hooks/useIsAdmin";
import {
  getInventoryStockStatus,
  getSuggestedPurchaseQuantity,
  InventoryUnit,
} from "../models/inventory-item.model";
import { unitCostOf, formatUnitCost } from "../models/inventory-cost.model";
import { useInventoryItems } from "../hooks/useInventory";
import { usePurchaseDraft, usePurchaseMutations } from "../hooks/usePurchases";
import { StockStatusBadge } from "../components/stock-status-badge.component";
import { formatAmount, formatQuantity } from "../components/inventory-format";

const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/**
 * Registrar compra: pick items on the left, set what came in on the right.
 * Saved as a draft in the browser until it is registered.
 */
export const NewPurchasePage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isAdmin = useIsAdmin();
  const { items } = useInventoryItems();
  const { create } = usePurchaseMutations();
  const { draft, setLine, removeLine, setNote, discard } = usePurchaseDraft();
  const [search, setSearch] = useState("");
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const byId = useMemo(
    () => new Map(items.map((item) => [item.id, item])),
    [items],
  );
  const inDraft = new Set(draft.lines.map((line) => line.itemId));
  const lines = draft.lines.filter((line) => byId.has(line.itemId));

  const candidates = useMemo(() => {
    const query = normalize(search.trim());
    return items
      .filter(
        (item) =>
          item.isActive && (!query || normalize(item.name).includes(query)),
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [items, search]);

  const add = (id: string) => {
    if (inDraft.has(id)) return;
    const item = byId.get(id)!;
    const suggested = getSuggestedPurchaseQuantity(item);
    setLine(id, suggested > 0 ? suggested : 1);
  };

  const total = lines.reduce((sum, line) => sum + (line.totalCost ?? 0), 0);
  const valid = lines.length > 0 && lines.every((line) => line.quantity > 0);

  const submit = async () => {
    if (!valid || create.isPending) return;
    try {
      await create.mutateAsync({
        items: lines.map((line) => ({
          inventoryItemId: line.itemId,
          quantity: line.quantity,
          ...(isAdmin &&
            line.totalCost != null && { totalCost: line.totalCost }),
        })),
        note: draft.note.trim() || undefined,
        idempotencyKey: draft.idempotencyKey,
      });
      discard();
      navigate({ to: "/app/inventory/purchases" });
    } catch {
      // toast already shown; the draft stays
    }
  };

  return (
    <div className="grid gap-4">
      <div className="flex items-center gap-2">
        <Button
          asChild
          variant="ghost"
          size="icon-sm"
          aria-label={t("inventory.purchases.title")}
        >
          <Link to="/app/inventory/purchases">
            <ArrowLeft />
          </Link>
        </Button>
        <h2 className="text-lg font-semibold">
          {t("inventory.purchases.register")}
        </h2>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[1fr_420px]">
        <Card className="gap-3 p-4">
          <div>
            <h3 className="font-semibold">
              {t("inventory.purchases.selectItems")}
            </h3>
            <p className="text-sm text-muted-foreground">
              {t("inventoryWeb.selectItemsHint")}
            </p>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              value={search}
              placeholder={t("inventory.searchPlaceholder")}
              aria-label={t("inventory.searchPlaceholder")}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <div className="max-h-[60vh] divide-y overflow-y-auto rounded-md border">
            {candidates.length === 0 && (
              <p className="p-4 text-sm text-muted-foreground">
                {t("inventory.purchases.noItems")}
              </p>
            )}
            {candidates.map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={inDraft.has(item.id)}
                className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-muted/50 disabled:opacity-50"
                onClick={() => add(item.id)}
              >
                <span className="min-w-0 flex-1 truncate font-medium">
                  {item.name}
                </span>
                <span className="text-muted-foreground tabular-nums">
                  {item.isUnlimited
                    ? "—"
                    : formatQuantity(t, item.quantity, item.unit)}
                </span>
                <StockStatusBadge status={getInventoryStockStatus(item)} />
              </button>
            ))}
          </div>
        </Card>

        <Card className="gap-4 p-4 lg:sticky lg:top-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">
              {t("inventory.purchases.summaryTitle")}
            </h3>
            <span className="text-sm text-muted-foreground">
              {t("inventory.purchases.productsCount", { count: lines.length })}
            </span>
          </div>
          {lines.length === 0 ? (
            <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">
              {t("inventory.purchases.emptyCart")}
            </p>
          ) : (
            <div className="grid gap-3">
              {lines.map((line) => {
                const item = byId.get(line.itemId)!;
                const before = Number(item.quantity);
                const unitCost =
                  line.totalCost != null
                    ? unitCostOf(line.totalCost, line.quantity)
                    : null;
                return (
                  <div
                    key={line.itemId}
                    className="grid gap-2 rounded-md border p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate font-medium">{item.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {item.isUnlimited
                            ? t("inventory.purchases.unlimitedNoStock")
                            : t("inventory.purchases.stockChange", {
                                before: formatAmount(before),
                                after: formatAmount(before + line.quantity),
                                unit: t(`inventory.units.${item.unit}`, {
                                  count: before + line.quantity,
                                }),
                              })}
                        </div>
                      </div>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={t("inventory.purchases.removeItemTitle")}
                        onClick={() => removeLine(line.itemId)}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="grid gap-1">
                        <Label
                          className="text-xs"
                          htmlFor={`qty-${line.itemId}`}
                        >
                          {t("inventory.purchases.quantityReceived")} (
                          {t(`inventory.units.${item.unit}`)})
                        </Label>
                        <Input
                          id={`qty-${line.itemId}`}
                          type="number"
                          min="0"
                          step={item.unit === InventoryUnit.UNIT ? "1" : "any"}
                          inputMode="decimal"
                          value={String(line.quantity)}
                          onChange={(event) =>
                            setLine(
                              line.itemId,
                              Math.max(0, Number(event.target.value) || 0),
                            )
                          }
                        />
                      </div>
                      {isAdmin && (
                        <div className="grid gap-1">
                          <Label
                            className="text-xs"
                            htmlFor={`total-${line.itemId}`}
                          >
                            {t("inventory.purchases.totalPaid")}
                          </Label>
                          <Input
                            id={`total-${line.itemId}`}
                            type="number"
                            min="0"
                            step="any"
                            inputMode="decimal"
                            placeholder={t(
                              "inventory.purchases.totalPaidPlaceholder",
                            )}
                            value={
                              line.totalCost == null
                                ? ""
                                : String(line.totalCost)
                            }
                            onChange={(event) =>
                              setLine(
                                line.itemId,
                                line.quantity,
                                event.target.value === ""
                                  ? null
                                  : Number(event.target.value),
                              )
                            }
                          />
                        </div>
                      )}
                    </div>
                    {isAdmin && unitCost != null && (
                      <div className="text-xs text-muted-foreground">
                        {t("inventory.costs.perUnitValue", {
                          cost: formatUnitCost(unitCost),
                          unit: t(`inventory.units.${item.unit}`, { count: 1 }),
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="grid gap-1.5">
            <Label htmlFor="purchase-note">
              {t("inventory.purchases.noteOptional")}
            </Label>
            <Input
              id="purchase-note"
              value={draft.note}
              placeholder={t("inventory.purchases.notePlaceholder")}
              onChange={(event) => setNote(event.target.value)}
            />
          </div>

          {isAdmin && total > 0 && (
            <div className="flex justify-between text-sm font-semibold">
              <span>{t("inventory.purchases.totalPaid")}</span>
              <span className="tabular-nums">{formatCurrency(total)}</span>
            </div>
          )}

          <div className="flex gap-2">
            {(lines.length > 0 || draft.note) && (
              <Button variant="outline" onClick={() => setConfirmDiscard(true)}>
                {t("inventory.purchases.discardDraft")}
              </Button>
            )}
            <Button
              className="flex-1"
              disabled={!valid || create.isPending}
              onClick={submit}
            >
              {t("inventory.purchases.confirm")}
            </Button>
          </div>
        </Card>
      </div>

      <AlertDialog open={confirmDiscard} onOpenChange={setConfirmDiscard}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("inventory.purchases.discardDraftTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("inventory.purchases.discardDraftMessage")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("inventory.cancel")}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={discard}>
              {t("inventory.purchases.discardDraft")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
