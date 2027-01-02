// Web version of fast-serve-app presentation/restaurant-menu/components/unit-split-picker.tsx.
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/lib/utils";
import type { Product } from "@/core/menu/models/product.model";
import {
  groupLabel,
  type ActiveGroup,
} from "@/core/menu/models/customization.model";
import {
  applyToNext,
  canIncrement,
  countPicks,
  fillRest,
  getGroupDefault,
  isUnitShort,
  optionSoldOut,
  optionStockAllows,
  picksIn,
  setPickCount,
  type SplitMode,
  type UnitPicks,
} from "@/core/menu/models/unit-split.model";
import {
  CustomizationPicker,
  PickerHeader,
} from "./customization-picker.component";
import { signedCurrency } from "../models/format";
import { QuantityStepper } from "./quantity-stepper.component";

type Props = {
  product: Product;
  variantId?: number | null;
  mode: Exclude<SplitMode, "none">;
  groups: ActiveGroup[];
  units: UnitPicks;
  onChange: (update: (current: UnitPicks) => UnitPicks) => void;
  blocksWithoutStock: boolean;
};

/** "Sabor · 1 por unidad · 2 de 4" with a `− n +` per option. */
const CountsGroup = ({
  group,
  units,
  onChange,
  blocksWithoutStock,
}: Props & { group: ActiveGroup }) => {
  const { t } = useTranslation();
  const defaultId = getGroupDefault(group, blocksWithoutStock);
  const { byOption, assigned } = countPicks(units, group);
  return (
    <section className="grid gap-1">
      <PickerHeader
        title={groupLabel(group.group)}
        subtitle={t(
          group.min > 0
            ? "menu.customization.perUnitRequired"
            : "menu.customization.perUnitOptional",
          { done: assigned, total: units.length },
        )}
      />
      {group.options.map((option) => {
        const count = byOption.get(option.id) ?? 0;
        const soldOut = optionSoldOut(group, option.id);
        const stockBlocks = (n: number) =>
          blocksWithoutStock && !optionStockAllows(group, option.id, n);
        const incrementDisabled =
          !canIncrement(units, group, option.id, defaultId) ||
          stockBlocks(count + 1);
        const delta = Number(option.priceDelta);
        return (
          <div key={option.id} className="flex items-center gap-3 px-2 py-1">
            <button
              type="button"
              className={cn(
                "flex flex-1 items-center gap-2 text-left text-sm",
                count > 0 && "font-medium",
              )}
              disabled={incrementDisabled}
              title={t("menu.customization.fillRest", { option: option.name })}
              onClick={() =>
                onChange((current) => {
                  const filled = fillRest(current, group, option.id, defaultId);
                  const total =
                    countPicks(filled, group).byOption.get(option.id) ?? 0;
                  return stockBlocks(total) ? current : filled;
                })
              }
            >
              {option.name}
              {soldOut && (
                <Badge variant="neutral">
                  {t("menu.customization.soldOut")}
                </Badge>
              )}
              {delta !== 0 && (
                <span className="font-normal text-muted-foreground">
                  {signedCurrency(delta)}
                </span>
              )}
            </button>
            <QuantityStepper
              size="xs"
              value={count}
              min={0}
              max={units.length}
              incrementDisabled={incrementDisabled}
              label={option.name}
              onChange={(value) =>
                onChange((current) =>
                  setPickCount(current, group, option.id, value, defaultId),
                )
              }
            />
          </div>
        );
      })}
    </section>
  );
};

/** One row per unit; a row opens its own picks. */
const UnitList = ({
  product,
  variantId,
  groups,
  units,
  onChange,
  blocksWithoutStock,
}: Props) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState<number | null>(0);
  const groupIds = new Set(groups.map((group) => group.group.id));
  const ready = units.filter(
    (unit) => !groups.some((group) => isUnitShort(unit, group)),
  ).length;
  const summary = (unit: string[]) => {
    const names = groups
      .map((group) => {
        const ids = new Set(picksIn(unit, group));
        return group.options
          .filter((option) => ids.has(option.id))
          .map((option) => option.name)
          .join(", ");
      })
      .filter(Boolean);
    return names.length ? names.join(" · ") : null;
  };

  return (
    <section className="grid gap-2">
      <PickerHeader
        title={t("menu.customization.byUnitTitle")}
        subtitle={t("menu.customization.byUnitSubtitle", {
          done: ready,
          total: units.length,
        })}
      />
      {units.map((unit, index) => (
        <div key={index} className="rounded-md border">
          <button
            type="button"
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm"
            aria-expanded={open === index}
            onClick={() => setOpen(open === index ? null : index)}
          >
            {open === index ? (
              <ChevronDown className="size-4" />
            ) : (
              <ChevronRight className="size-4" />
            )}
            <span className="font-medium">
              {t("menu.customization.unit", { number: index + 1 })}
            </span>
            <span className="truncate text-muted-foreground">
              {summary(unit) ?? t("menu.customization.notPicked")}
            </span>
          </button>
          {open === index && (
            <div className="grid gap-3 border-t px-3 py-2">
              <CustomizationPicker
                product={product}
                variantId={variantId}
                onlyGroupIds={groupIds}
                hideIngredients
                blocksWithoutStock={blocksWithoutStock}
                selection={{ modifierIds: unit, removedInventoryItemIds: [] }}
                onChange={(update) =>
                  onChange((current) =>
                    current.map((picks, i) =>
                      i === index
                        ? update({
                            modifierIds: picks,
                            removedInventoryItemIds: [],
                          }).modifierIds
                        : picks,
                    ),
                  )
                }
              />
              {index < units.length - 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="justify-self-start"
                  onClick={() =>
                    onChange((current) => applyToNext(current, index))
                  }
                >
                  {t("menu.customization.applyToNext")}
                </Button>
              )}
            </div>
          )}
        </div>
      ))}
    </section>
  );
};

/** The option groups answered per unit (quantity 2 or more). */
export const UnitSplitPicker = (props: Props) =>
  props.mode === "counts" ? (
    <>
      {props.groups.map((group) => (
        <CountsGroup key={group.linkId} group={group} {...props} />
      ))}
    </>
  ) : (
    <UnitList {...props} />
  );
