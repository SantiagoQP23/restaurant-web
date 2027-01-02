import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { getErrorMessage } from "@/shared/lib/errors/get-error-message";
import { queryKeys } from "@/app/api/query-client";
import { useInvalidateOnSyncEvents } from "@/shared/hooks/useInvalidateOnSyncEvents";
import { TableAreasService } from "../services/table-areas.service";
import { TablesService } from "../services/tables.service";

export const tableAreasKey = ["table-areas"] as const;

/** Zones, kept fresh by the backend's sync events (tables too). */
export const useTableAreas = () => {
  useInvalidateOnSyncEvents(
    ["table", "table_area"],
    [tableAreasKey, queryKeys.tables.all],
  );
  return useQuery({
    queryKey: tableAreasKey,
    queryFn: TableAreasService.getAll,
  });
};

/** Zone and table writes for owner/admin (the backend refuses other roles). */
export const useTableManagement = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: tableAreasKey }),
      queryClient.invalidateQueries({ queryKey: queryKeys.tables.all }),
    ]);
  const fail = (fallback: string) => (error: unknown) =>
    toast.error(getErrorMessage(error, { fallback: t(fallback) }));

  return {
    createArea: useMutation({
      mutationFn: (name: string) => TableAreasService.create(name),
      onSuccess: refresh,
      onError: fail("tables.areas.createError"),
    }),
    updateArea: useMutation({
      mutationFn: ({
        id,
        ...data
      }: {
        id: string;
        name?: string;
        isActive?: boolean;
      }) => TableAreasService.update(id, data),
      onSuccess: refresh,
      onError: fail("tables.areas.updateError"),
    }),
    deleteArea: useMutation({
      mutationFn: (id: string) => TableAreasService.remove(id),
      onSuccess: () => {
        toast.success(t("tables.areas.deleteSuccess"));
        return refresh();
      },
      onError: fail("tables.areas.deleteError"),
    }),
    reorderAreas: useMutation({
      mutationFn: (areaIds: string[]) => TableAreasService.reorder(areaIds),
      onSuccess: refresh,
      onError: fail("tables.reorder.error"),
    }),
    reorderTables: useMutation({
      mutationFn: ({
        areaId,
        tableIds,
      }: {
        areaId: string | null;
        tableIds: string[];
      }) => TablesService.reorder(areaId, tableIds),
      onSuccess: refresh,
      onError: fail("tables.reorder.error"),
    }),
    moveTables: useMutation({
      mutationFn: ({
        areaId,
        tableIds,
      }: {
        areaId: string | null;
        tableIds: string[];
      }) => TablesService.reorder(areaId, tableIds),
      onSuccess: refresh,
      onError: fail("tables.areas.moveError"),
    }),
    deleteTable: useMutation({
      mutationFn: (id: string) => TablesService.remove(id),
      onSuccess: () => {
        toast.success(t("tables.settings.deleteSuccess"));
        return refresh();
      },
      onError: fail("tables.settings.deleteError"),
    }),
  };
};

/** Disponible / Ocupada by hand. Any role (the app lets waiters do it). */
export const useSetTableAvailability = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isAvailable }: { id: string; isAvailable: boolean }) =>
      TablesService.setAvailability(id, isAvailable),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.tables.all }),
    onError: (error) =>
      toast.error(
        getErrorMessage(error, { fallback: t("tables.details.status.error") }),
      ),
  });
};
