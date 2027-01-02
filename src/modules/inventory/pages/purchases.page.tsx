import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "@tanstack/react-router";
import dayjs from "dayjs";
import type { ColumnDef } from "@tanstack/react-table";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { DataTable } from "@/shared/components/data-table.component";
import { formatCurrency } from "@/shared/lib/utils";
import { useIsAdmin } from "@/modules/auth/hooks/useIsAdmin";
import {
  getPurchaseCreatorName,
  type InventoryPurchase,
} from "../models/inventory-purchase.model";
import { PURCHASES_PAGE_SIZE, usePurchases } from "../hooks/usePurchases";
import { ShoppingListCard } from "../components/shopping-list-card.component";
import { PurchaseDetailSheet } from "../components/purchase-detail-sheet.component";
import { ItemDetailSheet } from "../components/item-detail-sheet.component";
import { formatQuantity } from "../components/inventory-format";

/** Compras: the shopping list, then every purchase registered. */
export const InventoryPurchasesPage = () => {
  const { t } = useTranslation();
  const isAdmin = useIsAdmin();
  const [page, setPage] = useState(0);
  const { data, isLoading, isFetching } = usePurchases(page);
  const [openId, setOpenId] = useState<string | null>(null);
  const [itemId, setItemId] = useState<string | null>(null);
  const count = data?.count ?? 0;
  const pages = Math.max(1, Math.ceil(count / PURCHASES_PAGE_SIZE));

  const columns = useMemo<ColumnDef<InventoryPurchase>[]>(
    () => [
      {
        id: "date",
        header: t("reports.bills.date"),
        accessorFn: (row) => row.createdAt,
        cell: ({ row }) =>
          dayjs(row.original.createdAt).format("DD/MM/YYYY HH:mm"),
      },
      {
        id: "items",
        header: t("inventory.purchases.products"),
        enableSorting: false,
        cell: ({ row }) => {
          const preview = row.original.previewItems ?? [];
          const more =
            (row.original.itemsCount ?? preview.length) - preview.length;
          return (
            <div className="min-w-0">
              <div className="truncate">
                {preview
                  .map(
                    (line) =>
                      `${line.inventoryItem.name} +${formatQuantity(t, line.quantity, line.inventoryItem.unit)}`,
                  )
                  .join(", ")}
                {more > 0 && (
                  <span className="text-muted-foreground">
                    {" "}
                    {t("inventory.cards.moreItems", { count: more })}
                  </span>
                )}
              </div>
              {row.original.note && (
                <div className="truncate text-xs text-muted-foreground">
                  {row.original.note}
                </div>
              )}
            </div>
          );
        },
      },
      {
        id: "person",
        header: t("reports.bills.person"),
        accessorFn: (row) => getPurchaseCreatorName(row) ?? "",
      },
      ...(isAdmin
        ? ([
            {
              id: "total",
              header: t("inventory.purchases.totalPaid"),
              accessorFn: (row) => Number(row.totalCost ?? -1),
              meta: { align: "right" },
              cell: ({ row }) =>
                row.original.totalCost == null ? (
                  <span className="text-muted-foreground">—</span>
                ) : (
                  <span className="tabular-nums">
                    {formatCurrency(row.original.totalCost)}
                  </span>
                ),
            },
          ] satisfies ColumnDef<InventoryPurchase>[])
        : []),
    ],
    [t, isAdmin],
  );

  return (
    <div className="grid gap-6">
      <ShoppingListCard onOpenItem={setItemId} />

      <section className="grid gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">
            {t("inventory.purchases.history")}
          </h2>
          <Button asChild>
            <Link to="/app/inventory/purchases/new">
              <Plus data-icon="inline-start" />
              {t("inventory.purchases.register")}
            </Link>
          </Button>
        </div>
        <DataTable
          columns={columns}
          data={data?.purchases ?? []}
          isLoading={isLoading}
          getRowId={(row) => row.id}
          onRowClick={(row) => setOpenId(row.id)}
          isRowSelected={(row) => row.id === openId}
          empty={
            <div className="grid justify-items-center gap-1 py-6">
              <p className="font-medium">{t("inventory.purchases.empty")}</p>
              <p className="max-w-sm text-sm text-muted-foreground">
                {t("inventory.purchases.emptyDescription")}
              </p>
            </div>
          }
        />
        {pages > 1 && (
          <div className="flex items-center justify-end gap-2 text-sm text-muted-foreground">
            <span>{t("common.pageOf", { page: page + 1, pages })}</span>
            <Button
              variant="outline"
              size="icon-sm"
              disabled={page === 0 || isFetching}
              onClick={() => setPage((value) => value - 1)}
              aria-label={t("common.previous")}
            >
              <ChevronLeft />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              disabled={page + 1 >= pages || isFetching}
              onClick={() => setPage((value) => value + 1)}
              aria-label={t("common.next")}
            >
              <ChevronRight />
            </Button>
          </div>
        )}
      </section>

      <PurchaseDetailSheet
        purchaseId={openId}
        onClose={() => setOpenId(null)}
      />
      <ItemDetailSheet itemId={itemId} onClose={() => setItemId(null)} />
    </div>
  );
};
