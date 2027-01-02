import { useCallback, useEffect, useState } from "react";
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
import {
  PurchasesService,
  type CreatePurchaseDto,
} from "../services/purchases.service";
import { inventoryKeys } from "./useInventory";

export const PURCHASES_PAGE_SIZE = 20;

const purchaseKeys = {
  list: (restaurantId: string | undefined, page: number) =>
    [...inventoryKeys.all, "purchases", restaurantId, page] as const,
  detail: (id: string) => [...inventoryKeys.all, "purchase", id] as const,
};

export const usePurchases = (page: number) => {
  const restaurantId = useAuthStore((state) => state.restaurant?.id);
  return useQuery({
    queryKey: purchaseKeys.list(restaurantId, page),
    queryFn: () =>
      PurchasesService.getAll({
        limit: PURCHASES_PAGE_SIZE,
        offset: page * PURCHASES_PAGE_SIZE,
      }),
    enabled: !!restaurantId,
    placeholderData: keepPreviousData,
  });
};

export const usePurchase = (id: string | null) =>
  useQuery({
    queryKey: purchaseKeys.detail(id ?? ""),
    queryFn: () => PurchasesService.getById(id!),
    enabled: !!id,
  });

/** A purchase changes stock, costs and movements: refresh all of inventory. */
export const usePurchaseMutations = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: inventoryKeys.all });

  const create = useMutation({
    mutationFn: (dto: CreatePurchaseDto) => PurchasesService.create(dto),
    onSuccess: () => {
      refresh();
      toast.success(t("inventory.purchases.createSuccess"));
    },
    onError: (error) =>
      toast.error(
        getErrorMessage(error, {
          fallback: t("inventory.purchases.createError"),
        }),
      ),
  });
  const updateItem = useMutation({
    mutationFn: ({
      purchaseId,
      itemId,
      ...changes
    }: {
      purchaseId: string;
      itemId: string;
      quantity?: number;
      totalCost?: number | null;
    }) => PurchasesService.updateItem(purchaseId, itemId, changes),
    onSuccess: () => {
      refresh();
      toast.success(t("inventory.purchases.updateItemSuccess"));
    },
    onError: (error) =>
      toast.error(
        getErrorMessage(error, {
          fallback: t("inventory.purchases.updateItemError"),
        }),
      ),
  });
  const removeItem = useMutation({
    mutationFn: ({
      purchaseId,
      itemId,
    }: {
      purchaseId: string;
      itemId: string;
    }) => PurchasesService.removeItem(purchaseId, itemId),
    onSuccess: () => {
      refresh();
      toast.success(t("inventory.purchases.removeItemSuccess"));
    },
    onError: (error) =>
      toast.error(
        getErrorMessage(error, {
          fallback: t("inventory.purchases.removeItemError"),
        }),
      ),
  });

  return { create, updateItem, removeItem };
};

export interface PurchaseDraftLine {
  itemId: string;
  quantity: number;
  /** What was paid for the line (owner/admin); null when unknown. */
  totalCost: number | null;
}

export interface PurchaseDraft {
  lines: PurchaseDraftLine[];
  note: string;
  idempotencyKey: string;
}

const DRAFT_KEY = "web_purchase_draft";
const emptyDraft = (): PurchaseDraft => ({
  lines: [],
  note: "",
  idempotencyKey: crypto.randomUUID(),
});
const readDraft = (): PurchaseDraft => {
  try {
    const saved = localStorage.getItem(DRAFT_KEY);
    return saved ? (JSON.parse(saved) as PurchaseDraft) : emptyDraft();
  } catch {
    return emptyDraft();
  }
};

/**
 * The purchase being built, kept in the browser like the app keeps its
 * drafts, so leaving the page doesn't lose it.
 */
export const usePurchaseDraft = () => {
  const [draft, setDraft] = useState<PurchaseDraft>(readDraft);

  useEffect(() => {
    if (draft.lines.length === 0 && !draft.note.trim())
      localStorage.removeItem(DRAFT_KEY);
    else localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  }, [draft]);

  const setLine = useCallback(
    (itemId: string, quantity: number, totalCost?: number | null) =>
      setDraft((current) => {
        const existing = current.lines.find((line) => line.itemId === itemId);
        const line: PurchaseDraftLine = {
          itemId,
          quantity,
          totalCost:
            totalCost === undefined ? (existing?.totalCost ?? null) : totalCost,
        };
        return {
          ...current,
          lines: existing
            ? current.lines.map((other) =>
                other.itemId === itemId ? line : other,
              )
            : [...current.lines, line],
        };
      }),
    [],
  );
  const removeLine = useCallback(
    (itemId: string) =>
      setDraft((current) => ({
        ...current,
        lines: current.lines.filter((line) => line.itemId !== itemId),
      })),
    [],
  );
  const setNote = useCallback(
    (note: string) => setDraft((current) => ({ ...current, note })),
    [],
  );
  const fill = useCallback(
    (lines: { itemId: string; quantity: number }[]) =>
      setDraft((current) => {
        const next = [...current.lines];
        for (const line of lines) {
          const index = next.findIndex((other) => other.itemId === line.itemId);
          if (index >= 0)
            next[index] = { ...next[index], quantity: line.quantity };
          else next.push({ ...line, totalCost: null });
        }
        return { ...current, lines: next };
      }),
    [],
  );
  const discard = useCallback(() => setDraft(emptyDraft()), []);

  return { draft, setLine, removeLine, setNote, fill, discard };
};
