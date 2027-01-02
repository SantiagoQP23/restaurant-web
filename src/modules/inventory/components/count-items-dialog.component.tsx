import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Search } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Chip } from "@/shared/components/ui/chip";
import { Input } from "@/shared/components/ui/input";
import {
  useInventoryCategories,
  useInventoryItems,
} from "../hooks/useInventory";
import { formatQuantity } from "./inventory-format";

const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/**
 * Pick what to count: active items that are counted (never unlimited ones),
 * narrowed by search and category, like the app's picker.
 */
export const CountItemsDialog = ({
  open,
  title,
  confirmLabel,
  exclude,
  pending,
  onOpenChange,
  onConfirm,
}: {
  open: boolean;
  title: string;
  /** Receives the number selected. */
  confirmLabel: (count: number) => string;
  /** Items already in the count. */
  exclude?: Set<string>;
  pending?: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (ids: string[]) => void;
}) => {
  const { t } = useTranslation();
  const { items } = useInventoryItems();
  const categories = useInventoryCategories();
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const countable = useMemo(
    () =>
      items
        .filter((item) => item.isActive && !item.isUnlimited)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [items],
  );
  const shown = useMemo(() => {
    const query = normalize(search.trim());
    return countable.filter(
      (item) =>
        (!categoryId || item.category?.id === categoryId) &&
        (!query || normalize(item.name).includes(query)),
    );
  }, [countable, search, categoryId]);
  const selectable = shown.filter((item) => !exclude?.has(item.id));
  const allSelected =
    selectable.length > 0 && selectable.every((item) => selected.has(item.id));

  const toggle = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!value) setSelected(new Set());
        onOpenChange(value);
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {t("inventoryWeb.countPickHint")}
          </DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            value={search}
            placeholder={t("inventory.searchPlaceholder")}
            aria-label={t("inventory.searchPlaceholder")}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        {(categories.data ?? []).length > 0 && (
          <div className="flex flex-wrap gap-2">
            <Chip
              selected={categoryId === null}
              onClick={() => setCategoryId(null)}
            >
              {t("inventory.categories.all")}
            </Chip>
            {(categories.data ?? []).map((category) => (
              <Chip
                key={category.id}
                selected={categoryId === category.id}
                onClick={() => setCategoryId(category.id)}
              >
                {category.name}
              </Chip>
            ))}
          </div>
        )}
        <div className="flex justify-end">
          <Button
            variant="ghost"
            size="sm"
            disabled={selectable.length === 0}
            onClick={() =>
              setSelected((current) => {
                const next = new Set(current);
                for (const item of selectable) {
                  if (allSelected) next.delete(item.id);
                  else next.add(item.id);
                }
                return next;
              })
            }
          >
            {allSelected
              ? t("inventory.counts.unselectAll")
              : t("inventory.counts.selectAll")}
          </Button>
        </div>
        <div className="max-h-72 divide-y overflow-y-auto rounded-md border">
          {shown.length === 0 && (
            <p className="p-4 text-sm text-muted-foreground">
              {t("inventory.counts.noItems")}
            </p>
          )}
          {shown.map((item) => {
            const already = exclude?.has(item.id);
            return (
              <label
                key={item.id}
                className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm has-disabled:cursor-default has-disabled:opacity-50"
              >
                <Checkbox
                  checked={already || selected.has(item.id)}
                  disabled={already}
                  onCheckedChange={() => toggle(item.id)}
                />
                <span className="min-w-0 flex-1 truncate">{item.name}</span>
                <span className="text-muted-foreground tabular-nums">
                  {already
                    ? t("inventory.counts.alreadyInCount")
                    : formatQuantity(t, item.quantity, item.unit)}
                </span>
              </label>
            );
          })}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("inventory.cancel")}
          </Button>
          <Button
            disabled={selected.size === 0 || pending}
            onClick={() => onConfirm([...selected])}
          >
            {confirmLabel(selected.size)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
