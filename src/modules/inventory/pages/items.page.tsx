import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ColumnDef } from "@tanstack/react-table";
import { FolderCog, Plus, Search, Trash2, FolderInput } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Chip } from "@/shared/components/ui/chip";
import { Checkbox } from "@/shared/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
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
import { DataTable } from "@/shared/components/data-table.component";
import { useIsAdmin } from "@/modules/auth/hooks/useIsAdmin";
import { formatUnitCost } from "../models/inventory-cost.model";
import {
  getInventoryStockStatus,
  type InventoryItem,
  type InventoryStockStatus,
} from "../models/inventory-item.model";
import {
  useInventoryCategories,
  useInventoryItems,
  useInventoryMutations,
  useItemCosts,
} from "../hooks/useInventory";
import { StockStatusBadge } from "../components/stock-status-badge.component";
import { ItemFormDialog } from "../components/item-form-dialog.component";
import { CategoriesDialog } from "../components/categories-dialog.component";
import { ItemDetailSheet } from "../components/item-detail-sheet.component";
import { formatQuantity } from "../components/inventory-format";

const ALL = "all";
const NONE = "none";
const STATUSES: Exclude<InventoryStockStatus, "inactive">[] = [
  "critical",
  "low",
  "optimal",
  "noMinimum",
  "unlimited",
];
// Worst first when sorting by status.
const STATUS_ORDER: Record<InventoryStockStatus, number> = {
  critical: 0,
  low: 1,
  optimal: 2,
  noMinimum: 3,
  unlimited: 4,
  inactive: 5,
};

const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** Insumos: every supply with its stock health, like the app's Insumos page. */
export const InventoryItemsPage = () => {
  const { t } = useTranslation();
  const isAdmin = useIsAdmin();
  const { supplies, isLoading } = useInventoryItems();
  const categories = useInventoryCategories();
  const { costs } = useItemCosts();
  const { bulkRemove, bulkMove } = useInventoryMutations();

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<InventoryStockStatus | null>(null);
  const [categoryId, setCategoryId] = useState(ALL);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [openId, setOpenId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Search and category narrow the list; the chips count what is left.
  const searched = useMemo(() => {
    const query = normalize(search.trim());
    return supplies.filter((item) => {
      if (categoryId === NONE && item.category) return false;
      if (
        categoryId !== ALL &&
        categoryId !== NONE &&
        item.category?.id !== categoryId
      )
        return false;
      if (!query) return true;
      return (
        normalize(item.name).includes(query) ||
        normalize(item.category?.name ?? "").includes(query)
      );
    });
  }, [supplies, search, categoryId]);

  const counts = useMemo(() => {
    const result = {
      critical: 0,
      low: 0,
      optimal: 0,
      noMinimum: 0,
      unlimited: 0,
    };
    for (const item of searched) {
      const value = getInventoryStockStatus(item);
      if (value !== "inactive") result[value] += 1;
    }
    return result;
  }, [searched]);

  const rows = useMemo(
    () =>
      status
        ? searched.filter((item) => getInventoryStockStatus(item) === status)
        : searched,
    [searched, status],
  );

  const toggle = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const allSelected =
    rows.length > 0 && rows.every((row) => selected.has(row.id));

  const columns = useMemo<ColumnDef<InventoryItem>[]>(
    () => [
      {
        id: "select",
        enableSorting: false,
        header: () => (
          <Checkbox
            checked={allSelected}
            aria-label={t("inventory.counts.selectAll")}
            onCheckedChange={(checked) =>
              setSelected(
                checked ? new Set(rows.map((row) => row.id)) : new Set(),
              )
            }
          />
        ),
        cell: ({ row }) => (
          <div onClick={(event) => event.stopPropagation()}>
            <Checkbox
              checked={selected.has(row.original.id)}
              aria-label={row.original.name}
              onCheckedChange={() => toggle(row.original.id)}
            />
          </div>
        ),
      },
      {
        id: "name",
        header: t("inventory.fields.name"),
        accessorFn: (row) => row.name,
        cell: ({ row }) => (
          <span
            className={
              row.original.isActive ? "font-medium" : "text-muted-foreground"
            }
          >
            {row.original.name}
          </span>
        ),
      },
      {
        id: "category",
        header: t("inventory.fields.category"),
        accessorFn: (row) => row.category?.name ?? "",
        cell: ({ row }) =>
          row.original.category?.name ?? (
            <span className="text-muted-foreground">
              {t("inventory.categories.none")}
            </span>
          ),
      },
      {
        id: "quantity",
        header: t("inventory.detail.currentStock"),
        accessorFn: (row) =>
          row.isUnlimited ? Infinity : Number(row.quantity),
        meta: { align: "right" },
        cell: ({ row }) =>
          row.original.isUnlimited ? (
            <span className="text-muted-foreground">—</span>
          ) : (
            <span className="tabular-nums">
              {formatQuantity(t, row.original.quantity, row.original.unit)}
            </span>
          ),
      },
      {
        id: "minimum",
        header: t("inventory.minimumLabel"),
        accessorFn: (row) => Number(row.minimumQuantity ?? 0),
        meta: { align: "right" },
        cell: ({ row }) =>
          row.original.minimumQuantity && !row.original.isUnlimited ? (
            <span className="tabular-nums text-muted-foreground">
              {formatQuantity(
                t,
                row.original.minimumQuantity,
                row.original.unit,
              )}
            </span>
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
      },
      {
        id: "status",
        header: t("inventory.detail.status"),
        accessorFn: (row) => STATUS_ORDER[getInventoryStockStatus(row)],
        cell: ({ row }) => (
          <StockStatusBadge status={getInventoryStockStatus(row.original)} />
        ),
      },
      ...(isAdmin
        ? ([
            {
              id: "cost",
              header: t("inventory.costs.title"),
              accessorFn: (row) => costs.get(row.id) ?? -1,
              meta: { align: "right" },
              cell: ({ row }) => {
                const cost = costs.get(row.original.id);
                return cost == null ? (
                  <span className="text-muted-foreground">—</span>
                ) : (
                  <span className="tabular-nums">
                    {t("inventory.costs.perUnitValue", {
                      cost: formatUnitCost(cost),
                      unit: t(`inventory.units.${row.original.unit}`, {
                        count: 1,
                      }),
                    })}
                  </span>
                );
              },
            },
          ] satisfies ColumnDef<InventoryItem>[])
        : []),
    ],
    [t, isAdmin, costs, selected, rows, allSelected],
  );

  const selectedIds = [...selected];

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            value={search}
            placeholder={t("inventory.searchPlaceholder")}
            aria-label={t("inventory.searchPlaceholder")}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <Select value={categoryId} onValueChange={setCategoryId}>
          <SelectTrigger
            className="w-48"
            aria-label={t("inventory.fields.category")}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t("inventory.categories.all")}</SelectItem>
            <SelectItem value={NONE}>
              {t("inventory.categories.uncategorized")}
            </SelectItem>
            {(categories.data ?? []).map((category) => (
              <SelectItem key={category.id} value={category.id}>
                {category.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={() => setCategoriesOpen(true)}>
          <FolderCog data-icon="inline-start" />
          {t("inventory.categories.manageCategories")}
        </Button>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus data-icon="inline-start" />
          {t("inventory.createItem")}
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <Chip selected={status === null} onClick={() => setStatus(null)}>
          {t("inventory.allItems")} · {searched.length}
        </Chip>
        {STATUSES.map((value) => (
          <Chip
            key={value}
            selected={status === value}
            onClick={() => setStatus(status === value ? null : value)}
          >
            {t(`inventory.status.${value}`)} · {counts[value]}
          </Chip>
        ))}
      </div>

      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/50 px-3 py-2 text-sm">
          <span className="font-medium">
            {t("inventory.selection.count", { count: selectedIds.length })}
          </span>
          <Select
            value=""
            onValueChange={(value) =>
              bulkMove.mutate(
                { ids: selectedIds, categoryId: value === NONE ? null : value },
                { onSuccess: () => setSelected(new Set()) },
              )
            }
          >
            <SelectTrigger
              size="sm"
              className="w-48"
              aria-label={t("inventory.selection.move")}
            >
              <FolderInput className="size-4" />
              <SelectValue placeholder={t("inventory.selection.move")} />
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
          <Button
            size="sm"
            variant="outline"
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 data-icon="inline-start" />
            {t("inventory.selection.delete")}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setSelected(new Set())}
          >
            {t("inventory.selection.cancel")}
          </Button>
        </div>
      )}

      <DataTable
        columns={columns}
        data={rows}
        isLoading={isLoading}
        getRowId={(row) => row.id}
        onRowClick={(row) => setOpenId(row.id)}
        isRowSelected={(row) => row.id === openId}
        initialSorting={[{ id: "name", desc: false }]}
        empty={
          supplies.length === 0 ? (
            <div className="grid justify-items-center gap-2 py-6">
              <p className="font-medium">{t("inventory.empty")}</p>
              <p className="max-w-sm text-sm text-muted-foreground">
                {t("inventory.emptyDescription")}
              </p>
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus data-icon="inline-start" />
                {t("inventory.createItem")}
              </Button>
            </div>
          ) : status ? (
            t(`inventory.filter.empty.${status}`)
          ) : (
            t("inventory.noResults")
          )
        }
      />

      <ItemDetailSheet itemId={openId} onClose={() => setOpenId(null)} />
      <ItemFormDialog
        open={createOpen}
        initialName={search.trim()}
        onOpenChange={setCreateOpen}
        onCreated={(item) => setOpenId(item.id)}
      />
      <CategoriesDialog
        open={categoriesOpen}
        onOpenChange={setCategoriesOpen}
      />
      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("inventory.selection.deleteTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("inventory.selection.deleteMessage", {
                count: selectedIds.length,
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("inventory.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() =>
                bulkRemove.mutate(selectedIds, {
                  onSuccess: () => setSelected(new Set()),
                })
              }
            >
              {t("inventory.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
