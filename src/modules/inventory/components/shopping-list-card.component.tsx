import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { ClipboardCopy, ShoppingCart } from "lucide-react";
import { Card } from "@/shared/components/ui/card";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import {
  getSuggestedPurchaseQuantity,
  isInventoryItemBelowMinimum,
  isInventoryItemOutWithoutMinimum,
} from "../models/inventory-item.model";
import { useInventoryItems } from "../hooks/useInventory";
import { usePurchaseDraft } from "../hooks/usePurchases";
import { formatQuantity } from "./inventory-format";

/**
 * Lista de compras: what is below its minimum and how much gets it back,
 * plus what ran out with no minimum set. Starts a purchase with it.
 */
export const ShoppingListCard = ({
  onOpenItem,
}: {
  onOpenItem?: (id: string) => void;
}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { items, isLoading } = useInventoryItems();
  const { fill } = usePurchaseDraft();

  const toBuy = useMemo(
    () =>
      items
        .filter(isInventoryItemBelowMinimum)
        .map((item) => ({
          item,
          suggested: getSuggestedPurchaseQuantity(item),
        }))
        .sort((a, b) => a.item.name.localeCompare(b.item.name)),
    [items],
  );
  const outWithoutMinimum = useMemo(
    () => items.filter(isInventoryItemOutWithoutMinimum),
    [items],
  );

  const startPurchase = () => {
    fill(
      toBuy.map(({ item, suggested }) => ({
        itemId: item.id,
        quantity: suggested,
      })),
    );
    navigate({ to: "/app/inventory/purchases/new" });
  };

  const copy = async () => {
    const text = [
      t("inventory.shoppingList.title"),
      ...toBuy.map(
        ({ item, suggested }) =>
          `- ${item.name}: ${formatQuantity(t, suggested, item.unit)}`,
      ),
    ].join("\n");
    await navigator.clipboard.writeText(text);
    toast.success(t("inventoryWeb.copied"));
  };

  return (
    <Card className="gap-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold">{t("inventory.shoppingList.title")}</h2>
          <p className="text-sm text-muted-foreground">
            {toBuy.length > 0
              ? t("inventory.shoppingList.lowCount", { count: toBuy.length })
              : t("inventory.shoppingList.allGood")}
          </p>
        </div>
        {toBuy.length > 0 && (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={copy}>
              <ClipboardCopy data-icon="inline-start" />
              {t("inventoryWeb.copyList")}
            </Button>
            <Button size="sm" onClick={startPurchase}>
              <ShoppingCart data-icon="inline-start" />
              {t("inventory.shoppingList.startPurchase")}
            </Button>
          </div>
        )}
      </div>
      {isLoading ? (
        <Skeleton className="h-16 w-full" />
      ) : (
        <>
          {toBuy.length > 0 && (
            <div className="divide-y rounded-md border">
              {toBuy.map(({ item, suggested }) => (
                <button
                  key={item.id}
                  type="button"
                  className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-muted/50"
                  onClick={() => onOpenItem?.(item.id)}
                >
                  <span className="min-w-0 truncate font-medium">
                    {item.name}
                  </span>
                  <span className="shrink-0 text-muted-foreground tabular-nums">
                    {formatQuantity(t, item.quantity, item.unit)} →{" "}
                    <span className="font-semibold text-foreground">
                      +{formatQuantity(t, suggested, item.unit)}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}
          {outWithoutMinimum.length > 0 && (
            <div className="grid gap-1">
              <h3 className="text-sm font-semibold">
                {t("inventory.shoppingList.outWithoutMinimum")}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t("inventory.shoppingList.outWithoutMinimumHint")}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {outWithoutMinimum.map((item) => (
                  <Button
                    key={item.id}
                    size="sm"
                    variant="outline"
                    onClick={() => onOpenItem?.(item.id)}
                  >
                    {item.name}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </Card>
  );
};
