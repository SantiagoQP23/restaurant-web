import type { TFunction } from "i18next";
import { formatCurrency } from "@/shared/lib/utils";
import type { ActiveGroup } from "@/core/menu/models/customization.model";

export const signedCurrency = (value: number) =>
  `${value < 0 ? "−" : "+"}${formatCurrency(Math.abs(value))}`;

export const groupSubtitle = (t: TFunction, group: ActiveGroup) => {
  if (group.min > 0) {
    if (group.max === null)
      return t("menu.customization.requiredAtLeast", { count: group.min });
    return group.max !== group.min
      ? t("menu.customization.requiredRange", {
          min: group.min,
          max: group.max,
        })
      : t("menu.customization.required", { count: group.min });
  }
  return group.max !== null
    ? t("menu.customization.optionalUpTo", { count: group.max })
    : t("menu.customization.optional");
};
