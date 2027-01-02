import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { Chip } from "@/shared/components/ui/chip";
import { Label } from "@/shared/components/ui/label";
import { Skeleton } from "@/shared/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { getOwnStockLine } from "../models/inventory-recipe.model";
import {
  copyRecipeLines,
  defaultVariantMap,
  type RecipeCopyMode,
  type RecipeIngredientDraft,
} from "../models/product-recipe.model";
import { useMenuProducts, useProductRecipe } from "../hooks/useRecipes";

const NONE = "none";

/** Second step: which variant takes which amounts, replace or add. */
const CopyFrom = ({
  sourceId,
  targets,
  current,
  canSetRemovals,
  onCopy,
}: {
  sourceId: string;
  targets: { id: number; name: string }[];
  current: RecipeIngredientDraft[];
  canSetRemovals: boolean;
  onCopy: (lines: RecipeIngredientDraft[], count: number, name: string) => void;
}) => {
  const { t } = useTranslation();
  const { data: source, isLoading } = useProductRecipe(sourceId);
  const [mode, setMode] = useState<RecipeCopyMode>(
    current.length ? "add" : "replace",
  );
  const [map, setMap] = useState<Record<number, number | null> | null>(null);
  const sources = (source?.variants ?? []).filter(
    (variant) => variant.isActive,
  );
  const variantMap = map ?? defaultVariantMap(targets, sources);
  const inCurrent = new Set(current.map((line) => line.inventoryItemId));
  // A paused insumo can't join a recipe that doesn't have it yet.
  const itemIds = new Set(
    (source?.lines ?? [])
      .filter(
        (line) =>
          line.inventoryItem.isActive || inCurrent.has(line.inventoryItemId),
      )
      .map((line) => line.inventoryItemId),
  );
  const result = source
    ? copyRecipeLines({
        source,
        itemIds,
        variantMap,
        mode,
        canSetRemovals,
        current,
      })
    : null;

  if (isLoading || !source) return <Skeleton className="h-24 w-full" />;

  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted-foreground">
        {t("inventory.productRecipe.copy.sheetHint")}
      </p>
      <p className="text-sm">
        {source.lines.map((line) => line.inventoryItem.name).join(", ")}
      </p>
      {targets.length > 0 && sources.length > 1 && (
        <div className="grid gap-2">
          <Label>{t("inventory.productRecipe.copy.variantsTitle")}</Label>
          {targets.map((target) => (
            <div
              key={target.id}
              className="flex items-center justify-between gap-3 text-sm"
            >
              <span>{target.name}</span>
              <Select
                value={
                  variantMap[target.id] == null
                    ? NONE
                    : String(variantMap[target.id])
                }
                onValueChange={(value) =>
                  setMap({
                    ...variantMap,
                    [target.id]: value === NONE ? null : Number(value),
                  })
                }
              >
                <SelectTrigger className="w-44" aria-label={target.name}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>
                    {t("inventory.productRecipe.notUsed")}
                  </SelectItem>
                  {sources.map((variant) => (
                    <SelectItem key={variant.id} value={String(variant.id)}>
                      {variant.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ))}
        </div>
      )}
      {current.length > 0 && (
        <div className="grid gap-1">
          <div className="flex gap-2">
            <Chip selected={mode === "add"} onClick={() => setMode("add")}>
              {t("inventory.productRecipe.copy.add")}
            </Chip>
            <Chip
              selected={mode === "replace"}
              onClick={() => setMode("replace")}
            >
              {t("inventory.productRecipe.copy.replace")}
            </Chip>
          </div>
          <p className="text-xs text-muted-foreground">
            {mode === "add"
              ? t("inventory.productRecipe.copy.addHint")
              : t("inventory.productRecipe.copy.replaceHint")}
          </p>
        </div>
      )}
      {!canSetRemovals && source.lines.some((line) => line.removable) && (
        <p className="text-xs text-muted-foreground">
          {t("inventory.productRecipe.copy.removalsAdminOnly")}
        </p>
      )}
      <DialogFooter>
        <Button
          disabled={!result || result.count === 0}
          onClick={() =>
            result && onCopy(result.lines, result.count, source.productName)
          }
        >
          {result && result.count > 0
            ? t("inventory.productRecipe.copy.submit", { count: result.count })
            : t("inventory.productRecipe.copy.nothing")}
        </Button>
      </DialogFooter>
    </div>
  );
};

/** Copiar de otro producto: pick a dish that has a recipe, then confirm. */
export const RecipeCopyDialog = ({
  open,
  productId,
  targets,
  current,
  canSetRemovals,
  onOpenChange,
  onCopy,
}: {
  open: boolean;
  productId: string;
  targets: { id: number; name: string }[];
  current: RecipeIngredientDraft[];
  canSetRemovals: boolean;
  onOpenChange: (open: boolean) => void;
  onCopy: (lines: RecipeIngredientDraft[], count: number, name: string) => void;
}) => {
  const { t } = useTranslation();
  const products = useMenuProducts();
  const [sourceId, setSourceId] = useState<string | null>(null);

  const withRecipe = useMemo(
    () =>
      (products.data ?? [])
        .filter(
          (product) =>
            product.id !== productId &&
            product.options.some(
              (option) =>
                (option.inventoryItems?.length ?? 0) > 0 &&
                !getOwnStockLine(option.inventoryItems),
            ),
        )
        .sort((a, b) => a.name.localeCompare(b.name)),
    [products.data, productId],
  );
  const source = withRecipe.find((product) => product.id === sourceId);

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!value) setSourceId(null);
        onOpenChange(value);
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {source
              ? t("inventory.productRecipe.copy.sheetTitle", {
                  name: source.name,
                })
              : t("inventory.productRecipe.copy.title")}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {t("inventory.productRecipe.copy.button")}
          </DialogDescription>
        </DialogHeader>
        {sourceId ? (
          <CopyFrom
            key={sourceId}
            sourceId={sourceId}
            targets={targets}
            current={current}
            canSetRemovals={canSetRemovals}
            onCopy={(lines, count, name) => {
              setSourceId(null);
              onCopy(lines, count, name);
            }}
          />
        ) : withRecipe.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("inventory.productRecipe.copy.none")}
          </p>
        ) : (
          <div className="max-h-80 divide-y overflow-y-auto rounded-md border">
            {withRecipe.map((product) => (
              <button
                key={product.id}
                type="button"
                className="flex w-full justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-muted/50"
                onClick={() => setSourceId(product.id)}
              >
                <span className="font-medium">{product.name}</span>
                <span className="text-muted-foreground">
                  {product.category?.name}
                </span>
              </button>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
