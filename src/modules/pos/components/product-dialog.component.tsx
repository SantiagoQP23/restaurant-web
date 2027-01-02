// Web version of fast-serve-app app/(new-order)/restaurant-menu/product/index.tsx:
// variant, extras (per unit when the quantity is 2 or more), quantity, note,
// order type and, for owner/admin, a custom price.
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Chip } from "@/shared/components/ui/chip";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { cn, formatCurrency } from "@/shared/lib/utils";
import { useIsAdmin } from "@/modules/auth/hooks/useIsAdmin";
import {
  ProductStatus,
  getProductDefaultOption,
  type Product,
} from "@/core/menu/models/product.model";
import {
  getProductOptionAvailableQuantity,
  getProductOptionStockLevel,
  type ProductOption,
} from "@/core/menu/models/product-optionl.model";
import {
  addMissingDefaults,
  buildModifierRows,
  calculateUnitPrice,
  fitSelectionToVariant,
  getActiveGroups,
  getDefaultSelection,
  getSelectionProblem,
  getUntouchedGroupIds,
  hasCustomization,
  selectionFromRows,
  type CustomizationSelection,
} from "@/core/menu/models/customization.model";
import {
  buildSplitLines,
  fitUnitsToVariant,
  getSplitGroups,
  getSplitMode,
  getSplitSelectionProblem,
  getUnitTemplate,
  initUnits,
  resizeUnits,
  sharedSelectionOf,
  splitPicksOf,
  type UnitPicks,
} from "@/core/menu/models/unit-split.model";
import { OrderType } from "@/core/orders/enums/order-type.enum";
import type { NewOrderDetail } from "@/core/orders/dto/new-order-detail.dto";
import type { CartTarget } from "../models/cart-target";
import { CustomizationPicker } from "./customization-picker.component";
import { UnitSplitPicker } from "./unit-split-picker.component";
import { QuantityStepper } from "./quantity-stepper.component";

const MAX_QUANTITY = 20;

const ProductForm = ({
  product,
  line,
  target,
  blocksWithoutStock,
  onDone,
}: {
  product: Product;
  line: NewOrderDetail | null;
  target: CartTarget;
  blocksWithoutStock: boolean;
  onDone: () => void;
}) => {
  const { t } = useTranslation();
  const isAdmin = useIsAdmin();
  const activeOptions = product.options.filter((option) => option.isActive);

  // Units of each variant already in the target (not this line): the stock
  // shown is what's left to sell.
  const inCartByOption = useMemo(() => {
    const totals = new Map<number, number>();
    for (const other of target.details) {
      if (!other.productOption || (line?.id && other.id === line.id)) continue;
      totals.set(
        other.productOption.id,
        (totals.get(other.productOption.id) ?? 0) + other.quantity,
      );
    }
    return totals;
  }, [target.details, line]);

  const getOptionStock = (option: ProductOption) => {
    const available = getProductOptionAvailableQuantity(option);
    if (available === null) return null;
    const remaining = Math.max(
      available - (inCartByOption.get(option.id) ?? 0),
      0,
    );
    return { remaining, level: getProductOptionStockLevel(option, remaining)! };
  };

  const [counter, setCounter] = useState(line?.quantity ?? 1);
  const [notes, setNotes] = useState(line?.description ?? "");
  const [selectedOption, setSelectedOption] = useState<ProductOption | null>(
    () => {
      if (line) return line.productOption;
      const hasStock = (option: ProductOption) => {
        const stock = getOptionStock(option);
        return !stock || stock.remaining > 0;
      };
      const defaultOption = activeOptions.find((option) => option.isDefault);
      if (defaultOption && hasStock(defaultOption)) return defaultOption;
      return (
        activeOptions.find(hasStock) ??
        defaultOption ??
        activeOptions[0] ??
        null
      );
    },
  );
  const [selection, setSelection] = useState<CustomizationSelection>(
    () =>
      line?.customization ??
      (line?.modifiers
        ? selectionFromRows(line.modifiers)
        : getDefaultSelection(product, selectedOption?.id, blocksWithoutStock)),
  );
  const [units, setUnits] = useState<UnitPicks>(() =>
    initUnits(
      splitPicksOf(selection, getSplitGroups(product, selectedOption?.id)),
      Math.max(counter, 1),
    ),
  );
  const [price, setPrice] = useState(
    String(line ? line.price : (selectedOption?.price ?? "")),
  );
  const [priceTyped, setPriceTyped] = useState(() => {
    if (!line) return false;
    if (line.customPrice !== undefined) return line.customPrice;
    return (
      line.price !== undefined &&
      Number(line.price) !==
        calculateUnitPrice(line.productOption.price, line.modifiers)
    );
  });
  const [typeOrderDetail, setTypeOrderDetail] = useState<OrderType>(
    line?.typeOrderDetail ?? target.defaultOrderType,
  );

  const isUnavailable = product.status !== ProductStatus.AVAILABLE;
  const selectedStock = selectedOption ? getOptionStock(selectedOption) : null;
  const blockedByStock =
    blocksWithoutStock && !!selectedStock && counter > selectedStock.remaining;
  const atStockLimit =
    blocksWithoutStock && !!selectedStock && counter >= selectedStock.remaining;

  const isCustomizable = hasCustomization(product);
  const variantId = selectedOption?.id;
  const splitGroups = isCustomizable ? getSplitGroups(product, variantId) : [];
  const splitMode = getSplitMode(product, variantId, counter);
  const isSplit = isCustomizable && splitMode !== "none";
  const sharedSelection = sharedSelectionOf(selection, splitGroups);
  const unitTemplate = getUnitTemplate(splitGroups, blocksWithoutStock);
  const modifierRows = isCustomizable
    ? buildModifierRows(product, selection, variantId)
    : [];
  const selectionProblem = isSplit
    ? getSplitSelectionProblem(
        product,
        sharedSelection,
        units,
        splitGroups,
        variantId,
      )
    : isCustomizable
      ? getSelectionProblem(product, selection, variantId)
      : null;

  const basePrice = Number(
    selectedOption?.price ?? getProductDefaultOption(product)?.price ?? 0,
  );
  const parsedCustomPrice = parseFloat(price);
  const customPrice = priceTyped && Number.isFinite(parsedCustomPrice);
  const effectivePrice = customPrice
    ? parsedCustomPrice
    : calculateUnitPrice(basePrice, modifierRows);

  const splitLines = isSplit
    ? buildSplitLines(sharedSelection, units, splitGroups).map((split) => {
        const rows = buildModifierRows(product, split.selection, variantId);
        return {
          quantity: split.quantity,
          selection: split.selection,
          rows,
          price: customPrice
            ? parsedCustomPrice
            : calculateUnitPrice(basePrice, rows),
        };
      })
    : [];
  const lineTotal = isSplit
    ? splitLines.reduce((sum, split) => sum + split.quantity * split.price, 0)
    : counter * effectivePrice;

  const changeCounter = (value: number) => {
    const base = counter < 2 ? [splitPicksOf(selection, splitGroups)] : units;
    const next = resizeUnits(
      base,
      Math.max(value, 1),
      unitTemplate,
      splitGroups,
    );
    setUnits(next);
    if (value < 2 && counter >= 2 && splitGroups.length)
      setSelection((current) => {
        const shared = sharedSelectionOf(current, splitGroups);
        return {
          ...shared,
          modifierIds: [...shared.modifierIds, ...(next[0] ?? [])],
        };
      });
    setCounter(value);
  };

  const changeOption = (option: ProductOption) => {
    setSelectedOption(option);
    setPrice(String(option.price));
    setPriceTyped(false);
    const untouched = getUntouchedGroupIds(
      product,
      selection,
      selectedOption?.id,
      blocksWithoutStock,
    );
    const untouchedIds = new Set(
      getActiveGroups(product)
        .filter((group) => untouched.has(group.group.id))
        .flatMap((group) => group.options.map((o) => o.id)),
    );
    const fitted = fitSelectionToVariant(
      product,
      {
        ...selection,
        modifierIds: selection.modifierIds.filter(
          (id) => !untouchedIds.has(id),
        ),
      },
      option.id,
    );
    const seen = new Set(
      getActiveGroups(product, selectedOption?.id)
        .map((group) => group.group.id)
        .filter((id) => !untouched.has(id)),
    );
    setSelection(
      addMissingDefaults(
        product,
        fitted.selection,
        option.id,
        blocksWithoutStock,
        seen,
      ),
    );
    setUnits((current) =>
      fitUnitsToVariant(
        current,
        getSplitGroups(product, option.id),
        blocksWithoutStock,
      ),
    );
    if (fitted.dropped.length)
      toast(
        t("menu.customization.droppedForVariant", {
          names: fitted.dropped.join(", "),
          variant: option.name,
        }),
      );
  };

  const blockedMessage =
    !selectedOption && activeOptions.length > 0
      ? t("menu.product.pickVariantToContinue")
      : selectionProblem
        ? "missing" in selectionProblem
          ? t("menu.customization.pickPerUnitToContinue", {
              count: (selectionProblem as { missing: number }).missing,
              group: selectionProblem.groupName,
            })
          : t("menu.customization.pickToContinue", {
              count: (selectionProblem as { min: number }).min,
              group: selectionProblem.groupName,
            })
        : blockedByStock
          ? selectedStock!.remaining === 0
            ? t("menu.product.stock.noneLeft")
            : t("menu.product.stock.exceeds", {
                count: selectedStock!.remaining,
              })
          : null;

  const submit = () => {
    if (blockedMessage) return toast.error(blockedMessage);
    if (!selectedOption) return;
    const common = {
      product,
      productOption: selectedOption,
      description: notes.trim(),
      tagIds: line?.tagIds ?? [],
      typeOrderDetail,
    };
    if (isSplit) {
      // A line edited into several: it's replaced by the split lines.
      if (line?.id) target.removeLine(line);
      splitLines.forEach((split) =>
        target.addLine({
          ...common,
          quantity: split.quantity,
          price: split.price,
          customization: split.selection,
          modifiers: split.rows,
          customPrice,
        }),
      );
    } else {
      const newLine = {
        ...common,
        quantity: counter,
        price: effectivePrice,
        ...(isCustomizable
          ? { customization: selection, modifiers: modifierRows, customPrice }
          : {}),
      };
      if (line?.id) target.updateLine({ ...newLine, id: line.id });
      else target.addLine(newLine);
    }
    onDone();
  };

  return (
    <form
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      {isUnavailable && (
        <Badge
          variant={
            product.status === ProductStatus.OUT_OF_STOCK
              ? "neutral"
              : "warning"
          }
        >
          {t(`menu.product.status.${product.status}`)}
        </Badge>
      )}

      {activeOptions.length > 1 && (
        <section className="grid gap-2">
          <h3 className="font-medium">{t("menu.variants")}</h3>
          <div
            className="grid gap-2 sm:grid-cols-2"
            role="radiogroup"
            aria-label={t("menu.variants")}
          >
            {activeOptions.map((option) => {
              const stock = getOptionStock(option);
              const selected = selectedOption?.id === option.id;
              const out = stock?.remaining === 0;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={blocksWithoutStock && out && !selected}
                  onClick={() => changeOption(option)}
                  className={cn(
                    "grid rounded-md border px-3 py-2 text-left text-sm disabled:opacity-50",
                    selected
                      ? "border-foreground bg-muted/60 ring-1 ring-foreground"
                      : "hover:bg-muted/40",
                  )}
                >
                  <span className="flex justify-between gap-2 font-medium">
                    {option.name}
                    <span className="tabular-nums">
                      {formatCurrency(option.price)}
                    </span>
                  </span>
                  {stock && (
                    <span
                      className={cn(
                        "text-xs",
                        stock.level === "ok"
                          ? "text-muted-foreground"
                          : "text-orange-800",
                      )}
                    >
                      {out
                        ? t("menu.product.stock.out")
                        : t("menu.product.stock.left", {
                            count: stock.remaining,
                          })}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      )}
      {activeOptions.length <= 1 && selectedStock && (
        <p
          className={cn(
            "text-sm",
            selectedStock.level === "ok"
              ? "text-muted-foreground"
              : "text-orange-800",
          )}
        >
          {selectedStock.remaining === 0
            ? t("menu.product.stock.out")
            : t("menu.product.stock.left", { count: selectedStock.remaining })}
        </p>
      )}

      {isCustomizable && (
        <CustomizationPicker
          product={product}
          variantId={variantId}
          selection={selection}
          onChange={setSelection}
          blocksWithoutStock={blocksWithoutStock}
          excludeGroupIds={
            isSplit
              ? new Set(splitGroups.map((group) => group.group.id))
              : undefined
          }
          sharedNote={
            isSplit
              ? t("menu.customization.forAllUnits", { count: counter })
              : undefined
          }
        />
      )}
      {isSplit && (
        <UnitSplitPicker
          product={product}
          variantId={variantId}
          mode={splitMode as "counts" | "units"}
          groups={splitGroups}
          units={units}
          onChange={setUnits}
          blocksWithoutStock={blocksWithoutStock}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label>{t("menu.product.quantity")}</Label>
          <QuantityStepper
            value={counter}
            max={MAX_QUANTITY}
            incrementDisabled={atStockLimit}
            onChange={changeCounter}
            label={t("menu.product.quantity")}
          />
        </div>
        {target.kind !== "sale" && (
          <div className="grid gap-2">
            <Label>{t("orders.newOrder.orderType")}</Label>
            <div className="flex gap-2">
              <Chip
                selected={typeOrderDetail === OrderType.IN_PLACE}
                onClick={() => setTypeOrderDetail(OrderType.IN_PLACE)}
              >
                {t("appCommon.orderType.inPlace")}
              </Chip>
              <Chip
                selected={typeOrderDetail === OrderType.TAKE_AWAY}
                onClick={() => setTypeOrderDetail(OrderType.TAKE_AWAY)}
              >
                {t("appCommon.orderType.takeAway")}
              </Chip>
            </div>
          </div>
        )}
      </div>

      <div className="grid gap-2">
        <Label htmlFor="line-note">{t("menu.product.note")}</Label>
        <Input
          id="line-note"
          value={notes}
          placeholder={t("orders.newOrder.notesPlaceholder")}
          onChange={(event) => setNotes(event.target.value)}
        />
      </div>

      {isAdmin && (
        <div className="grid gap-2">
          <Label htmlFor="line-price">{t("orders.newOrder.customPrice")}</Label>
          <Input
            id="line-price"
            type="number"
            min="0"
            step="0.01"
            className="w-40"
            value={customPrice ? price : String(effectivePrice)}
            onChange={(event) => {
              setPrice(event.target.value);
              setPriceTyped(event.target.value !== "");
            }}
          />
        </div>
      )}

      <DialogFooter className="items-center sm:justify-between">
        <span className="text-lg font-semibold tabular-nums">
          {formatCurrency(lineTotal)}
        </span>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={onDone}>
            {t("appCommon.actions.cancel")}
          </Button>
          <Button
            type="submit"
            aria-disabled={!!blockedMessage || isUnavailable}
            disabled={isUnavailable}
          >
            {line?.id
              ? t("appCommon.actions.update")
              : t("appCommon.actions.add")}
          </Button>
        </div>
      </DialogFooter>
    </form>
  );
};

/** A product picked from the menu, or a cart line being edited. */
export const ProductDialog = ({
  product,
  line,
  target,
  blocksWithoutStock,
  onClose,
}: {
  product: Product | null;
  line: NewOrderDetail | null;
  target: CartTarget;
  blocksWithoutStock: boolean;
  onClose: () => void;
}) => {
  const { t } = useTranslation();
  return (
    <Dialog open={product !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        {product && (
          <>
            <DialogHeader>
              <DialogTitle>{product.name}</DialogTitle>
              <DialogDescription>
                {product.description ||
                  product.category?.name ||
                  t("menu.product.details")}
              </DialogDescription>
            </DialogHeader>
            <ProductForm
              key={`${product.id}-${line?.id ?? "new"}`}
              product={product}
              line={line}
              target={target}
              blocksWithoutStock={blocksWithoutStock}
              onDone={onClose}
            />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
