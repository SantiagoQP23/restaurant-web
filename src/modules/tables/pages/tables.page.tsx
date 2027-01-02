import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "@tanstack/react-router";
import { OrderType } from "@/core/orders/enums/order-type.enum";
import { useNewOrderStore } from "@/modules/pos/store/new-order.store";
import { Settings2 } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Chip } from "@/shared/components/ui/chip";
import { Skeleton } from "@/shared/components/ui/skeleton";
import type { Table } from "@/shared/models/table.model";
import { useIsAdmin } from "@/modules/auth/hooks/useIsAdmin";
import { useOrdersStore } from "@/modules/orders/store/orders.store";
import { useTables } from "../hooks/useTables";
import { useTableAreas } from "../hooks/useTableAreas";
import { groupTablesByArea } from "../models/table-groups";
import { TableOrdersPanel } from "../components/table-orders-panel.component";
import { TableCard } from "../components/table-card.component";

type StatusFilter = "all" | "available" | "occupied";

/** Mesas: tables by zone with their status; a table opens its orders. */
export const TablesPage = () => {
  const { t } = useTranslation();
  const isAdmin = useIsAdmin();
  const navigate = useNavigate();
  const tablesQuery = useTables().getAllTablesQuery;
  const areasQuery = useTableAreas();
  const orders = useOrdersStore((state) => state.orders);
  const [areaId, setAreaId] = useState<string | "all">("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const tables = useMemo(
    () => (tablesQuery.data ?? []).filter((table) => table.isActive !== false),
    [tablesQuery.data],
  );
  const occupiedIds = useMemo(() => {
    const ids = new Set(
      orders
        .filter((order) => !order.isClosed && order.table)
        .map((order) => order.table!.id),
    );
    tables.forEach((table) => table.isAvailable === false && ids.add(table.id));
    return ids;
  }, [orders, tables]);

  const groups = useMemo(
    () => groupTablesByArea(tables, areasQuery.data ?? []),
    [tables, areasQuery.data],
  );
  const hasAreas = groups.some((group) => group.area);
  const shown = groups
    .filter(
      (group) => areaId === "all" || (group.area?.id ?? "none") === areaId,
    )
    .map((group) => ({
      ...group,
      tables: group.tables.filter((table) =>
        status === "all"
          ? true
          : status === "occupied"
            ? occupiedIds.has(table.id)
            : !occupiedIds.has(table.id),
      ),
    }))
    .filter((group) => group.tables.length > 0);
  const selected = tables.find((table) => table.id === selectedId) ?? null;
  const occupiedCount = tables.filter((table) =>
    occupiedIds.has(table.id),
  ).length;

  return (
    <div className="flex flex-col gap-6 p-6 md:p-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{t("tables.list.title")}</h1>
          <p className="text-sm text-muted-foreground">
            {t("tables.list.filter.occupied")}: {occupiedCount} /{" "}
            {tables.length}
          </p>
        </div>
        {isAdmin && (
          <Button variant="outline" asChild>
            <Link to="/app/restaurant/tables">
              <Settings2 data-icon="inline-start" />
              {t("tablesWeb.manage")}
            </Link>
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(["all", "available", "occupied"] as StatusFilter[]).map((value) => (
          <Chip
            key={value}
            selected={status === value}
            onClick={() => setStatus(value)}
          >
            {t(`tables.list.filter.${value}`)}
          </Chip>
        ))}
        {hasAreas && <span className="mx-1 h-6 w-px bg-border" />}
        {hasAreas && (
          <Chip selected={areaId === "all"} onClick={() => setAreaId("all")}>
            {t("tables.areas.all")}
          </Chip>
        )}
        {hasAreas &&
          groups.map((group) => (
            <Chip
              key={group.area?.id ?? "none"}
              selected={areaId === (group.area?.id ?? "none")}
              onClick={() => setAreaId(group.area?.id ?? "none")}
            >
              {group.area?.name ?? t("tables.areas.noArea")}
            </Chip>
          ))}
      </div>

      {tablesQuery.isLoading ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-3">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-20" />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <p className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
          {tables.length === 0
            ? t("tables.settings.noTablesDescription")
            : t("tablesWeb.noMatch")}
        </p>
      ) : (
        shown.map((group) => (
          <section key={group.area?.id ?? "none"} className="grid gap-3">
            {hasAreas && (
              <h2 className="text-sm font-medium text-muted-foreground">
                {group.area?.name ?? t("tables.areas.noArea")} ·{" "}
                {t("tables.areas.tablesCount", { count: group.tables.length })}
              </h2>
            )}
            <div className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-3">
              {group.tables.map((table: Table) => (
                <TableCard
                  key={table.id}
                  table={table}
                  active={table.id === selectedId}
                  onSelect={(value) => setSelectedId(value.id)}
                />
              ))}
            </div>
          </section>
        ))
      )}

      <TableOrdersPanel
        table={selected}
        onClose={() => setSelectedId(null)}
        onNewOrder={(table) => {
          // Like the app: the order draft moves to this table, dine in.
          const draft = useNewOrderStore.getState();
          draft.openDraft("order");
          draft.setTable(table);
          if (draft.orderType !== OrderType.IN_PLACE) {
            draft.setOrderType(OrderType.IN_PLACE);
            draft.setDetails(
              useNewOrderStore
                .getState()
                .details.map((line) => ({
                  ...line,
                  typeOrderDetail: OrderType.IN_PLACE,
                })),
            );
          }
          navigate({ to: "/app/orders/new" });
        }}
      />
    </div>
  );
};
