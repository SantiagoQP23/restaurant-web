import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Skeleton } from "@/shared/components/ui/skeleton";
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
import { cn } from "@/shared/lib/utils";
import type { Table } from "@/shared/models/table.model";
import { useOrdersStore } from "@/modules/orders/store/orders.store";
import { useTables } from "../hooks/useTables";
import { useTableAreas, useTableManagement } from "../hooks/useTableAreas";
import { groupTablesByArea, sortAreas } from "../models/table-groups";
import type { TableArea } from "../models/table-area.model";
import {
  AreaFormDialog,
  TableFormDialog,
} from "../components/table-dialogs.component";

const NO_AREA = "none";

const swap = <T,>(list: T[], index: number, by: number) => {
  const next = [...list];
  [next[index], next[index + by]] = [next[index + by], next[index]];
  return next;
};

type Confirm =
  | { kind: "area"; area: TableArea; count: number }
  | { kind: "table"; table: Table };

/**
 * Gestionar mesas (owner/admin): zones (create, rename, hide, reorder,
 * delete) and tables grouped by zone (create, edit, reorder, move several to
 * another zone, delete). Same rules as the app's Gestionar > Mesas.
 */
export const TablesSettingsPage = () => {
  const { t } = useTranslation();
  const tablesQuery = useTables().getAllTablesQuery;
  const areasQuery = useTableAreas();
  const manage = useTableManagement();
  const orders = useOrdersStore((state) => state.orders);
  const [tableDialog, setTableDialog] = useState<{
    table: Table | null;
    areaId: string | null;
  } | null>(null);
  const [areaDialog, setAreaDialog] = useState<{
    area: TableArea | null;
  } | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const tables = useMemo(() => tablesQuery.data ?? [], [tablesQuery.data]);
  const areas = useMemo(
    () => sortAreas(areasQuery.data ?? []),
    [areasQuery.data],
  );
  const groups = useMemo(
    () =>
      groupTablesByArea(tables, areas, {
        includeHidden: true,
        includeEmpty: true,
      }),
    [tables, areas],
  );
  const withOrders = useMemo(
    () =>
      new Set(
        orders
          .filter((order) => !order.isClosed && order.table)
          .map((order) => order.table!.id),
      ),
    [orders],
  );

  const toggle = (ids: string[], on: boolean) =>
    setSelected((current) => {
      const next = new Set(current);
      ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
      return next;
    });

  const moveSelected = (target: string) => {
    const areaId = target === NO_AREA ? null : target;
    const group = groups.find((item) => (item.area?.id ?? null) === areaId);
    const staying = (group?.tables ?? []).filter(
      (table) => !selected.has(table.id),
    );
    const moving = tables.filter(
      (table) => selected.has(table.id) && (table.areaId ?? null) !== areaId,
    );
    if (moving.length === 0) return setSelected(new Set());
    manage.moveTables.mutate(
      { areaId, tableIds: [...staying, ...moving].map((table) => table.id) },
      { onSuccess: () => setSelected(new Set()) },
    );
  };

  const loading = tablesQuery.isLoading || areasQuery.isLoading;

  return (
    <div className="flex flex-col gap-6 p-6 md:p-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">
            {t("tables.settings.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("tables.settings.subtitle")}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => setAreaDialog({ area: null })}
          >
            <Plus data-icon="inline-start" />
            {t("tables.areas.newArea")}
          </Button>
          <Button onClick={() => setTableDialog({ table: null, areaId: null })}>
            <Plus data-icon="inline-start" />
            {t("tables.settings.newTable")}
          </Button>
        </div>
      </div>

      <section className="grid gap-2 rounded-md border p-4">
        <div>
          <h2 className="font-medium">{t("tables.areas.title")}</h2>
          <p className="text-sm text-muted-foreground">
            {t("tables.areas.manageDescription")}
          </p>
        </div>
        {areas.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("tables.areas.noAreasDescription")}
          </p>
        ) : (
          <div className="divide-y">
            {areas.map((area, index) => {
              const count = tables.filter(
                (table) => table.areaId === area.id,
              ).length;
              return (
                <div key={area.id} className="flex items-center gap-2 py-2">
                  <div className="flex">
                    <Button
                      size="icon-xs"
                      variant="ghost"
                      aria-label={t("inventoryWeb.moveUp")}
                      disabled={index === 0 || manage.reorderAreas.isPending}
                      onClick={() =>
                        manage.reorderAreas.mutate(
                          swap(areas, index, -1).map((item) => item.id),
                        )
                      }
                    >
                      <ArrowUp />
                    </Button>
                    <Button
                      size="icon-xs"
                      variant="ghost"
                      aria-label={t("inventoryWeb.moveDown")}
                      disabled={
                        index === areas.length - 1 ||
                        manage.reorderAreas.isPending
                      }
                      onClick={() =>
                        manage.reorderAreas.mutate(
                          swap(areas, index, 1).map((item) => item.id),
                        )
                      }
                    >
                      <ArrowDown />
                    </Button>
                  </div>
                  <span
                    className={cn(
                      "flex-1 font-medium",
                      !area.isActive && "text-muted-foreground",
                    )}
                  >
                    {area.name}
                  </span>
                  {!area.isActive && (
                    <Badge variant="neutral">{t("tables.areas.hidden")}</Badge>
                  )}
                  <span className="w-24 text-right text-sm text-muted-foreground">
                    {t("tables.areas.tablesCount", { count })}
                  </span>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    title={
                      area.isActive
                        ? t("tablesWeb.hideArea")
                        : t("tablesWeb.showArea")
                    }
                    aria-label={
                      area.isActive
                        ? t("tablesWeb.hideArea")
                        : t("tablesWeb.showArea")
                    }
                    onClick={() =>
                      manage.updateArea.mutate({
                        id: area.id,
                        isActive: !area.isActive,
                      })
                    }
                  >
                    {area.isActive ? <Eye /> : <EyeOff />}
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`${t("tables.areas.edit")} ${area.name}`}
                    onClick={() => setAreaDialog({ area })}
                  >
                    <Pencil />
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`${t("tables.areas.delete")} ${area.name}`}
                    onClick={() => setConfirm({ kind: "area", area, count })}
                  >
                    <Trash2 />
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {selected.size > 0 && (
        <div className="sticky top-2 z-10 flex flex-wrap items-center gap-3 rounded-md border bg-background p-3 shadow-sm">
          <span className="text-sm font-medium">
            {t("tables.areas.selectedCount", { count: selected.size })}
          </span>
          <Select value="" onValueChange={moveSelected}>
            <SelectTrigger
              className="w-48"
              aria-label={t("tables.areas.moveToArea")}
            >
              <SelectValue placeholder={t("tables.areas.moveToArea")} />
            </SelectTrigger>
            <SelectContent>
              {areas.map((area) => (
                <SelectItem key={area.id} value={area.id}>
                  {area.name}
                </SelectItem>
              ))}
              <SelectItem value={NO_AREA}>
                {t("tables.areas.noArea")}
              </SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setSelected(new Set())}
          >
            {t("tables.areas.cancelSelection")}
          </Button>
        </div>
      )}

      {loading ? (
        <Skeleton className="h-48 w-full" />
      ) : (
        groups
          .filter(
            (group) =>
              group.area || group.tables.length > 0 || areas.length === 0,
          )
          .map((group) => {
            const ids = group.tables.map((table) => table.id);
            const allSelected =
              ids.length > 0 && ids.every((id) => selected.has(id));
            return (
              <section key={group.area?.id ?? NO_AREA} className="grid gap-2">
                <div className="flex items-center gap-3">
                  <Checkbox
                    checked={allSelected}
                    disabled={ids.length === 0}
                    aria-label={t("tables.areas.selectAll")}
                    onCheckedChange={(on) => toggle(ids, on === true)}
                  />
                  <h2 className="font-medium">
                    {group.area?.name ?? t("tables.areas.noArea")}
                    {group.area && !group.area.isActive && (
                      <span className="text-muted-foreground">
                        {" "}
                        · {t("tables.areas.hidden")}
                      </span>
                    )}
                  </h2>
                  <span className="text-sm text-muted-foreground">
                    {t("tables.areas.tablesCount", {
                      count: group.tables.length,
                    })}
                  </span>
                  <Button
                    size="xs"
                    variant="ghost"
                    className="ml-auto"
                    onClick={() =>
                      setTableDialog({
                        table: null,
                        areaId: group.area?.id ?? null,
                      })
                    }
                  >
                    <Plus data-icon="inline-start" />
                    {t("tables.settings.newTable")}
                  </Button>
                </div>
                {group.tables.length === 0 ? (
                  <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">
                    {t("tables.reorder.empty")}
                  </p>
                ) : (
                  <div className="divide-y rounded-md border">
                    {group.tables.map((table, index) => (
                      <div
                        key={table.id}
                        className="flex items-center gap-3 px-3 py-2"
                      >
                        <Checkbox
                          checked={selected.has(table.id)}
                          aria-label={t("tables.card.table", {
                            name: table.name,
                          })}
                          onCheckedChange={(on) =>
                            toggle([table.id], on === true)
                          }
                        />
                        <div className="flex">
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            aria-label={t("inventoryWeb.moveUp")}
                            disabled={
                              index === 0 || manage.reorderTables.isPending
                            }
                            onClick={() =>
                              manage.reorderTables.mutate({
                                areaId: group.area?.id ?? null,
                                tableIds: swap(group.tables, index, -1).map(
                                  (item) => item.id,
                                ),
                              })
                            }
                          >
                            <ArrowUp />
                          </Button>
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            aria-label={t("inventoryWeb.moveDown")}
                            disabled={
                              index === group.tables.length - 1 ||
                              manage.reorderTables.isPending
                            }
                            onClick={() =>
                              manage.reorderTables.mutate({
                                areaId: group.area?.id ?? null,
                                tableIds: swap(group.tables, index, 1).map(
                                  (item) => item.id,
                                ),
                              })
                            }
                          >
                            <ArrowDown />
                          </Button>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div
                            className={cn(
                              "font-medium",
                              table.isActive === false &&
                                "text-muted-foreground",
                            )}
                          >
                            {t("tables.card.table", { name: table.name })}
                          </div>
                          {table.description && (
                            <div className="truncate text-xs text-muted-foreground">
                              {table.description}
                            </div>
                          )}
                        </div>
                        {table.isActive === false && (
                          <Badge variant="neutral">
                            {t("tables.settings.inactive")}
                          </Badge>
                        )}
                        <span className="flex w-14 items-center gap-1 text-sm text-muted-foreground">
                          <Users className="size-3.5" />
                          {table.chairs}
                        </span>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label={`${t("tables.settings.edit")} ${table.name}`}
                          onClick={() =>
                            setTableDialog({
                              table,
                              areaId: table.areaId ?? null,
                            })
                          }
                        >
                          <Pencil />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label={`${t("tables.settings.delete")} ${table.name}`}
                          onClick={() => setConfirm({ kind: "table", table })}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })
      )}

      <TableFormDialog
        open={tableDialog !== null}
        table={tableDialog?.table ?? null}
        defaultAreaId={tableDialog?.areaId ?? null}
        areas={areas}
        blockedDeactivate={
          !!tableDialog?.table && withOrders.has(tableDialog.table.id)
        }
        onOpenChange={(open) => !open && setTableDialog(null)}
      />
      <AreaFormDialog
        open={areaDialog !== null}
        area={areaDialog?.area ?? null}
        pending={manage.createArea.isPending || manage.updateArea.isPending}
        onSave={(name) =>
          areaDialog?.area
            ? manage.updateArea.mutateAsync({ id: areaDialog.area.id, name })
            : manage.createArea.mutateAsync(name)
        }
        onOpenChange={(open) => !open && setAreaDialog(null)}
      />
      <AlertDialog
        open={confirm !== null}
        onOpenChange={(open) => !open && setConfirm(null)}
      >
        <AlertDialogContent>
          {confirm?.kind === "table" && withOrders.has(confirm.table.id) ? (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {t("tables.settings.blocked.title.delete")}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {t("tables.settings.blocked.message.delete")}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>
                  {t("appCommon.actions.gotIt")}
                </AlertDialogCancel>
              </AlertDialogFooter>
            </>
          ) : (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {confirm?.kind === "area"
                    ? t("tables.areas.deleteTitle")
                    : t("tables.settings.deleteTitle")}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {confirm?.kind === "area"
                    ? confirm.count > 0
                      ? t("tables.areas.deleteMessage", {
                          count: confirm.count,
                          name: confirm.area.name,
                        })
                      : t("tables.areas.deleteMessageEmpty", {
                          name: confirm.area.name,
                        })
                    : t("tables.settings.deleteMessage")}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>
                  {t("tables.settings.cancel")}
                </AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  onClick={() => {
                    if (confirm?.kind === "area")
                      manage.deleteArea.mutate(confirm.area.id);
                    if (confirm?.kind === "table")
                      manage.deleteTable.mutate(confirm.table.id);
                  }}
                >
                  {t("tables.settings.delete")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
