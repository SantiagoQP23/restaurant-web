// Web version of fast-serve-app presentation/restaurant-menu/components/customization-picker.tsx.
import { useTranslation } from "react-i18next";
import { Check } from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Chip } from "@/shared/components/ui/chip";
import { cn } from "@/shared/lib/utils";
import { groupSubtitle, signedCurrency } from "../models/format";
import type { Product } from "@/core/menu/models/product.model";
import {
  getActiveGroups,
  getRemovableIngredients,
  groupLabel,
  isModifierOutOfStock,
  toggleIngredient,
  toggleModifier,
  type CustomizationSelection,
  type ModifierOption,
} from "@/core/menu/models/customization.model";

export const PickerHeader = ({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) => (
  <div>
    <h3 className="font-medium">{title}</h3>
    {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
  </div>
);

/** One option of a group: radio when the group takes one, checkbox otherwise. */
export const ModifierOptionRow = ({
  option,
  single,
  selected,
  soldOut,
  disabled,
  onClick,
}: {
  option: ModifierOption;
  single: boolean;
  selected: boolean;
  soldOut: boolean;
  disabled: boolean;
  onClick: () => void;
}) => {
  const { t } = useTranslation();
  const delta = Number(option.priceDelta);
  return (
    <button
      type="button"
      role={single ? "radio" : "checkbox"}
      aria-checked={selected}
      disabled={disabled}
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted/50 disabled:cursor-not-allowed disabled:opacity-50"
    >
      <span
        className={cn(
          "flex size-4 shrink-0 items-center justify-center border border-foreground",
          single ? "rounded-full" : "rounded-sm",
          selected && "bg-foreground text-background",
        )}
      >
        {selected &&
          (single ? (
            <span className="size-1.5 rounded-full bg-background" />
          ) : (
            <Check className="size-3" />
          ))}
      </span>
      <span className={cn("flex-1", selected && "font-medium")}>
        {option.name}
      </span>
      {soldOut && (
        <Badge variant="neutral">{t("menu.customization.soldOut")}</Badge>
      )}
      {delta !== 0 && (
        <span className="text-muted-foreground tabular-nums">
          {signedCurrency(delta)}
        </span>
      )}
    </button>
  );
};

/**
 * The variant's removable recipe ingredients (click to take one off) and the
 * product's groups of options (radio for "elige 1", checkboxes otherwise).
 */
export const CustomizationPicker = ({
  product,
  variantId,
  selection,
  onChange,
  blocksWithoutStock,
  excludeGroupIds,
  onlyGroupIds,
  hideIngredients = false,
  sharedNote,
}: {
  product: Product;
  variantId?: number | null;
  selection: CustomizationSelection;
  onChange: (
    update: (current: CustomizationSelection) => CustomizationSelection,
  ) => void;
  blocksWithoutStock: boolean;
  excludeGroupIds?: Set<string>;
  onlyGroupIds?: Set<string>;
  hideIngredients?: boolean;
  sharedNote?: string;
}) => {
  const { t } = useTranslation();
  const groups = getActiveGroups(product, variantId).filter(
    (group) =>
      !excludeGroupIds?.has(group.group.id) &&
      (!onlyGroupIds || onlyGroupIds.has(group.group.id)),
  );
  const ingredients = hideIngredients
    ? []
    : getRemovableIngredients(product, variantId);
  const withNote = (subtitle: string) =>
    sharedNote ? `${subtitle} · ${sharedNote}` : subtitle;

  return (
    <>
      {ingredients.length > 0 && (
        <section className="grid gap-2">
          <PickerHeader
            title={t("menu.customization.includes")}
            subtitle={withNote(t("posWeb.clickToRemove"))}
          />
          <div className="flex flex-wrap gap-2">
            {ingredients.map((ingredient) => {
              const removed = (
                selection.removedInventoryItemIds ?? []
              ).includes(ingredient.inventoryItemId);
              const delta = ingredient.removalPriceDelta;
              return (
                <Chip
                  key={ingredient.inventoryItemId}
                  selected={!removed}
                  onClick={() =>
                    onChange((current) =>
                      toggleIngredient(current, ingredient.inventoryItemId),
                    )
                  }
                >
                  {removed
                    ? `${t("menu.customization.without")} ${ingredient.name}${delta ? ` (${signedCurrency(delta)})` : ""}`
                    : ingredient.name}
                </Chip>
              );
            })}
          </div>
        </section>
      )}
      {groups.map((group) => {
        const single = group.max === 1;
        const picked = group.options.filter((option) =>
          selection.modifierIds.includes(option.id),
        );
        const full = group.max !== null && picked.length >= group.max;
        return (
          <section
            key={group.linkId}
            className="grid gap-1"
            aria-label={groupLabel(group.group)}
          >
            <PickerHeader
              title={groupLabel(group.group)}
              subtitle={withNote(groupSubtitle(t, group))}
            />
            <div
              role={single ? "radiogroup" : "group"}
              aria-label={groupLabel(group.group)}
            >
              {group.options.map((option) => {
                const selected = selection.modifierIds.includes(option.id);
                const soldOut = isModifierOutOfStock(option);
                return (
                  <ModifierOptionRow
                    key={option.id}
                    option={option}
                    single={single}
                    selected={selected}
                    soldOut={soldOut}
                    disabled={
                      (!selected && blocksWithoutStock && soldOut) ||
                      (!selected && !single && full)
                    }
                    onClick={() =>
                      onChange((current) =>
                        toggleModifier(current, group, option.id),
                      )
                    }
                  />
                );
              })}
            </div>
          </section>
        );
      })}
    </>
  );
};
