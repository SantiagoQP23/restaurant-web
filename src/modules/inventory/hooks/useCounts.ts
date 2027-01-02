import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { useAuthStore } from "@/modules/auth/store/auth.store";
import { getErrorMessage } from "@/shared/lib/errors/get-error-message";
import type {
  InventoryCountAnswer,
  InventoryCountStatus,
} from "../models/inventory-count.model";
import { CountsService } from "../services/counts.service";
import { inventoryKeys } from "./useInventory";

export const COUNTS_PAGE_SIZE = 20;

const countKeys = {
  list: (
    restaurantId: string | undefined,
    page: number,
    status?: InventoryCountStatus,
  ) => [...inventoryKeys.all, "counts", restaurantId, page, status] as const,
  detail: (id: string) => [...inventoryKeys.all, "count", id] as const,
};

export const useCounts = (page: number, status?: InventoryCountStatus) => {
  const restaurantId = useAuthStore((state) => state.restaurant?.id);
  return useQuery({
    queryKey: countKeys.list(restaurantId, page, status),
    queryFn: () =>
      CountsService.getAll({
        limit: COUNTS_PAGE_SIZE,
        offset: page * COUNTS_PAGE_SIZE,
        status,
      }),
    enabled: !!restaurantId,
    placeholderData: keepPreviousData,
  });
};

export const useCount = (id: string) =>
  useQuery({
    queryKey: countKeys.detail(id),
    queryFn: () => CountsService.getById(id),
  });

/** A count corrects stock as each line is answered: refresh all of inventory. */
export const useCountMutations = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: inventoryKeys.all });
  const fail = (fallback: string) => (error: unknown) =>
    toast.error(getErrorMessage(error, { fallback }));

  const create = useMutation({
    mutationFn: (itemIds: string[]) =>
      CountsService.create(itemIds, crypto.randomUUID()),
    onSuccess: refresh,
    onError: fail(t("inventory.counts.createError")),
  });
  const addItems = useMutation({
    mutationFn: ({
      countId,
      itemIds,
    }: {
      countId: string;
      itemIds: string[];
    }) => CountsService.addItems(countId, itemIds),
    onSuccess: refresh,
    onError: fail(t("inventory.counts.addItemsError")),
  });
  const answer = useMutation({
    mutationFn: ({
      countId,
      lineId,
      answer,
      countedQuantity,
    }: {
      countId: string;
      lineId: string;
      answer: InventoryCountAnswer;
      countedQuantity?: number;
    }) => CountsService.answer(countId, lineId, answer, countedQuantity),
    onSuccess: refresh,
    onError: fail(t("inventory.counts.answerError")),
  });
  const complete = useMutation({
    mutationFn: (countId: string) => CountsService.complete(countId),
    onSuccess: refresh,
    onError: fail(t("inventory.counts.completeError")),
  });

  return { create, addItems, answer, complete };
};
