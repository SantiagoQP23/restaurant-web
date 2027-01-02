import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Search } from "lucide-react";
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
import { Input } from "@/shared/components/ui/input";
import type { InventoryItem } from "../models/inventory-item.model";
import { useInventoryItems } from "../hooks/useInventory";
import { ItemFormDialog } from "./item-form-dialog.component";

const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** Pick insumos for a recipe, or create one with the name searched. */
export const RecipeAddItemsDialog = ({
  open,
  inRecipe,
  onOpenChange,
  onAdd,
}: {
  open: boolean;
  inRecipe: Set<string>;
  onOpenChange: (open: boolean) => void;
  onAdd: (items: InventoryItem[]) => void;
}) => {
  const { t } = useTranslation();
  const { supplies } = useInventoryItems();
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [createOpen, setCreateOpen] = useState(false);

  const shown = useMemo(() => {
    const query = normalize(search.trim());
    return (
      supplies
        // A paused insumo can't join a recipe.
        .filter(
          (item) =>
            item.isActive && (!query || normalize(item.name).includes(query)),
        )
        .sort((a, b) => a.name.localeCompare(b.name))
    );
  }, [supplies, search]);

  const close = () => {
    setSelected(new Set());
    setSearch("");
    onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => (value ? onOpenChange(true) : close())}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("inventory.productRecipe.addItems")}</DialogTitle>
          <DialogDescription>
            {t("inventory.productRecipe.unlimitedQuantityHint")}
          </DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            autoFocus
            value={search}
            placeholder={t("inventory.searchPlaceholder")}
            aria-label={t("inventory.searchPlaceholder")}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <div className="max-h-72 divide-y overflow-y-auto rounded-md border">
          {shown.map((item) => {
            const already = inRecipe.has(item.id);
            return (
              <label
                key={item.id}
                className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm has-disabled:cursor-default has-disabled:opacity-50"
              >
                <Checkbox
                  checked={already || selected.has(item.id)}
                  disabled={already}
                  onCheckedChange={() =>
                    setSelected((current) => {
                      const next = new Set(current);
                      if (next.has(item.id)) next.delete(item.id);
                      else next.add(item.id);
                      return next;
                    })
                  }
                />
                <span className="min-w-0 flex-1 truncate">{item.name}</span>
                <span className="text-xs text-muted-foreground">
                  {already
                    ? t("inventory.productRecipe.inRecipe")
                    : item.isUnlimited
                      ? t("inventory.status.unlimited")
                      : t(`inventory.units.${item.unit}`)}
                </span>
              </label>
            );
          })}
          {search.trim().length >= 2 && (
            <button
              type="button"
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm font-medium hover:bg-muted/50"
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="size-4" />
              {t("inventory.productRecipe.createNamed", {
                name: search.trim(),
              })}
            </button>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={close}>
            {t("inventory.cancel")}
          </Button>
          <Button
            disabled={selected.size === 0}
            onClick={() => {
              onAdd(supplies.filter((item) => selected.has(item.id)));
              close();
            }}
          >
            {t("inventory.productRecipe.addSelected", { count: selected.size })}
          </Button>
        </DialogFooter>
        <ItemFormDialog
          open={createOpen}
          initialName={search.trim()}
          onOpenChange={setCreateOpen}
          onCreated={(item) => {
            onAdd([item]);
            close();
          }}
        />
      </DialogContent>
    </Dialog>
  );
};
