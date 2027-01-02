import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, Pencil, Trash2, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/components/ui/alert-dialog";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Switch } from "@/shared/components/ui/switch";
import type { InventoryItemCategory } from "../models/inventory-item-category.model";
import {
  useInventoryCategories,
  useInventoryItems,
  useInventoryMutations,
} from "../hooks/useInventory";

/** Gestionar categorías: create, rename, pause and delete, in one dialog. */
export const CategoriesDialog = ({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { t } = useTranslation();
  const categories = useInventoryCategories();
  const { supplies } = useInventoryItems();
  const { createCategory, updateCategory, removeCategory } =
    useInventoryMutations();
  const [newName, setNewName] = useState("");
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(
    null,
  );
  const [toDelete, setToDelete] = useState<InventoryItemCategory | null>(null);

  const countFor = (id: string) =>
    supplies.filter((item) => item.category?.id === id).length;

  const create = async () => {
    if (newName.trim().length < 2) return;
    try {
      await createCategory.mutateAsync(newName.trim());
      setNewName("");
    } catch {
      // toast already shown
    }
  };

  const rename = async () => {
    if (!editing || editing.name.trim().length < 2) return;
    try {
      await updateCategory.mutateAsync({
        id: editing.id,
        name: editing.name.trim(),
      });
      setEditing(null);
    } catch {
      // toast already shown
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {t("inventory.categories.manageCategories")}
          </DialogTitle>
          <DialogDescription>
            {t("inventory.categories.emptyDescription")}
          </DialogDescription>
        </DialogHeader>

        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            create();
          }}
        >
          <Input
            value={newName}
            placeholder={t("inventory.categories.placeholders.name")}
            aria-label={t("inventory.categories.createCategory")}
            onChange={(event) => setNewName(event.target.value)}
          />
          <Button
            type="submit"
            disabled={newName.trim().length < 2 || createCategory.isPending}
          >
            {t("inventory.categories.createCategory")}
          </Button>
        </form>

        <div className="max-h-80 divide-y overflow-y-auto rounded-md border">
          {(categories.data ?? []).length === 0 && (
            <p className="p-4 text-sm text-muted-foreground">
              {t("inventory.categories.empty")}
            </p>
          )}
          {(categories.data ?? []).map((category) => (
            <div
              key={category.id}
              className="flex items-center gap-2 px-3 py-2"
            >
              {editing?.id === category.id ? (
                <form
                  className="flex flex-1 items-center gap-1"
                  onSubmit={(event) => {
                    event.preventDefault();
                    rename();
                  }}
                >
                  <Input
                    autoFocus
                    value={editing.name}
                    aria-label={t("inventory.categories.editCategory")}
                    onChange={(event) =>
                      setEditing({ id: category.id, name: event.target.value })
                    }
                  />
                  <Button
                    type="submit"
                    size="icon-sm"
                    variant="ghost"
                    aria-label={t("inventory.save")}
                  >
                    <Check />
                  </Button>
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    aria-label={t("inventory.cancel")}
                    onClick={() => setEditing(null)}
                  >
                    <X />
                  </Button>
                </form>
              ) : (
                <>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">
                      {category.name}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {t("inventory.categories.itemCount", {
                        count: countFor(category.id),
                      })}
                    </div>
                  </div>
                  <Switch
                    checked={category.isActive}
                    aria-label={t("inventory.fields.isActive")}
                    onCheckedChange={(isActive) =>
                      updateCategory.mutate({ id: category.id, isActive })
                    }
                  />
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={t("inventory.categories.editCategory")}
                    onClick={() =>
                      setEditing({ id: category.id, name: category.name })
                    }
                  >
                    <Pencil />
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={t("inventory.categories.deleteCategory")}
                    onClick={() => setToDelete(category)}
                  >
                    <Trash2 />
                  </Button>
                </>
              )}
            </div>
          ))}
        </div>

        <AlertDialog
          open={!!toDelete}
          onOpenChange={(value) => !value && setToDelete(null)}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {t("inventory.categories.deleteTitle")}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {t("inventory.categories.deleteMessage")}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("inventory.cancel")}</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={() => toDelete && removeCategory.mutate(toDelete.id)}
              >
                {t("inventory.delete")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DialogContent>
    </Dialog>
  );
};
