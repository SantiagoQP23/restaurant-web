import restaurantApi from "@/app/api/restaurant-api";
import type {
  PaymentProof,
  Transaction,
  TransactionFilters,
  TransactionList,
} from "../models/transaction.model";

export class TransactionsService {
  static async getAll(filters: TransactionFilters) {
    const { data } = await restaurantApi.get<TransactionList>("/transactions", {
      params: filters,
    });
    return data;
  }

  static async getById(id: number) {
    const { data } = await restaurantApi.get<Transaction>(`/transactions/${id}`);
    return data;
  }

  static async changeAccount(id: number, accountId: number) {
    const { data } = await restaurantApi.patch<Transaction>(
      `/transactions/${id}`,
      { accountId },
    );
    return data;
  }

  static async approve(id: number) {
    const { data } = await restaurantApi.post<Transaction>(
      `/transactions/${id}/approve`,
    );
    return data;
  }

  static async reject(id: number, reason: string) {
    const { data } = await restaurantApi.post<Transaction>(
      `/transactions/${id}/reject`,
      { reason },
    );
    return data;
  }

  static async getProofs(transactionId: number) {
    const { data } = await restaurantApi.get<PaymentProof[]>(
      `/payment-proofs/transaction/${transactionId}`,
    );
    return data;
  }

  static async uploadProof(transactionId: number, file: File) {
    const form = new FormData();
    form.append("transactionId", String(transactionId));
    form.append("file", file, file.name);
    const { data } = await restaurantApi.post<PaymentProof>(
      "/payment-proofs",
      form,
      { headers: { "Content-Type": "multipart/form-data" } },
    );
    return data;
  }
}
