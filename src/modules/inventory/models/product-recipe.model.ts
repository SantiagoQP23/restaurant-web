// Copied from the app: presentation/inventory/services/product-recipe.service.ts,
// presentation/inventory/store/recipeDraftStore.ts and
// presentation/inventory/components/copy-recipe-sheet.tsx (pure logic only).
import type { InventoryItem } from "./inventory-item.model";
import type { ProductOptionInventoryItem } from "./inventory-recipe.model";

/** One ingredient of a product's recipe, with its amount per variant. */
export interface ProductRecipeLine {
  inventoryItemId: string;
  inventoryItem: InventoryItem;
  removable: boolean;
  /** Zero or negative. */
  removalPriceDelta: number;
  order: number;
  quantities: {
    productOptionId: number;
    quantity: number | null;
    lineId?: string;
  }[];
}

/** A product's recipe on every variant (plans/unificar-receta-incluidos.md). */
export interface ProductRecipe {
  productId: string;
  productName: string;
  variants: { id: number; name: string; isActive: boolean }[];
  lines: ProductRecipeLine[];
}

export interface SaveProductRecipeInput {
  lines: {
    inventoryItemId: string;
    removable: boolean;
    removalPriceDelta: number;
    quantities: { productOptionId: number; quantity: number | null }[];
  }[];
}

/** A menu product as GET /products/all sends it, with its recipe lines. */
export interface MenuProductWithRecipe {
  id: string;
  name: string;
  price: number;
  type?: "PRODUCT" | "COMBO";
  isActive: boolean;
  category?: { id: string; name: string } | null;
  options: {
    id: number;
    name: string;
    price: number;
    isActive: boolean;
    inventoryItems?: ProductOptionInventoryItem[];
  }[];
}

/** One ingredient while the recipe is edited: amounts kept as typed. */
export interface RecipeIngredientDraft {
  inventoryItemId: string;
  inventoryItem: InventoryItem;
  removable: boolean;
  /** Shown positive ("0.50"); saved as a negative change. */
  discount: string;
  /** Variant id → amount as typed; absent: the variant doesn't use it. */
  quantities: Record<number, string>;
}

export const fromRecipe = (recipe: ProductRecipe): RecipeIngredientDraft[] =>
  [...recipe.lines]
    .sort((a, b) => a.order - b.order)
    .map((line) => ({
      inventoryItemId: line.inventoryItemId,
      inventoryItem: line.inventoryItem,
      removable: line.removable,
      discount: Number(line.removalPriceDelta)
        ? String(Math.abs(Number(line.removalPriceDelta)))
        : "",
      quantities: Object.fromEntries(
        line.quantities.map((entry) => [
          entry.productOptionId,
          entry.quantity === null ? "" : String(Number(entry.quantity)),
        ]),
      ),
    }));

/** Compares drafts by content. */
export const snapshot = (lines: RecipeIngredientDraft[]) =>
  JSON.stringify(
    lines.map((line) => ({
      id: line.inventoryItemId,
      removable: line.removable,
      discount: line.discount,
      quantities: Object.entries(line.quantities).sort(),
    })),
  );

/** A counted insumo with a variant still waiting for its amount. */
export const needsAmount = (line: RecipeIngredientDraft) =>
  !line.inventoryItem.isUnlimited &&
  Object.values(line.quantities).some((raw) => raw.trim() === "");

/** Replace the draft with the copy, or only add what it doesn't have. */
export type RecipeCopyMode = "replace" | "add";

/**
 * Builds the draft after copying `source` (plans/copiar-receta.md): each
 * variant of this product takes the amounts of the source variant matched
 * to it (`variantMap`, null: copy nothing to it). "add" never touches what
 * the recipe already has. Without `canSetRemovals` nothing new becomes
 * removable and existing lines keep their setting.
 */
export function copyRecipeLines({
  source,
  itemIds,
  variantMap,
  mode,
  canSetRemovals,
  current,
}: {
  source: ProductRecipe;
  itemIds: Set<string>;
  variantMap: Record<number, number | null>;
  mode: RecipeCopyMode;
  canSetRemovals: boolean;
  current: RecipeIngredientDraft[];
}): { lines: RecipeIngredientDraft[]; count: number } {
  const currentById = new Map(
    current.map((line) => [line.inventoryItemId, line]),
  );
  const copied: RecipeIngredientDraft[] = [];
  for (const sourceLine of fromRecipe(source)) {
    if (!itemIds.has(sourceLine.inventoryItemId)) continue;
    const existing = currentById.get(sourceLine.inventoryItemId);
    if (mode === "add" && existing) continue;
    const quantities: Record<number, string> = {};
    for (const [targetId, sourceId] of Object.entries(variantMap)) {
      if (sourceId === null) continue;
      const raw = sourceLine.quantities[sourceId];
      if (raw !== undefined) quantities[Number(targetId)] = raw;
    }
    if (!Object.keys(quantities).length) continue;
    copied.push({
      ...sourceLine,
      removable: canSetRemovals
        ? sourceLine.removable
        : (existing?.removable ?? false),
      discount: canSetRemovals
        ? sourceLine.discount
        : (existing?.discount ?? ""),
      quantities,
    });
  }
  return {
    lines: mode === "replace" ? copied : [...current, ...copied],
    count: copied.length,
  };
}

const sameName = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Which source variant each variant copies from: the only one, else the one
 * with the same name, else the one in the same position, else the first.
 */
export function defaultVariantMap(
  targets: { id: number; name: string }[],
  sources: { id: number; name: string }[],
): Record<number, number | null> {
  return Object.fromEntries(
    targets.map((target, position) => {
      if (!sources.length) return [target.id, null];
      if (sources.length === 1) return [target.id, sources[0].id];
      const byName = sources.find((source) =>
        sameName(source.name, target.name),
      );
      return [target.id, (byName ?? sources[position] ?? sources[0]).id];
    }),
  );
}
