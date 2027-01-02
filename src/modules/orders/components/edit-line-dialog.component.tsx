import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/shared/components/ui/button";
import { Chip } from "@/shared/components/ui/chip";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { cn, formatCurrency } from "@/shared/lib/utils";
import type { Product } from "@/core/menu/models/product.model";
import {
  getProductOptionAvailableQuantity,
  type ProductOption,
} from "@/core/menu/models/product-optionl.model";
import {
  addMissingDefaults,
  buildModifierRows,
  calculateUnitPrice,
  customizationKey,
  fitSelectionToVariant,
  getActiveGroups,
  getSelectionProblem,
  hasCustomization,
  selectionFromRows,
  toCustomizationPayload,
  type CustomizationSelection,
} from "@/core/menu/models/customization.model";
import { OrderType } from "@/core/orders/enums/order-type.enum";
import {
  OrderDetailStatus,
  canChangeVariant,
  type OrderDetail,
} from "@/core/orders/models/order-detail.model";
import type { UpdateOrderDetailDto } from "@/core/orders/dto/update-order.dto";
import { QuantityStepper } from "@/modules/pos/components/quantity-stepper.component";
import { CustomizationPicker } from "@/modules/pos/components/customization-picker.component";

const MAX_QUANTITY = 20;

interface FormProps {
  orderId: string;
  detail: OrderDetail;
  /** The product as the menu has it now (variants, option groups). */
  product: Product;
  blocksWithoutStock: boolean;
  canChangePrice: boolean;
  onCancel: () => void;
  /** `decreased` says the quantity went down (may need a code). */
  onSave: (payload: UpdateOrderDetailDto, decreased: boolean) => void;
}

/** The app's "Editar producto" screen for an item already on the order. */
const EditLineForm = ({
  orderId,
  detail,
  product,
  blocksWithoutStock,
  canChangePrice,
  onCancel,
  onSave,
}: FormProps) => {
  const { t } = useTranslation();
  const [qtyDelivered, setQtyDelivered] = useState(detail.qtyDelivered ?? 0);
  // Delivered units, and units already on a bill, can't be taken off.
  const minQuantity = Math.max(1, qtyDelivered, detail.qtyPaid ?? 0);
  const [counter, setCounter] = useState(detail.quantity);
  const [typeOrderDetail, setTypeOrderDetail] = useState(
    detail.typeOrderDetail ?? OrderType.IN_PLACE,
  );
  const [notes, setNotes] = useState(detail.description || "");
  const activeOptions = (product.options ?? []).filter((o) => o.isActive);
  const [selectedOption, setSelectedOption] = useState<ProductOption | null>(
    () =>
      activeOptions.find((o) => o.id === detail.productOption?.id) ??
      detail.productOption ??
      null,
  );
  const [price, setPrice] = useState(String(detail.price ?? ""));
  const [selection, setSelection] = useState<CustomizationSelection>(() =>
    selectionFromRows(detail.modifiers),
  );
  // A price that isn't the variant plus its picks was typed by hand; it stays.
  const [priceTyped, setPriceTyped] = useState(
    () =>
      calculateUnitPrice(
        detail.basePrice ?? detail.productOption?.price ?? detail.price,
        detail.modifiers,
      ) !== Number(detail.price),
  );

  // The waiter only says how many went out; the status follows.
  const status =
    qtyDelivered >= counter
      ? OrderDetailStatus.DELIVERED
      : detail.status === OrderDetailStatus.DELIVERED
        ? OrderDetailStatus.PENDING
        : detail.status;

  // The kitchen hasn't touched it: the picks can still change.
  const canCustomize =
    detail.status === OrderDetailStatus.PENDING &&
    (detail.qtyDelivered ?? 0) === 0 &&
    (detail.qtyPaid ?? 0) === 0 &&
    hasCustomization(product);
  const variantId = selectedOption?.id;
  const modifierRows = canCustomize
    ? buildModifierRows(product, selection, variantId)
    : (detail.modifiers ?? []);
  const customizationChanged =
    canCustomize &&
    customizationKey(modifierRows) !== customizationKey(detail.modifiers);
  const selectionProblem = canCustomize
    ? getSelectionProblem(product, selection, variantId)
    : null;

  const parsedPrice = parseFloat(price);
  const isPriceValid = Number.isFinite(parsedPrice) && parsedPrice >= 0;
  const calculatedPrice = calculateUnitPrice(
    selectedOption?.price ?? detail.price ?? 0,
    modifierRows,
  );
  const effectivePrice =
    priceTyped && isPriceValid
      ? parsedPrice
      : canCustomize
        ? calculatedPrice
        : isPriceValid
          ? parsedPrice
          : (selectedOption?.price ?? detail.price ?? 0);

  // Units of this line already came out of stock when it was ordered.
  const available = selectedOption
    ? getProductOptionAvailableQuantity(selectedOption)
    : null;
  const stockLeft =
    available === null
      ? null
      : selectedOption?.id === detail.productOption?.id
        ? Math.max(available, 0) + detail.quantity
        : Math.max(available, 0);
  const atStockLimit =
    blocksWithoutStock && stockLeft !== null && counter >= stockLeft;

  const changeOption = (option: ProductOption) => {
    if (!isPriceValid || parsedPrice === selectedOption?.price)
      setPrice(String(option.price));
    if (canCustomize) {
      const fitted = fitSelectionToVariant(product, selection, option.id);
      const seen = new Set(
        getActiveGroups(product, selectedOption?.id).map((g) => g.group.id),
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
      if (fitted.dropped.length)
        toast(
          t("menu.customization.droppedForVariant", {
            names: fitted.dropped.join(", "),
            variant: option.name,
          }),
        );
    }
    setSelectedOption(option);
  };

  const isDirty =
    counter !== detail.quantity ||
    qtyDelivered !== detail.qtyDelivered ||
    notes !== (detail.description || "") ||
    customizationChanged ||
    effectivePrice !== Number(detail.price) ||
    typeOrderDetail !== detail.typeOrderDetail ||
    (selectedOption?.id ?? null) !== (detail.productOption?.id ?? null);

  const save = () => {
    const payload: UpdateOrderDetailDto = {
      id: detail.id,
      orderId,
      quantity: counter,
      qtyDelivered,
      description: notes,
      price: effectivePrice,
      tagIds: detail.tags?.map((tag) => tag.id) ?? [],
      productOptionId: selectedOption?.id,
      ...((customizationChanged ||
        (canCustomize && selectedOption?.id !== detail.productOption?.id)) && {
        customization: toCustomizationPayload(
          selection,
          modifierRows,
          priceTyped && isPriceValid,
        ),
      }),
      ...(status !== detail.status && { status }),
      ...(typeOrderDetail !== detail.typeOrderDetail && { typeOrderDetail }),
    };
    onSave(payload, counter < detail.quantity);
  };

  const floorReason =
    counter === minQuantity && minQuantity > 1
      ? (detail.qtyPaid ?? 0) >= minQuantity
        ? t("orders.edit.quantityFloorBilled", { count: minQuantity })
        : t("orders.edit.quantityFloorDelivered", { count: minQuantity })
      : null;

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {product.name}
          {activeOptions.length > 1 && selectedOption
            ? ` · ${selectedOption.name}`
            : ""}
        </DialogTitle>
        <DialogDescription>{formatCurrency(effectivePrice)}</DialogDescription>
      </DialogHeader>
      <div className="grid max-h-[65vh] gap-5 overflow-y-auto pr-1">
        {activeOptions.length > 1 && canChangeVariant(detail) && (
          <section className="grid gap-2">
            <Label>{t("orders.detailActions.changeVariant")}</Label>
            <div className="grid grid-cols-2 gap-2">
              {activeOptions.map((option) => {
                const selected = option.id === selectedOption?.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => changeOption(option)}
                    className={cn(
                      "flex justify-between gap-2 rounded-md border px-3 py-2 text-left text-sm font-medium",
                      selected
                        ? "border-foreground bg-muted/60 ring-1 ring-foreground"
                        : "hover:bg-muted/40",
                    )}
                  >
                    {option.name}
                    <span className="tabular-nums">
                      {formatCurrency(option.price)}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}
        {canCustomize && (
          <CustomizationPicker
            product={product}
            variantId={variantId}
            selection={selection}
            onChange={setSelection}
            blocksWithoutStock={blocksWithoutStock}
          />
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label>{t("menu.product.quantity")}</Label>
            <QuantityStepper
              value={counter}
              min={minQuantity}
              max={MAX_QUANTITY}
              incrementDisabled={atStockLimit}
              label={t("menu.product.quantity")}
              onChange={(value) => {
                setCounter(value);
                if (qtyDelivered > value) setQtyDelivered(value);
              }}
            />
            {floorReason && (
              <p className="text-xs text-muted-foreground">{floorReason}</p>
            )}
          </div>
          <div className="grid gap-2">
            <Label>{t("orders.edit.delivered")}</Label>
            <QuantityStepper
              value={qtyDelivered}
              min={0}
              max={counter}
              label={t("orders.edit.delivered")}
              onChange={setQtyDelivered}
            />
          </div>
        </div>
        <div className="grid gap-2">
          <Label>{t("orders.newOrder.orderType")}</Label>
          <div className="flex gap-2">
            {[OrderType.IN_PLACE, OrderType.TAKE_AWAY].map((type) => (
              <Chip
                key={type}
                selected={typeOrderDetail === type}
                onClick={() => setTypeOrderDetail(type)}
              >
                {type === OrderType.IN_PLACE
                  ? t("appCommon.orderType.inPlace")
                  : t("appCommon.orderType.takeAway")}
              </Chip>
            ))}
          </div>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="edit-line-note">{t("menu.product.note")}</Label>
          <Input
            id="edit-line-note"
            value={notes}
            placeholder={t("orders.newOrder.notesPlaceholder")}
            onChange={(event) => setNotes(event.target.value)}
          />
        </div>
        {canChangePrice && (
          <div className="grid gap-2">
            <Label htmlFor="edit-line-price">
              {t("orders.detailActions.customPrice")}
            </Label>
            <Input
              id="edit-line-price"
              type="number"
              min={0}
              step="0.01"
              value={price}
              aria-invalid={!isPriceValid}
              onChange={(event) => {
                setPrice(event.target.value);
                setPriceTyped(event.target.value !== "");
              }}
            />
            <p className="text-xs text-muted-foreground">
              {isPriceValid
                ? t("orders.edit.menuPrice", {
                    price: formatCurrency(calculatedPrice),
                  })
                : t("orders.edit.invalidPrice")}
            </p>
          </div>
        )}
      </div>
      <DialogFooter className="items-center sm:justify-between">
        <span className="text-lg font-semibold tabular-nums">
          {formatCurrency(counter * effectivePrice)}
        </span>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={onCancel}>
            {t("appCommon.actions.cancel")}
          </Button>
          <Button
            type="button"
            disabled={!isDirty || !!selectionProblem || !isPriceValid}
            onClick={save}
          >
            {t("orders.edit.saveChanges")}
          </Button>
        </div>
      </DialogFooter>
    </>
  );
};

export const EditLineDialog = (
  props: Omit<FormProps, "detail" | "product" | "onCancel"> & {
    detail: OrderDetail | null;
    product: Product | null;
    onClose: () => void;
  },
) => {
  const { detail, product, onClose } = props;
  return (
    <Dialog open={!!detail && !!product} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        {detail && product && (
          <EditLineForm
            key={detail.id}
            {...props}
            detail={detail}
            product={product}
            onCancel={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};
