// Web version of fast-serve-app presentation/restaurant-menu/components/combo-order-screen.tsx:
// one section per part, fixed parts as a line and choices with a `− n +`
// per product, each pick's own options, then quantity, note and type.
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { AlertCircle, SlidersHorizontal } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Chip } from "@/shared/components/ui/chip";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { cn, formatCurrency } from "@/shared/lib/utils";
import { ProductStatus, type Product } from "@/core/menu/models/product.model";
import {
  buildComboPicks,
  buildComboRows,
  calculateComboPrice,
  countPicked,
  countsFromPicks,
  getComboPartProblem,
  getComboParts,
  getComboPickProblem,
  getDefaultComboCounts,
  isFixedPart,
  pickKey,
  resolveComboItems,
  selectionsFromPicks,
  type ComboCounts,
  type ComboPart,
  type ComboSelections,
  type ResolvedComboItem,
} from "@/core/menu/models/combo.model";
import {
  formatModifierLines,
  getDefaultSelection,
  getSelectionProblem,
  hasCustomization,
} from "@/core/menu/models/customization.model";
import { OrderType } from "@/core/orders/enums/order-type.enum";
import type { NewOrderDetail } from "@/core/orders/dto/new-order-detail.dto";
import type { CartTarget } from "../models/cart-target";
import {
  CustomizationPicker,
  PickerHeader,
} from "./customization-picker.component";
import { signedCurrency } from "../models/format";
import { QuantityStepper } from "./quantity-stepper.component";

const MAX_QUANTITY = 20;

const ComboForm = ({
  product,
  line,
  target,
  menuProducts,
  blocksWithoutStock,
  onDone,
}: {
  product: Product;
  line: NewOrderDetail | null;
  target: CartTarget;
  menuProducts: Product[];
  blocksWithoutStock: boolean;
  onDone: () => void;
}) => {
  const { t } = useTranslation();
  const parts = useMemo(() => getComboParts(product), [product]);
  const option =
    product.options.find((o) => o.isActive && o.isDefault) ??
    product.options.find((o) => o.isActive) ??
    product.options[0];
  const [counts, setCounts] = useState<ComboCounts>(() =>
    line?.combo
      ? countsFromPicks(line.combo.picks)
      : getDefaultComboCounts(parts, menuProducts, blocksWithoutStock),
  );
  const [selections, setSelections] = useState<ComboSelections>(() =>
    line?.combo ? selectionsFromPicks(line.combo.picks) : {},
  );
  const [quantity, setQuantity] = useState(line?.quantity ?? 1);
  const [notes, setNotes] = useState(line?.description ?? "");
  const [typeOrderDetail, setTypeOrderDetail] = useState<OrderType>(
    line?.typeOrderDetail ?? target.defaultOrderType,
  );
  const [openPick, setOpenPick] = useState<string | null>(null);

  const picks = buildComboPicks(
    parts,
    counts,
    selections,
    menuProducts,
    blocksWithoutStock,
  );
  const partProblem = getComboPartProblem(parts, counts);
  const pickProblem = getComboPickProblem(picks, menuProducts);
  const unavailablePick = parts.some((part) =>
    resolveComboItems(part, menuProducts, blocksWithoutStock).some(
      (entry) =>
        !entry.available && (counts[part.id]?.[entry.option.id] ?? 0) > 0,
    ),
  );
  const isUnavailable =
    product.status !== ProductStatus.AVAILABLE || !option || !parts.length;
  const price = option ? calculateComboPrice(option.price, parts, picks) : 0;

  const setCount = (part: ComboPart, optionId: number, value: number) =>
    setCounts((current) => ({
      ...current,
      [part.id]: { ...(current[part.id] ?? {}), [optionId]: value },
    }));
  const fillRest = (part: ComboPart, optionId: number) => {
    const missing = part.quantity - countPicked(counts, part.id);
    if (missing > 0)
      setCount(part, optionId, (counts[part.id]?.[optionId] ?? 0) + missing);
  };
  const selectionOf = (partId: string, item: Product, optionId: number) =>
    selections[pickKey(partId, optionId)] ??
    getDefaultSelection(item, optionId, blocksWithoutStock);

  const problemText = partProblem
    ? t("menu.combo.completePart", {
        part: partProblem.part.name || t("menu.combo.includes"),
        picked: partProblem.picked,
        total: partProblem.part.quantity,
      })
    : pickProblem
      ? t("menu.combo.customizeToContinue", {
          product: pickProblem.product.name,
          group: pickProblem.problem.groupName,
        })
      : unavailablePick
        ? t("menu.combo.unavailablePick")
        : null;

  const submit = () => {
    if (problemText) return toast.error(problemText);
    if (!option) return;
    const newLine = {
      product,
      productOption: option,
      quantity,
      price,
      description: notes.trim(),
      tagIds: [],
      typeOrderDetail,
      modifiers: buildComboRows(parts, picks, menuProducts),
      combo: { picks },
    };
    if (line?.id) target.updateLine({ ...newLine, id: line.id });
    else target.addLine(newLine);
    onDone();
  };

  const customize = (part: ComboPart, entry: ResolvedComboItem) => {
    if (!hasCustomization(entry.product)) return null;
    const key = pickKey(part.id, entry.option.id);
    const pick = picks.find(
      (p) => p.partId === part.id && p.productOptionId === entry.option.id,
    );
    const summary = pick?.modifiers?.length
      ? formatModifierLines(pick.modifiers, {
          without: t("menu.customization.without"),
        }).join(" · ")
      : null;
    const selection = selectionOf(part.id, entry.product, entry.option.id);
    const missing = getSelectionProblem(
      entry.product,
      selection,
      entry.option.id,
    );
    return (
      <div className="pl-2">
        <button
          type="button"
          className={cn(
            "flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground",
            missing && "font-semibold text-foreground",
          )}
          aria-expanded={openPick === key}
          onClick={() => setOpenPick(openPick === key ? null : key)}
        >
          {missing ? (
            <AlertCircle className="size-3.5" />
          ) : (
            <SlidersHorizontal className="size-3.5" />
          )}
          {missing
            ? t("menu.customization.pickToContinue", {
                count: missing.min,
                group: missing.groupName,
              })
            : (summary ?? t("menu.combo.customize"))}
        </button>
        {openPick === key && (
          <div className="mt-2 grid gap-3 rounded-md border p-3">
            <CustomizationPicker
              product={entry.product}
              variantId={entry.option.id}
              selection={selection}
              blocksWithoutStock={blocksWithoutStock}
              onChange={(update) =>
                setSelections((current) => ({
                  ...current,
                  [key]: update(current[key] ?? selection),
                }))
              }
            />
          </div>
        )}
      </div>
    );
  };

  return (
    <form
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      {product.status !== ProductStatus.AVAILABLE && (
        <Badge variant="warning">
          {t(`menu.product.status.${product.status}`)}
        </Badge>
      )}
      {parts
        .filter((part) => !isFixedPart(part))
        .map((part) => {
          const items = resolveComboItems(
            part,
            menuProducts,
            blocksWithoutStock,
          );
          const picked = countPicked(counts, part.id);
          return (
            <section key={part.id} className="grid gap-1">
              <PickerHeader
                title={t("menu.combo.choiceTitle", {
                  part: part.name || t("menu.combo.choice"),
                  count: part.quantity,
                })}
                subtitle={t("menu.combo.pickedOf", {
                  picked,
                  total: part.quantity,
                })}
              />
              {items.map((entry) => {
                const count = counts[part.id]?.[entry.option.id] ?? 0;
                const delta = Number(entry.item.priceDelta);
                const incrementDisabled =
                  picked >= part.quantity || !entry.available;
                return (
                  <div key={entry.option.id} className="grid gap-1 py-1">
                    <div className="flex items-center gap-3 px-2">
                      <button
                        type="button"
                        className={cn(
                          "flex flex-1 items-center gap-2 text-left text-sm",
                          count > 0 && "font-medium",
                        )}
                        disabled={incrementDisabled}
                        onClick={() => fillRest(part, entry.option.id)}
                      >
                        {entry.label}
                        {!entry.available && (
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
                        max={part.quantity}
                        incrementDisabled={incrementDisabled}
                        label={entry.label}
                        onChange={(value) =>
                          setCount(part, entry.option.id, value)
                        }
                      />
                    </div>
                    {count > 0 && customize(part, entry)}
                  </div>
                );
              })}
            </section>
          );
        })}
      {parts.some(isFixedPart) && (
        <section className="grid gap-1">
          <PickerHeader title={t("menu.combo.includes")} />
          {parts.filter(isFixedPart).map((part) => {
            const [entry] = resolveComboItems(
              part,
              menuProducts,
              blocksWithoutStock,
            );
            if (!entry)
              return (
                <p key={part.id} className="text-sm text-muted-foreground">
                  {t("menu.combo.missingProduct")}
                </p>
              );
            return (
              <div key={part.id} className="grid gap-1 py-1">
                <div className="flex items-center gap-2 px-2 text-sm">
                  {`${part.quantity} × ${entry.label}`}
                  {!entry.available && (
                    <Badge variant="neutral">
                      {t("menu.customization.soldOut")}
                    </Badge>
                  )}
                </div>
                {customize(part, entry)}
              </div>
            );
          })}
        </section>
      )}
      {line?.id && quantity > 1 && (
        <p className="text-xs text-muted-foreground">
          {t("menu.combo.samePicksForAll", { count: quantity })}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label>{t("menu.product.quantity")}</Label>
          <QuantityStepper
            value={quantity}
            max={MAX_QUANTITY}
            onChange={setQuantity}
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
        <Label htmlFor="combo-note">{t("menu.product.note")}</Label>
        <Input
          id="combo-note"
          value={notes}
          placeholder={t("orders.newOrder.notesPlaceholder")}
          onChange={(event) => setNotes(event.target.value)}
        />
      </div>
      <DialogFooter className="items-center sm:justify-between">
        <span className="text-lg font-semibold tabular-nums">
          {formatCurrency(price * quantity)}
        </span>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={onDone}>
            {t("appCommon.actions.cancel")}
          </Button>
          <Button
            type="submit"
            disabled={isUnavailable}
            aria-disabled={!!problemText}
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

/** A combo picked from the menu, or a combo line being edited. */
export const ComboDialog = ({
  product,
  line,
  target,
  menuProducts,
  blocksWithoutStock,
  onClose,
}: {
  product: Product | null;
  line: NewOrderDetail | null;
  target: CartTarget;
  menuProducts: Product[];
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
              <div className="flex items-center gap-2">
                <DialogTitle>{product.name}</DialogTitle>
                <Badge variant="neutral">{t("menu.combo.label")}</Badge>
              </div>
              <DialogDescription>
                {product.description || product.category?.name}
              </DialogDescription>
            </DialogHeader>
            <ComboForm
              key={`${product.id}-${line?.id ?? "new"}`}
              product={product}
              line={line}
              target={target}
              menuProducts={menuProducts}
              blocksWithoutStock={blocksWithoutStock}
              onDone={onClose}
            />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
