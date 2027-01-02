import type { TFunction } from "i18next";
import type { InventoryUnit } from "../models/inventory-item.model";

/** 2.5 → "2.5", 3 → "3": stock reads like the app. */
export const formatAmount = (value: number | string | null | undefined) =>
  Number(Number(value ?? 0).toFixed(2)).toString();

/** "3 unidades", "2.5 kg", like the app's quantityWithUnit. */
export const formatQuantity = (
  t: TFunction,
  quantity: number | string | null | undefined,
  unit: InventoryUnit | string,
) => {
  const value = Number(quantity ?? 0);
  return t("inventory.quantityWithUnit", {
    quantity: formatAmount(value),
    unit: t(`inventory.units.${unit}`, { count: value }),
  });
};
