import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import restaurantApi from "@/app/api/restaurant-api";
import { useWebsocketEventEmitter } from "@/shared/hooks/useWebsocketEventEmmitter";
import { useInvalidateOnSyncEvents } from "@/shared/hooks/useInvalidateOnSyncEvents";
import {
  socketErrorMessage,
  type SocketErrorResponse,
} from "@/shared/lib/errors/socket-error-message";
import { OrderSocketEvent } from "@/core/orders/enums/socket-events.enum";
import type { Bill } from "@/core/orders/models/bill.model";
import type { Order } from "@/core/orders/models/order.model";
import type { CreateBillDto } from "@/core/orders/dto/create-bill.dto";
import type { CreateSaleDto } from "@/core/orders/dto/create-sale.dto";
import type { EditBillDto } from "@/core/orders/dto/edit-bill.dto";
import type { EditDirectBillDto } from "@/core/orders/dto/edit-direct-bill.dto";
import type { RemoveBillDto } from "@/core/orders/dto/remove-bill.dto";
import type { SplitBillsDto } from "@/core/orders/dto/split-bills.dto";
import type { UpdateBillDto } from "@/core/orders/dto/update-bill.dto";
import type { PayBillTransactionDto } from "@/core/orders/dto/pay-bill-transaction.dto";
import type { PayBillTransactionRespDto } from "@/core/orders/dto/pay-bill-transaction-resp.dto";
import type { BillListFiltersDto } from "@/core/orders/dto/bill-list-filters.dto";
import type { BillListResponseDto } from "@/core/orders/dto/bill-list-response.dto";
import { orderKeys } from "@/modules/orders/hooks/useOrderDetail";

export const billKeys = {
  all: ["bills"] as const,
  byOrder: (orderId: string) => ["bills", "order", orderId] as const,
  one: (id: number) => ["bills", "one", id] as const,
  list: (filters: BillListFiltersDto) => ["bills", "list", filters] as const,
};

/** An order's bills (GET /bills/order/:id), live on sync events. */
export const useOrderBills = (orderId: string) => {
  useInvalidateOnSyncEvents(["bill", "order"], [billKeys.byOrder(orderId)]);
  return useQuery({
    queryKey: billKeys.byOrder(orderId),
    queryFn: async () =>
      (await restaurantApi.get<Bill[]>(`/bills/order/${orderId}`)).data,
  });
};

export const useBill = (id: number) => {
  useInvalidateOnSyncEvents(["bill"], [billKeys.one(id)]);
  return useQuery({
    queryKey: billKeys.one(id),
    queryFn: async () => (await restaurantApi.get<Bill>(`/bills/${id}`)).data,
    retry: (count, error) =>
      (error as { response?: { status?: number } })?.response?.status !== 404 &&
      count < 3,
  });
};

/** Ventas: bills of a day range (GET /bills/list). */
export const useBillList = (filters: BillListFiltersDto) => {
  useInvalidateOnSyncEvents(["bill"], [["bills", "list"]]);
  return useQuery({
    queryKey: billKeys.list(filters),
    queryFn: async () =>
      (
        await restaurantApi.get<BillListResponseDto>("/bills/list", {
          params: filters,
        })
      ).data,
    placeholderData: (previous) => previous,
  });
};

/** Bill actions over the socket, like the app's useBills. */
export const useBillActions = () => {
  const queryClient = useQueryClient();
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: billKeys.all });
    queryClient.invalidateQueries({ queryKey: orderKeys.all });
    queryClient.invalidateQueries({ queryKey: ["transactions"] });
    queryClient.invalidateQueries({ queryKey: ["cashRegisters"] });
    queryClient.invalidateQueries({ queryKey: ["cashSession"] });
  };
  const onError = (resp: SocketErrorResponse) =>
    toast.error(socketErrorMessage(resp));
  const options = { onSuccess: refresh, onError };

  return {
    createBill: useWebsocketEventEmitter<Order, CreateBillDto>(
      OrderSocketEvent.createBill,
      options,
    ),
    splitBills: useWebsocketEventEmitter<
      { order: Order; bills: Bill[] },
      SplitBillsDto
    >(OrderSocketEvent.splitBills, options),
    createSale: useWebsocketEventEmitter<Bill, CreateSaleDto>(
      OrderSocketEvent.createSale,
      options,
    ),
    updateBill: useWebsocketEventEmitter<Order, UpdateBillDto>(
      OrderSocketEvent.updateBill,
      options,
    ),
    editBill: useWebsocketEventEmitter<
      { order: Order; bill: Bill },
      EditBillDto
    >(OrderSocketEvent.editBill, options),
    editDirectBill: useWebsocketEventEmitter<Bill, EditDirectBillDto>(
      OrderSocketEvent.editDirectBill,
      options,
    ),
    removeBill: useWebsocketEventEmitter<Order | null, RemoveBillDto>(
      OrderSocketEvent.deleteBill,
      options,
    ),
    // The payment dialog reports its own failure, so it stays open to retry.
    payBill: useWebsocketEventEmitter<
      PayBillTransactionRespDto,
      PayBillTransactionDto
    >(OrderSocketEvent.payBillTransaction, { onSuccess: refresh }),
    removeTransaction: useWebsocketEventEmitter<
      unknown,
      { transactionId: number }
    >(OrderSocketEvent.removeTransaction, options),
  };
};
