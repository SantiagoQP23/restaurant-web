import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Switch } from "@/shared/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { formatUnitCost } from "../models/inventory-cost.model";
import {
  InventoryUnit,
  isProductStockItem,
  type InventoryItem,
} from "../models/inventory-item.model";
import {
  useInventoryCategories,
  useInventoryMutations,
  useItemCosts,
} from "../hooks/useInventory";

const NONE = "none";

/**
 * New or edit insumo, same fields and rules as the app's form: starting
 * stock only on create (or when an unlimited item starts being counted);
 * after that stock only moves through adjustments, purchases and counts.
 */
type ItemFormDialogProps = {
  open: boolean;
  item?: InventoryItem | null;
  initialName?: string;
  onOpenChange: (open: boolean) => void;
  onCreated?: (item: InventoryItem) => void;
};

export const ItemFormDialog = (props: ItemFormDialogProps) => (
  <Dialog open={props.open} onOpenChange={props.onOpenChange}>
    {/* The form mounts each time the dialog opens, so it starts from the item. */}
    {props.open && <ItemForm {...props} />}
  </Dialog>
);

const ItemForm = ({
  item,
  initialName,
  onOpenChange,
  onCreated,
}: ItemFormDialogProps) => {
  const { t } = useTranslation();
  const categories = useInventoryCategories();
  const { costs } = useItemCosts();
  const { createItem, updateItem } = useInventoryMutations();
  const isEditing = !!item;

  const [name, setName] = useState(item?.name ?? initialName ?? "");
  const [unit, setUnit] = useState<InventoryUnit>(
    item?.unit ?? InventoryUnit.UNIT,
  );
  const [categoryId, setCategoryId] = useState(item?.category?.id ?? NONE);
  const [quantity, setQuantity] = useState("");
  const [minimum, setMinimum] = useState(
    item?.minimumQuantity ? String(Number(item.minimumQuantity)) : "",
  );
  const [isActive, setIsActive] = useState(item?.isActive ?? true);
  const [isUnlimited, setIsUnlimited] = useState(!!item?.isUnlimited);
  const [submitted, setSubmitted] = useState(false);

  const wasUnlimited = isEditing && !!item?.isUnlimited;
  const startsCounting = wasUnlimited && !isUnlimited;
  const asksForStock = !isUnlimited && (!isEditing || startsCounting);
  const savedCost = item ? costs.get(item.id) : undefined;
  const clearsCost = isEditing && savedCost != null && unit !== item?.unit;
  const nameError = submitted && name.trim().length < 2;
  const pending = createItem.isPending || updateItem.isPending;

  const submit = async () => {
    setSubmitted(true);
    if (name.trim().length < 2) return;
    const payload = {
      name: name.trim(),
      unit,
      minimumQuantity: minimum && !isUnlimited ? Number(minimum) : undefined,
      isActive,
      isUnlimited,
      categoryId: categoryId === NONE ? null : categoryId,
    };
    try {
      if (item) {
        await updateItem.mutateAsync({
          ...payload,
          id: item.id,
          ...(startsCounting && { quantity: quantity ? Number(quantity) : 0 }),
        });
      } else {
        const created = await createItem.mutateAsync({
          ...payload,
          quantity: quantity && !isUnlimited ? Number(quantity) : undefined,
        });
        onCreated?.(created);
      }
      onOpenChange(false);
    } catch {
      // The mutation shows the error; the dialog stays open to retry.
    }
  };

  return (
    <DialogContent className="sm:max-w-md">
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <DialogHeader>
          <DialogTitle>
            {isEditing ? t("inventory.editItem") : t("inventory.createItem")}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {t("inventory.createItem")}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-1.5">
          <Label htmlFor="item-name">{t("inventory.fields.name")}</Label>
          <Input
            id="item-name"
            autoFocus
            value={name}
            placeholder={t("inventory.placeholders.name")}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={nameError}
          />
          {nameError && (
            <p className="text-xs text-red-700">
              {t("inventory.validations.nameMinLength")}
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="grid gap-1.5">
            <Label>{t("inventory.fields.unit")}</Label>
            <Select
              value={unit}
              onValueChange={(value) => setUnit(value as InventoryUnit)}
            >
              <SelectTrigger aria-label={t("inventory.fields.unit")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.values(InventoryUnit).map((value) => (
                  <SelectItem key={value} value={value}>
                    {t(`inventory.units.${value}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label>{t("inventory.fields.category")}</Label>
            <Select value={categoryId} onValueChange={setCategoryId}>
              <SelectTrigger aria-label={t("inventory.fields.category")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>
                  {t("inventory.categories.none")}
                </SelectItem>
                {(categories.data ?? []).map((category) => (
                  <SelectItem key={category.id} value={category.id}>
                    {category.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        {clearsCost && (
          <p className="text-xs text-orange-800">
            {t("inventory.costs.unitChangeClears", {
              cost: formatUnitCost(savedCost!),
              unit: t(`inventory.units.${item!.unit}`, { count: 1 }),
            })}
          </p>
        )}

        {!(item && isProductStockItem(item)) && (
          <div className="flex items-start justify-between gap-4 rounded-md border p-3">
            <div>
              <Label htmlFor="item-unlimited">
                {t("inventory.unlimited.label")}
              </Label>
              <p className="text-xs text-muted-foreground">
                {startsCounting
                  ? t("inventory.unlimited.currentStockHint")
                  : t("inventory.unlimited.hint")}
              </p>
            </div>
            <Switch
              id="item-unlimited"
              checked={isUnlimited}
              onCheckedChange={setIsUnlimited}
            />
          </div>
        )}

        {!isUnlimited && (
          <div className="grid grid-cols-2 gap-3">
            {asksForStock && (
              <div className="grid gap-1.5">
                <Label htmlFor="item-quantity">
                  {startsCounting
                    ? t("inventory.unlimited.currentStock")
                    : t("inventory.fields.quantity")}
                </Label>
                <Input
                  id="item-quantity"
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  value={quantity}
                  placeholder="0"
                  onChange={(event) => setQuantity(event.target.value)}
                />
              </div>
            )}
            <div className="grid gap-1.5">
              <Label htmlFor="item-minimum">
                {t("inventory.fields.minimumQuantity")}
              </Label>
              <Input
                id="item-minimum"
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                value={minimum}
                placeholder="0"
                onChange={(event) => setMinimum(event.target.value)}
              />
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-4">
          <Label htmlFor="item-active">{t("inventory.fields.isActive")}</Label>
          <Switch
            id="item-active"
            checked={isActive}
            onCheckedChange={setIsActive}
          />
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            {t("inventory.cancel")}
          </Button>
          <Button type="submit" disabled={pending}>
            {isEditing ? t("inventory.save") : t("inventory.create")}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
};
