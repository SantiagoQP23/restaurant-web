import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "@tanstack/react-router";
import dayjs from "dayjs";
import type { ColumnDef } from "@tanstack/react-table";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Chip } from "@/shared/components/ui/chip";
import { DataTable } from "@/shared/components/data-table.component";
import {
  getCountUserName,
  InventoryCountStatus,
  type InventoryCount,
} from "../models/inventory-count.model";
import {
  COUNTS_PAGE_SIZE,
  useCountMutations,
  useCounts,
} from "../hooks/useCounts";
import { CountItemsDialog } from "../components/count-items-dialog.component";

/** Conteos: history by status, and a new count from a picked list of items. */
export const InventoryCountsPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [status, setStatus] = useState<InventoryCountStatus | undefined>();
  const [page, setPage] = useState(0);
  const [pickOpen, setPickOpen] = useState(false);
  const { data, isLoading, isFetching } = useCounts(page, status);
  const { create } = useCountMutations();
  const pages = Math.max(1, Math.ceil((data?.count ?? 0) / COUNTS_PAGE_SIZE));

  const open = (id: string) =>
    navigate({ to: "/app/inventory/counts/$countId", params: { countId: id } });

  const columns = useMemo<ColumnDef<InventoryCount>[]>(
    () => [
      {
        id: "date",
        header: t("reports.bills.date"),
        accessorFn: (row) => row.createdAt,
        cell: ({ row }) =>
          dayjs(row.original.createdAt).format("DD/MM/YYYY HH:mm"),
      },
      {
        id: "status",
        header: t("reports.bills.status"),
        accessorFn: (row) => row.status,
        cell: ({ row }) => (
          <Badge
            variant={
              row.original.status === InventoryCountStatus.IN_PROGRESS
                ? "warning"
                : "neutral"
            }
          >
            {t(`inventory.counts.countStatus.${row.original.status}`)}
          </Badge>
        ),
      },
      {
        id: "items",
        header: t("inventory.purchases.products"),
        enableSorting: false,
        cell: ({ row }) => {
          const preview = row.original.previewItems ?? [];
          return (
            <div className="min-w-0">
              <div className="truncate">
                {preview.map((line) => line.inventoryItem.name).join(", ")}
              </div>
              <div className="text-xs text-muted-foreground">
                {t("inventory.counts.productsCount", {
                  count: row.original.itemsCount ?? 0,
                })}{" "}
                ·{" "}
                {t("inventory.counts.progressLine", {
                  adjusted: row.original.adjustedCount ?? 0,
                  unanswered: row.original.pendingCount ?? 0,
                })}
              </div>
            </div>
          );
        },
      },
      {
        id: "person",
        header: t("reports.bills.person"),
        accessorFn: (row) => getCountUserName(row.createdBy) ?? "",
      },
    ],
    [t],
  );

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <Chip
            selected={!status}
            onClick={() => {
              setStatus(undefined);
              setPage(0);
            }}
          >
            {t("inventory.categories.all")}
          </Chip>
          {Object.values(InventoryCountStatus).map((value) => (
            <Chip
              key={value}
              selected={status === value}
              onClick={() => {
                setStatus(value);
                setPage(0);
              }}
            >
              {t(`inventory.counts.countStatus.${value}`)}
            </Chip>
          ))}
        </div>
        <Button onClick={() => setPickOpen(true)}>
          <Plus data-icon="inline-start" />
          {t("inventory.counts.new")}
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={data?.counts ?? []}
        isLoading={isLoading}
        getRowId={(row) => row.id}
        onRowClick={(row) => open(row.id)}
        empty={
          status ? (
            t("inventory.counts.emptyFiltered")
          ) : (
            <div className="grid justify-items-center gap-1 py-6">
              <p className="font-medium">{t("inventory.counts.empty")}</p>
              <p className="max-w-sm text-sm text-muted-foreground">
                {t("inventory.counts.emptyDescription")}
              </p>
            </div>
          )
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

      <CountItemsDialog
        open={pickOpen}
        title={t("inventory.counts.new")}
        confirmLabel={(count) => t("inventory.counts.start", { count })}
        pending={create.isPending}
        onOpenChange={setPickOpen}
        onConfirm={(ids) =>
          create.mutate(ids, {
            onSuccess: (count) => {
              setPickOpen(false);
              open(count.id);
            },
          })
        }
      />
    </div>
  );
};
