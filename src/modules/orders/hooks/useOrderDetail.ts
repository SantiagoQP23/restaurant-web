import { useQuery } from "@tanstack/react-query";
import restaurantApi from "@/app/api/restaurant-api";
import { useInvalidateOnSyncEvents } from "@/shared/hooks/useInvalidateOnSyncEvents";
import type { Order } from "@/core/orders/models/order.model";
import type { OrderHistoryRespDto } from "@/core/orders/dto/order-history-resp.dto";
import type { OrderHistoryFiltersDto } from "@/core/orders/dto/order-history-filters.dto";
import { useOrdersStore } from "../store/orders.store";

export const orderKeys = {
  all: ["order"] as const,
  one: (id: string) => ["order", id] as const,
  history: (filters: OrderHistoryFiltersDto) =>
    ["order", "history", filters] as const,
};

export const fetchOrder = async (id: string) =>
  (await restaurantApi.get<Order>(`/orders/${id}`)).data;

/**
 * One order: the open orders list already has it live (socket), a closed
 * one (from the history) is fetched.
 */
export const useOrderDetail = (id: string) => {
  const live = useOrdersStore((state) =>
    state.orders.find((order) => order.id === id),
  ) as unknown as Order | undefined;
  const query = useQuery({
    queryKey: orderKeys.one(id),
    queryFn: () => fetchOrder(id),
    enabled: !!id,
  });
  useInvalidateOnSyncEvents(["order", "bill"], [orderKeys.one(id)]);
  // The live copy wins while the order is open: it follows every change.
  const order = live ?? query.data;
  return { order, isLoading: !order && query.isLoading, error: query.error };
};

/** Orders of a day range (Historial), like the app's useOrderHistory. */
export const useOrderHistory = (filters: OrderHistoryFiltersDto) =>
  useQuery({
    queryKey: orderKeys.history(filters),
    queryFn: async () =>
      (
        await restaurantApi.get<OrderHistoryRespDto>("/orders", {
          params: { ...filters, period: "custom" },
        })
      ).data,
    placeholderData: (previous) => previous,
  });
