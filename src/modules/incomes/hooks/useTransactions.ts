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
import { reportKeys } from "@/modules/reports/hooks/useReports";
import type { TransactionFilters } from "../models/transaction.model";
import { TransactionsService } from "../services/transactions.service";

export const transactionKeys = {
  all: ["transactions"] as const,
  list: (restaurantId: string | undefined, filters: TransactionFilters) =>
    ["transactions", "list", restaurantId, filters] as const,
  detail: (id: number) => ["transactions", "detail", id] as const,
  proofs: (id: number) => ["transactions", "proofs", id] as const,
};

export const TRANSACTIONS_PAGE_SIZE = 25;

export const useTransactionsList = (filters: TransactionFilters) => {
  const restaurantId = useAuthStore((state) => state.restaurant?.id);
  return useQuery({
    queryKey: transactionKeys.list(restaurantId, filters),
    queryFn: () => TransactionsService.getAll(filters),
    enabled: !!restaurantId,
    placeholderData: keepPreviousData,
  });
};

export const useTransaction = (id: number | null) =>
  useQuery({
    queryKey: transactionKeys.detail(id ?? 0),
    queryFn: () => TransactionsService.getById(id!),
    enabled: id !== null,
  });

export const useTransactionProofs = (id: number | null) =>
  useQuery({
    queryKey: transactionKeys.proofs(id ?? 0),
    queryFn: () => TransactionsService.getProofs(id!),
    enabled: id !== null,
  });

/** Approve, reject, change account or add a proof; refreshes lists and reports. */
export const useTransactionActions = (id: number) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: transactionKeys.all });
    queryClient.invalidateQueries({ queryKey: reportKeys.all });
  };
  const onError = (error: unknown) => toast.error(getErrorMessage(error));

  const approve = useMutation({
    mutationFn: () => TransactionsService.approve(id),
    onSuccess: refresh,
    onError,
  });
  const reject = useMutation({
    mutationFn: (reason: string) => TransactionsService.reject(id, reason),
    onSuccess: refresh,
    onError,
  });
  const changeAccount = useMutation({
    mutationFn: (accountId: number) =>
      TransactionsService.changeAccount(id, accountId),
    onSuccess: refresh,
    onError,
  });
  const uploadProof = useMutation({
    mutationFn: (file: File) => TransactionsService.uploadProof(id, file),
    onSuccess: refresh,
    onError: (error) =>
      toast.error(
        getErrorMessage(error, { fallback: t("incomes.detail.uploadError") }),
      ),
  });

  return { approve, reject, changeAccount, uploadProof };
};
