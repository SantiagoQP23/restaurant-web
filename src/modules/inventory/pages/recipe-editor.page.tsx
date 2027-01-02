import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Copy,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Input } from "@/shared/components/ui/input";
import { Switch } from "@/shared/components/ui/switch";
import { Skeleton } from "@/shared/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table";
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
import { cn, formatCurrency } from "@/shared/lib/utils";
import { useIsAdmin } from "@/modules/auth/hooks/useIsAdmin";
import {
  costPercent,
  isHighCost,
  recipeCost,
} from "../models/inventory-cost.model";
import type { InventoryItem } from "../models/inventory-item.model";
import {
  fromRecipe,
  needsAmount,
  snapshot,
  type ProductRecipe,
  type RecipeIngredientDraft,
} from "../models/product-recipe.model";
import { useItemCosts } from "../hooks/useInventory";
import {
  useMenuProducts,
  useProductRecipe,
  useSaveRecipe,
} from "../hooks/useRecipes";
import { RecipeAddItemsDialog } from "../components/recipe-add-items-dialog.component";
import { RecipeCopyDialog } from "../components/recipe-copy-dialog.component";
import { formatQuantity } from "../components/inventory-format";

const parseAmount = (raw: string) => Number(raw.replace(",", "."));

/** The editor, mounted once the saved recipe is loaded. */
const RecipeEditor = ({ recipe }: { recipe: ProductRecipe }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isAdmin = useIsAdmin();
  const { costs } = useItemCosts();
  const products = useMenuProducts();
  const save = useSaveRecipe(recipe.productId);
  const [lines, setLines] = useState<RecipeIngredientDraft[]>(() =>
    fromRecipe(recipe),
  );
  const [saved, setSaved] = useState(() => snapshot(fromRecipe(recipe)));
  const [addOpen, setAddOpen] = useState(false);
  const [copyOpen, setCopyOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [showMissing, setShowMissing] = useState(false);
  const dirty = snapshot(lines) !== saved;

  // Inactive variants only show while the recipe still gives them amounts.
  const variants = recipe.variants.filter(
    (variant) =>
      variant.isActive || lines.some((line) => variant.id in line.quantities),
  );
  const activeIds = recipe.variants
    .filter((variant) => variant.isActive)
    .map((v) => v.id);
  const prices = useMemo(() => {
    const product = products.data?.find((item) => item.id === recipe.productId);
    return new Map(
      (product?.options ?? []).map((option) => [
        option.id,
        Number(option.price),
      ]),
    );
  }, [products.data, recipe.productId]);

  const update = (
    id: string,
    change: (line: RecipeIngredientDraft) => RecipeIngredientDraft,
  ) =>
    setLines((current) =>
      current.map((line) =>
        line.inventoryItemId === id ? change(line) : line,
      ),
    );

  const add = (items: InventoryItem[]) =>
    setLines((current) => [
      ...current,
      ...items
        .filter(
          (item) => !current.some((line) => line.inventoryItemId === item.id),
        )
        .map((item) => ({
          inventoryItemId: item.id,
          inventoryItem: item,
          removable: false,
          discount: "",
          quantities: Object.fromEntries(activeIds.map((id) => [id, ""])),
        })),
    ]);

  const remove = (line: RecipeIngredientDraft) => {
    const index = lines.indexOf(line);
    setLines((current) => current.filter((other) => other !== line));
    toast(
      t("inventory.productRecipe.removed", { name: line.inventoryItem.name }),
      {
        duration: 8000,
        action: {
          label: t("inventoryWeb.undo"),
          onClick: () =>
            setLines((current) => {
              const next = [...current];
              next.splice(Math.min(index, next.length), 0, line);
              return next;
            }),
        },
      },
    );
  };

  const move = (index: number, by: number) =>
    setLines((current) => {
      const next = [...current];
      const [line] = next.splice(index, 1);
      next.splice(index + by, 0, line);
      return next;
    });

  const submit = async () => {
    if (lines.some(needsAmount)) {
      setShowMissing(true);
      toast.error(t("inventory.productRecipe.missingAmount"));
      return;
    }
    try {
      const result = await save.mutateAsync({
        lines: lines.map((line) => ({
          inventoryItemId: line.inventoryItemId,
          removable: line.removable,
          removalPriceDelta:
            line.removable && line.discount !== ""
              ? -Math.abs(parseAmount(line.discount))
              : 0,
          quantities: Object.entries(line.quantities).map(
            ([variantId, raw]) => ({
              productOptionId: Number(variantId),
              quantity: raw.trim() === "" ? null : parseAmount(raw),
            }),
          ),
        })),
      });
      const next = fromRecipe(result);
      setLines(next);
      setSaved(snapshot(next));
    } catch {
      // toast already shown
    }
  };

  const back = () =>
    dirty ? setLeaving(true) : navigate({ to: "/app/inventory/recipes" });

  // Cost and servings per variant, from the draft as it is now.
  const perVariant = variants.map((variant) => {
    const used = lines.filter((line) => variant.id in line.quantities);
    const counted = used.filter(
      (line) =>
        !line.inventoryItem.isUnlimited &&
        line.quantities[variant.id].trim() !== "" &&
        parseAmount(line.quantities[variant.id]) > 0,
    );
    const servings = counted.length
      ? Math.min(
          ...counted.map((line) =>
            Math.max(
              0,
              Math.floor(
                Number(line.inventoryItem.quantity) /
                  parseAmount(line.quantities[variant.id]),
              ),
            ),
          ),
        )
      : null;
    const cost = recipeCost(
      used.map((line) => ({
        inventoryItemId: line.inventoryItemId,
        isUnlimited: line.inventoryItem.isUnlimited,
        quantity:
          line.quantities[variant.id].trim() === ""
            ? null
            : parseAmount(line.quantities[variant.id]),
      })),
      costs,
    );
    return { variant, servings, cost, price: prices.get(variant.id) ?? 0 };
  });

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t("inventory.recipes.title")}
          onClick={back}
        >
          <ArrowLeft />
        </Button>
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold">
            {recipe.productName}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t("inventory.productRecipe.headerSubtitle", {
              count: lines.length,
            })}
          </p>
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setCopyOpen(true)}>
            <Copy data-icon="inline-start" />
            {t("inventory.productRecipe.copy.button")}
          </Button>
          <Button variant="outline" onClick={() => setAddOpen(true)}>
            <Plus data-icon="inline-start" />
            {t("inventory.productRecipe.addItems")}
          </Button>
          <Button disabled={!dirty || save.isPending} onClick={submit}>
            {t("inventory.save")}
          </Button>
        </div>
      </div>

      {lines.length === 0 ? (
        <div className="grid justify-items-center gap-2 rounded-md border p-8 text-center">
          <p className="font-medium">{t("inventory.productRecipe.empty")}</p>
          <p className="max-w-md text-sm text-muted-foreground">
            {t("inventory.recipes.emptyDescription")}
          </p>
          <Button size="sm" onClick={() => setAddOpen(true)}>
            <Plus data-icon="inline-start" />
            {t("inventory.productRecipe.addItems")}
          </Button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16" />
                <TableHead>
                  {t("inventory.productRecipe.sectionTitle")}
                </TableHead>
                {variants.map((variant) => (
                  <TableHead key={variant.id} className="min-w-32">
                    {variant.name}
                    {!variant.isActive && (
                      <span className="text-xs text-muted-foreground">
                        {" "}
                        · {t("inventory.status.inactive")}
                      </span>
                    )}
                  </TableHead>
                ))}
                <TableHead className="min-w-44">
                  {t("inventory.productRecipe.removable")}
                </TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {lines.map((line, index) => {
                const item = line.inventoryItem;
                return (
                  <TableRow key={line.inventoryItemId}>
                    <TableCell>
                      <div className="flex">
                        <Button
                          size="icon-xs"
                          variant="ghost"
                          disabled={index === 0}
                          aria-label={t("inventoryWeb.moveUp")}
                          onClick={() => move(index, -1)}
                        >
                          <ArrowUp />
                        </Button>
                        <Button
                          size="icon-xs"
                          variant="ghost"
                          disabled={index === lines.length - 1}
                          aria-label={t("inventoryWeb.moveDown")}
                          onClick={() => move(index, 1)}
                        >
                          <ArrowDown />
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{item.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {item.isUnlimited
                          ? t("inventory.status.unlimited")
                          : `${t("inventory.stockCount", {
                              count: Number(item.quantity),
                            }).replace(
                              String(Number(item.quantity)),
                              formatQuantity(t, item.quantity, item.unit),
                            )}`}
                      </div>
                    </TableCell>
                    {variants.map((variant) => {
                      const raw = line.quantities[variant.id];
                      if (raw === undefined)
                        return (
                          <TableCell key={variant.id}>
                            <Button
                              size="xs"
                              variant="ghost"
                              className="text-muted-foreground"
                              onClick={() =>
                                update(line.inventoryItemId, (current) => ({
                                  ...current,
                                  quantities: {
                                    ...current.quantities,
                                    [variant.id]: "",
                                  },
                                }))
                              }
                            >
                              <Plus data-icon="inline-start" />
                              {t("inventory.productRecipe.notUsed")}
                            </Button>
                          </TableCell>
                        );
                      const missing =
                        showMissing && !item.isUnlimited && raw.trim() === "";
                      return (
                        <TableCell key={variant.id}>
                          <div className="flex items-center gap-1">
                            <Input
                              type="number"
                              min="0"
                              step="any"
                              inputMode="decimal"
                              className={cn(
                                "h-8 w-24",
                                missing && "border-red-500",
                              )}
                              value={raw}
                              placeholder={item.isUnlimited ? "—" : "0"}
                              aria-label={`${item.name} · ${variant.name}`}
                              onChange={(event) =>
                                update(line.inventoryItemId, (current) => ({
                                  ...current,
                                  quantities: {
                                    ...current.quantities,
                                    [variant.id]: event.target.value,
                                  },
                                }))
                              }
                            />
                            <span className="text-xs text-muted-foreground">
                              {t(`inventory.units.${item.unit}`)}
                            </span>
                            <Button
                              size="icon-xs"
                              variant="ghost"
                              aria-label={`${t("inventory.productRecipe.notUsed")} · ${variant.name}`}
                              title={t("inventory.productRecipe.notUsed")}
                              onClick={() =>
                                update(line.inventoryItemId, (current) => {
                                  const quantities = { ...current.quantities };
                                  delete quantities[variant.id];
                                  return { ...current, quantities };
                                })
                              }
                            >
                              <X />
                            </Button>
                          </div>
                        </TableCell>
                      );
                    })}
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={line.removable}
                          disabled={!isAdmin}
                          title={
                            isAdmin
                              ? undefined
                              : t("inventory.productRecipe.removableAdminOnly")
                          }
                          aria-label={`${t("inventory.productRecipe.removable")} · ${item.name}`}
                          onCheckedChange={(removable) =>
                            update(line.inventoryItemId, (current) => ({
                              ...current,
                              removable,
                            }))
                          }
                        />
                        {line.removable && (
                          <Input
                            type="number"
                            min="0"
                            step="any"
                            inputMode="decimal"
                            className="h-8 w-24"
                            disabled={!isAdmin}
                            value={line.discount}
                            placeholder="-0.00"
                            aria-label={t(
                              "inventory.productRecipe.fields.discount",
                            )}
                            title={t("inventory.productRecipe.fields.discount")}
                            onChange={(event) =>
                              update(line.inventoryItemId, (current) => ({
                                ...current,
                                discount: event.target.value,
                              }))
                            }
                          />
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={t(
                          "inventory.productRecipe.removeIngredient",
                        )}
                        onClick={() => remove(line)}
                      >
                        <Trash2 />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell />
                <TableCell className="text-muted-foreground">
                  {t("inventoryWeb.servings")}
                </TableCell>
                {perVariant.map(({ variant, servings }) => (
                  <TableCell key={variant.id}>
                    {servings === null ? (
                      "—"
                    ) : servings === 0 ? (
                      <Badge variant="error">
                        {t("inventory.productRecipe.out")}
                      </Badge>
                    ) : (
                      t("inventory.recipes.canMake", { count: servings })
                    )}
                  </TableCell>
                ))}
                <TableCell colSpan={2} />
              </TableRow>
              {isAdmin && (
                <TableRow>
                  <TableCell />
                  <TableCell className="text-muted-foreground">
                    {t("inventory.costs.title")}
                  </TableCell>
                  {perVariant.map(({ variant, cost, price }) => {
                    const percent = costPercent(cost.cost, price);
                    return (
                      <TableCell key={variant.id}>
                        <div className="tabular-nums">
                          {formatCurrency(cost.cost)}
                        </div>
                        <div
                          className={cn(
                            "text-xs",
                            isHighCost(cost.cost, price)
                              ? "text-red-700"
                              : "text-muted-foreground",
                          )}
                        >
                          {percent !== null &&
                            t("inventory.costs.marginLine", {
                              percent,
                              profit: formatCurrency(price - cost.cost),
                            })}
                        </div>
                        {cost.missingCostCount > 0 && (
                          <div className="text-xs text-orange-800">
                            {t("inventory.costs.missing", {
                              count: cost.missingCostCount,
                            })}
                          </div>
                        )}
                      </TableCell>
                    );
                  })}
                  <TableCell colSpan={2} />
                </TableRow>
              )}
            </TableFooter>
          </Table>
        </div>
      )}

      <RecipeAddItemsDialog
        open={addOpen}
        inRecipe={new Set(lines.map((line) => line.inventoryItemId))}
        onOpenChange={setAddOpen}
        onAdd={add}
      />
      <RecipeCopyDialog
        open={copyOpen}
        productId={recipe.productId}
        targets={recipe.variants.filter((variant) => variant.isActive)}
        current={lines}
        canSetRemovals={isAdmin}
        onOpenChange={setCopyOpen}
        onCopy={(copied, count, name) => {
          setLines(copied);
          setCopyOpen(false);
          toast.success(
            t("inventory.productRecipe.copy.done", { count, name }),
          );
        }}
      />
      <AlertDialog open={leaving} onOpenChange={setLeaving}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("inventory.productRecipe.discardTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("inventory.productRecipe.discardMessage")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("inventory.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => navigate({ to: "/app/inventory/recipes" })}
            >
              {t("inventory.productRecipe.discard")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

/** Receta de un producto: every variant on one grid, like the app's editor. */
export const RecipeEditorPage = () => {
  const { productId } = useParams({ strict: false }) as { productId: string };
  const { data: recipe, isLoading } = useProductRecipe(productId);
  if (isLoading || !recipe) return <Skeleton className="h-64 w-full" />;
  return <RecipeEditor key={productId} recipe={recipe} />;
};
