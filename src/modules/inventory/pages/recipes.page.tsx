import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "@tanstack/react-router";
import type { ColumnDef } from "@tanstack/react-table";
import { Search } from "lucide-react";
import { Input } from "@/shared/components/ui/input";
import { Chip } from "@/shared/components/ui/chip";
import { Badge } from "@/shared/components/ui/badge";
import { DataTable } from "@/shared/components/data-table.component";
import { formatCurrency } from "@/shared/lib/utils";
import { useIsAdmin } from "@/modules/auth/hooks/useIsAdmin";
import { costPercent, isHighCost } from "../models/inventory-cost.model";
import { getInventoryStockStatus } from "../models/inventory-item.model";
import {
  getCountedLines,
  getOwnStockLine,
} from "../models/inventory-recipe.model";
import type { MenuProductWithRecipe } from "../models/product-recipe.model";
import { useMenuProducts, useProductCosts } from "../hooks/useRecipes";

type Filter = "all" | "noRecipe" | "out" | "low" | "high" | "missing";

interface RecipeRow {
  product: MenuProductWithRecipe;
  ingredients: number;
  /** Servings the stock covers (the variant that runs out first); null: nothing counted. */
  canMake: number | null;
  low: boolean;
  /** Owner/admin: cheapest and dearest variant cost, and its share of the price. */
  cost: {
    min: number;
    max: number;
    percent: number | null;
    high: boolean;
    missing: number;
  } | null;
}

const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/**
 * Recetas: every dish with what it uses, how many servings the stock covers
 * and, for owner/admin, its cost against the price (the app's "Costo de
 * platos"). A row opens its recipe.
 */
export const InventoryRecipesPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isAdmin = useIsAdmin();
  const products = useMenuProducts();
  const costs = useProductCosts();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const rows = useMemo<RecipeRow[]>(() => {
    const costById = new Map(
      (costs.data ?? []).map((cost) => [cost.productId, cost]),
    );
    return (products.data ?? [])
      .filter((product) => product.type !== "COMBO")
      .map((product) => {
        const variants = product.options.filter((option) => option.isActive);
        const itemIds = new Set<string>();
        let canMake: number | null = null;
        let low = false;
        for (const variant of variants) {
          const lines = variant.inventoryItems ?? [];
          if (getOwnStockLine(lines)) continue;
          lines.forEach((line) => itemIds.add(line.inventoryItemId));
          for (const line of getCountedLines(lines)) {
            const item = line.inventoryItem!;
            const servings = Math.max(
              0,
              Math.floor(Number(item.quantity) / Number(line.quantity)),
            );
            canMake = canMake === null ? servings : Math.min(canMake, servings);
            const status = getInventoryStockStatus(item);
            if (status === "low" || status === "critical") low = true;
          }
        }
        const productCost = costById.get(product.id);
        let cost: RecipeRow["cost"] = null;
        if (productCost) {
          const active = productCost.variants.filter(
            (variant) => variant.isActive,
          );
          const priced = active.length ? active : productCost.variants;
          const values = priced.map((variant) => Number(variant.cost));
          const worst = priced.reduce<(typeof priced)[number] | null>(
            (acc, variant) =>
              !acc ||
              (costPercent(Number(variant.cost), Number(variant.price)) ?? 0) >
                (costPercent(Number(acc.cost), Number(acc.price)) ?? 0)
                ? variant
                : acc,
            null,
          );
          cost = {
            min: Math.min(...values),
            max: Math.max(...values),
            percent: worst
              ? costPercent(Number(worst.cost), Number(worst.price))
              : null,
            high: priced.some((variant) =>
              isHighCost(Number(variant.cost), Number(variant.price)),
            ),
            missing: Math.max(
              0,
              ...priced.map((variant) => variant.missingCostCount),
            ),
          };
        }
        return { product, ingredients: itemIds.size, canMake, low, cost };
      });
  }, [products.data, costs.data]);

  const searched = useMemo(() => {
    const query = normalize(search.trim());
    if (!query) return rows;
    return rows.filter(
      (row) =>
        normalize(row.product.name).includes(query) ||
        row.product.options.some((option) =>
          (option.inventoryItems ?? []).some((line) =>
            normalize(line.inventoryItem?.name ?? "").includes(query),
          ),
        ),
    );
  }, [rows, search]);

  const matches: Record<Filter, (row: RecipeRow) => boolean> = {
    all: () => true,
    noRecipe: (row) => row.ingredients === 0,
    out: (row) => row.canMake === 0,
    low: (row) => row.low && row.canMake !== 0,
    high: (row) => !!row.cost?.high,
    missing: (row) => (row.cost?.missing ?? 0) > 0,
  };
  const filters: Filter[] = isAdmin
    ? ["all", "noRecipe", "out", "low", "high", "missing"]
    : ["all", "noRecipe", "out", "low"];
  const shown = searched.filter(matches[filter]);

  const columns = useMemo<ColumnDef<RecipeRow>[]>(
    () => [
      {
        id: "name",
        header: t("reports.products.product"),
        accessorFn: (row) => row.product.name,
        cell: ({ row }) => (
          <div>
            <div
              className={
                row.original.product.isActive
                  ? "font-medium"
                  : "text-muted-foreground"
              }
            >
              {row.original.product.name}
            </div>
            <div className="text-xs text-muted-foreground">
              {row.original.product.category?.name ??
                t("inventory.recipes.noCategory")}
            </div>
          </div>
        ),
      },
      {
        id: "ingredients",
        header: t("inventory.productRecipe.sectionTitle"),
        accessorFn: (row) => row.ingredients,
        cell: ({ row }) =>
          row.original.ingredients === 0 ? (
            <span className="text-muted-foreground">
              {t("inventory.productRecipe.rowEmpty")}
            </span>
          ) : (
            t("inventory.productRecipe.rowSummary", {
              count: row.original.ingredients,
            })
          ),
      },
      {
        id: "canMake",
        header: t("inventoryWeb.servings"),
        accessorFn: (row) => row.canMake ?? Infinity,
        cell: ({ row }) =>
          row.original.canMake === null ? (
            <span className="text-muted-foreground">—</span>
          ) : row.original.canMake === 0 ? (
            <Badge variant="error">{t("inventory.productRecipe.out")}</Badge>
          ) : (
            <span className="flex items-center gap-2">
              {t("inventory.recipes.canMake", { count: row.original.canMake })}
              {row.original.low && (
                <Badge variant="warning">
                  {t("inventory.productRecipe.low")}
                </Badge>
              )}
            </span>
          ),
      },
      ...(isAdmin
        ? ([
            {
              id: "cost",
              header: t("inventory.costs.title"),
              accessorFn: (row) => row.cost?.max ?? -1,
              meta: { align: "right" },
              cell: ({ row }) => {
                const cost = row.original.cost;
                if (!cost || row.original.ingredients === 0)
                  return <span className="text-muted-foreground">—</span>;
                return (
                  <div className="text-right">
                    <div className="tabular-nums">
                      {cost.min === cost.max
                        ? formatCurrency(cost.max)
                        : `${formatCurrency(cost.min)} – ${formatCurrency(cost.max)}`}
                    </div>
                    {cost.missing > 0 && (
                      <div className="text-xs text-orange-800">
                        {t("inventory.costs.missing", { count: cost.missing })}
                      </div>
                    )}
                  </div>
                );
              },
            },
            {
              id: "percent",
              header: t("inventoryWeb.costShare"),
              accessorFn: (row) => row.cost?.percent ?? -1,
              meta: { align: "right" },
              cell: ({ row }) => {
                const cost = row.original.cost;
                if (
                  !cost ||
                  cost.percent === null ||
                  row.original.ingredients === 0
                )
                  return <span className="text-muted-foreground">—</span>;
                return (
                  <span className="flex items-center justify-end gap-2 tabular-nums">
                    {cost.high && (
                      <Badge variant="error">{t("inventory.costs.high")}</Badge>
                    )}
                    {cost.percent}%
                  </span>
                );
              },
            },
          ] satisfies ColumnDef<RecipeRow>[])
        : []),
    ],
    [t, isAdmin],
  );

  const filterLabel = (value: Filter) => {
    const count = searched.filter(matches[value]).length;
    switch (value) {
      case "all":
        return t("inventory.recipes.filters.all", { count });
      case "out":
        return t("inventory.recipes.filters.out", { count });
      case "low":
        return t("inventory.recipes.filters.low", { count });
      case "noRecipe":
        return `${t("inventory.costs.filters.noRecipe")} · ${count}`;
      case "high":
        return `${t("inventory.costs.filters.high")} · ${count}`;
      case "missing":
        return `${t("inventory.costs.filters.missing")} · ${count}`;
    }
  };

  return (
    <div className="grid gap-4">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          className="pl-9"
          value={search}
          placeholder={t("inventory.recipes.searchPlaceholder")}
          aria-label={t("inventory.recipes.searchPlaceholder")}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        {filters.map((value) => (
          <Chip
            key={value}
            selected={filter === value}
            onClick={() => setFilter(value)}
          >
            {filterLabel(value)}
          </Chip>
        ))}
      </div>
      {isAdmin && (
        <p className="text-sm text-muted-foreground">
          {t("inventory.costs.listHint")}
        </p>
      )}
      <DataTable
        columns={columns}
        data={shown}
        isLoading={products.isLoading}
        getRowId={(row) => row.product.id}
        onRowClick={(row) =>
          navigate({
            to: "/app/inventory/recipes/$productId",
            params: { productId: row.product.id },
          })
        }
        initialSorting={
          isAdmin
            ? [{ id: "percent", desc: true }]
            : [{ id: "name", desc: false }]
        }
        empty={
          search
            ? t("inventory.recipes.noResults")
            : t("inventory.costs.listEmpty")
        }
      />
    </div>
  );
};
