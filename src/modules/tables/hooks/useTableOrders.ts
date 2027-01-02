import { useMemo } from "react";
import { useOrdersStore } from "@/modules/orders/store/orders.store";

/**
 * Open orders of a table. A table is occupied when it has open orders (from
 * any waiter) or someone marked it occupied by hand (`isAvailable` false),
 * like the app's useTableStatus.
 */
export const useTableOrders = (tableId: string, isAvailable = true) => {
  const allOrders = useOrdersStore((state) => state.orders);

  const orders = useMemo(
    () =>
      allOrders.filter(
        (order) => order.table?.id === tableId && !order.isClosed,
      ),
    [allOrders, tableId],
  );
  const totalAmount = useMemo(
    () => orders.reduce((sum, order) => sum + Number(order.total), 0),
    [orders],
  );

  return {
    orders,
    tableOrders: orders,
    totalAmount,
    hasOrders: orders.length > 0,
    isOccupied: orders.length > 0 || !isAvailable,
  };
};
