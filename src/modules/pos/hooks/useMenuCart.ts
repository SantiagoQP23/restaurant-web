// Adapted from fast-serve-app presentation/restaurant-menu/hooks/useMenuCart.ts:
// the same quick-add rules, on any CartTarget.
import { useMemo } from "react";
import {
  ProductStatus,
  isComboProduct,
  type Product,
} from "@/core/menu/models/product.model";
import {
  buildComboRows,
  calculateComboPrice,
  getComboParts,
  getQuickComboPicks,
} from "@/core/menu/models/combo.model";
import { getProductOptionAvailableQuantity } from "@/core/menu/models/product-optionl.model";
import {
  buildModifierRows,
  calculateUnitPrice,
  getDefaultSelection,
  getSelectionProblem,
  hasCustomization,
} from "@/core/menu/models/customization.model";
import type { CartTarget } from "../models/cart-target";

export const useMenuCart = (
  target: CartTarget,
  menuProducts: Product[],
  blocksWithoutStock: boolean,
) => {
  const summary = useMemo(() => {
    const countByProduct = new Map<string, number>();
    const countByOption = new Map<number, number>();
    let count = 0;
    let total = 0;
    for (const line of target.details) {
      const price = Number(line.price ?? line.productOption?.price ?? 0);
      count += line.quantity;
      total += price * line.quantity;
      countByProduct.set(
        line.product.id,
        (countByProduct.get(line.product.id) ?? 0) + line.quantity,
      );
      if (line.productOption)
        countByOption.set(
          line.productOption.id,
          (countByOption.get(line.productOption.id) ?? 0) + line.quantity,
        );
    }
    return { count, total, countByProduct, countByOption };
  }, [target.details]);

  /**
   * The variant one click adds, for products with nothing to choose: one
   * active variant, available, and stock left if the restaurant blocks
   * overselling. Null: the product needs its dialog.
   */
  const getQuickAddOption = (product: Product) => {
    if (isComboProduct(product)) return null;
    if (product.status !== ProductStatus.AVAILABLE) return null;
    const activeOptions = product.options.filter((option) => option.isActive);
    if (activeOptions.length !== 1) return null;
    const option = activeOptions[0];
    if (
      getSelectionProblem(
        product,
        getDefaultSelection(product, option.id, blocksWithoutStock),
        option.id,
      )
    )
      return null;
    const available = getProductOptionAvailableQuantity(option);
    const inCart = summary.countByOption.get(option.id) ?? 0;
    if (blocksWithoutStock && available !== null && inCart + 1 > available)
      return null;
    return option;
  };

  const getQuickCombo = (product: Product) => {
    if (!isComboProduct(product) || !target.allowsCombos) return null;
    if (product.status !== ProductStatus.AVAILABLE) return null;
    const option =
      product.options.find((o) => o.isActive) ?? product.options[0];
    if (!option) return null;
    const picks = getQuickComboPicks(product, menuProducts, blocksWithoutStock);
    return picks ? { option, picks } : null;
  };

  /** Adds one unit in one click. False when the product needs its dialog. */
  const quickAdd = (product: Product) => {
    if (isComboProduct(product)) {
      const combo = getQuickCombo(product);
      if (!combo) return false;
      const parts = getComboParts(product);
      target.addLine({
        product,
        productOption: combo.option,
        quantity: 1,
        price: calculateComboPrice(combo.option.price, parts, combo.picks),
        description: "",
        tagIds: [],
        typeOrderDetail: target.defaultOrderType,
        modifiers: buildComboRows(parts, combo.picks, menuProducts),
        combo: { picks: combo.picks },
      });
    } else {
      const option = getQuickAddOption(product);
      if (!option) return false;
      const customizable = hasCustomization(product);
      const selection = getDefaultSelection(
        product,
        option.id,
        blocksWithoutStock,
      );
      const modifiers = customizable
        ? buildModifierRows(product, selection, option.id)
        : [];
      target.addLine({
        product,
        productOption: option,
        quantity: 1,
        price: calculateUnitPrice(option.price, modifiers),
        description: "",
        tagIds: [],
        typeOrderDetail: target.defaultOrderType,
        ...(customizable ? { customization: selection, modifiers } : {}),
      });
    }
    return true;
  };

  return {
    ...summary,
    quickAdd,
    canQuickAdd: (product: Product) =>
      isComboProduct(product)
        ? getQuickCombo(product) !== null
        : getQuickAddOption(product) !== null,
  };
};
