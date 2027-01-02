import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { useAuthStore } from "@/modules/auth/store/auth.store";
import { useIsAdmin } from "@/modules/auth/hooks/useIsAdmin";
import { getErrorMessage } from "@/shared/lib/errors/get-error-message";
import { isProductStockItem } from "../models/inventory-item.model";
import {
  InventoryService,
  type AdjustInventoryDto,
  type SaveInventoryItemDto,
} from "../services/inventory.service";

export const inventoryKeys = {
  all: ["inventory"] as const,
  items: (restaurantId?: string) =>
    ["inventory", "items", restaurantId] as const,
  item: (id: string) => ["inventory", "item", id] as const,
  movementsByItem: (id: string) => ["inventory", "movements", id] as const,
  movements: (restaurantId?: string) =>
    ["inventory", "movements", "all", restaurantId] as const,
  categories: (restaurantId?: string) =>
    ["inventory", "categories", restaurantId] as const,
  costs: (restaurantId?: string) =>
    ["inventory", "costs", restaurantId] as const,
  itemCost: (id: string) => ["inventory", "costs", "item", id] as const,
};

const useRestaurantId = () => useAuthStore((state) => state.restaurant?.id);

/** Every item, like the app: inventories are small, pickers need them all. */
export const useInventoryItems = () => {
  const restaurantId = useRestaurantId();
  const query = useQuery({
    queryKey: inventoryKeys.items(restaurantId),
    queryFn: () => InventoryService.getItems(),
    enabled: !!restaurantId,
  });
  // A variant's own stock shows on the variant, not among the insumos.
  const supplies = useMemo(
    () => (query.data?.items ?? []).filter((item) => !isProductStockItem(item)),
    [query.data],
  );
  return { ...query, items: query.data?.items ?? [], supplies };
};

export const useInventoryItem = (id: string | null) =>
  useQuery({
    queryKey: inventoryKeys.item(id ?? ""),
    queryFn: () => InventoryService.getItem(id!),
    enabled: !!id,
  });

export const useItemMovements = (id: string | null) =>
  useQuery({
    queryKey: inventoryKeys.movementsByItem(id ?? ""),
    queryFn: () => InventoryService.getMovementsByItem(id!),
    enabled: !!id,
  });

export const useRecentMovements = () => {
  const restaurantId = useRestaurantId();
  return useQuery({
    queryKey: inventoryKeys.movements(restaurantId),
    queryFn: () => InventoryService.getMovements(),
    enabled: !!restaurantId,
  });
};

export const useInventoryCategories = () => {
  const restaurantId = useRestaurantId();
  return useQuery({
    queryKey: inventoryKeys.categories(restaurantId),
    queryFn: () => InventoryService.getCategories(),
    enabled: !!restaurantId,
  });
};

/** Unit cost per item id; owner/admin only, empty for everyone else. */
export const useItemCosts = () => {
  const restaurantId = useRestaurantId();
  const isAdmin = useIsAdmin();
  const query = useQuery({
    queryKey: inventoryKeys.costs(restaurantId),
    queryFn: () => InventoryService.getItemCosts(),
    enabled: !!restaurantId && isAdmin,
  });
  const costs = useMemo(
    () =>
      new Map(
        (query.data ?? []).map((cost) => [
          cost.inventoryItemId,
          cost.unitCost === null ? null : Number(cost.unitCost),
        ]),
      ),
    [query.data],
  );
  return { ...query, costs };
};

export const useItemCost = (id: string | null) => {
  const isAdmin = useIsAdmin();
  return useQuery({
    queryKey: inventoryKeys.itemCost(id ?? ""),
    queryFn: () => InventoryService.getItemCost(id!),
    enabled: !!id && isAdmin,
  });
};

/** Every inventory write refreshes the whole module (stock moves everywhere). */
export const useInventoryMutations = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: inventoryKeys.all });
  const fail = (fallback: string) => (error: unknown) =>
    toast.error(getErrorMessage(error, { fallback }));

  const createItem = useMutation({
    mutationFn: (dto: SaveInventoryItemDto) => InventoryService.createItem(dto),
    onSuccess: () => {
      refresh();
      toast.success(t("inventory.createSuccess"));
    },
    onError: fail(t("inventory.createError")),
  });
  const updateItem = useMutation({
    mutationFn: ({
      id,
      ...dto
    }: Partial<SaveInventoryItemDto> & { id: string }) =>
      InventoryService.updateItem(id, dto),
    onSuccess: () => {
      refresh();
      toast.success(t("inventory.updateSuccess"));
    },
    onError: fail(t("inventory.updateError")),
  });
  const removeItem = useMutation({
    mutationFn: (id: string) => InventoryService.removeItem(id),
    onSuccess: () => {
      refresh();
      toast.success(t("inventory.deleteSuccess"));
    },
    onError: fail(t("inventory.deleteError")),
  });
  const bulkRemove = useMutation({
    mutationFn: (ids: string[]) => InventoryService.bulkRemove(ids),
    onSuccess: () => {
      refresh();
      toast.success(t("inventory.bulkDeleteSuccess"));
    },
    onError: fail(t("inventory.bulkDeleteError")),
  });
  const bulkMove = useMutation({
    mutationFn: ({
      ids,
      categoryId,
    }: {
      ids: string[];
      categoryId: string | null;
    }) => InventoryService.bulkMoveCategory(ids, categoryId),
    onSuccess: () => {
      refresh();
      toast.success(t("inventory.bulkMoveSuccess"));
    },
    onError: fail(t("inventory.bulkMoveError")),
  });
  const adjust = useMutation({
    mutationFn: (dto: AdjustInventoryDto) => InventoryService.adjust(dto),
    onSuccess: refresh,
    onError: fail(t("inventory.adjustError")),
  });
  const setCost = useMutation({
    mutationFn: ({ id, unitCost }: { id: string; unitCost: number | null }) =>
      InventoryService.setItemCost(id, unitCost),
    onSuccess: refresh,
    onError: fail(t("inventory.costs.saveError")),
  });
  const createCategory = useMutation({
    mutationFn: (name: string) => InventoryService.createCategory(name),
    onSuccess: () => {
      refresh();
      toast.success(t("inventory.categories.createSuccess"));
    },
    onError: fail(t("inventory.categories.createError")),
  });
  const updateCategory = useMutation({
    mutationFn: ({
      id,
      ...dto
    }: {
      id: string;
      name?: string;
      isActive?: boolean;
    }) => InventoryService.updateCategory(id, dto),
    onSuccess: () => {
      refresh();
      toast.success(t("inventory.categories.updateSuccess"));
    },
    onError: fail(t("inventory.categories.updateError")),
  });
  const removeCategory = useMutation({
    mutationFn: (id: string) => InventoryService.removeCategory(id),
    onSuccess: () => {
      refresh();
      toast.success(t("inventory.categories.deleteSuccess"));
    },
    onError: fail(t("inventory.categories.deleteError")),
  });

  return {
    createItem,
    updateItem,
    removeItem,
    bulkRemove,
    bulkMove,
    adjust,
    setCost,
    createCategory,
    updateCategory,
    removeCategory,
  };
};
