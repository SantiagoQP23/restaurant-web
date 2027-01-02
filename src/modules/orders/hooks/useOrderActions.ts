import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { useWebsocketEventEmitter } from "@/shared/hooks/useWebsocketEventEmmitter";
import {
  socketErrorMessage,
  type SocketErrorResponse,
} from "@/shared/lib/errors/socket-error-message";
import type { Order as WebOrder } from "@/shared/models/order.model";
import { isAuthorizationError } from "@/core/orders/authorization/authorization-code.model";
import { OrderSocketEvent } from "@/core/orders/enums/socket-events.enum";
import type { Order } from "@/core/orders/models/order.model";
import type {
  AddOrderDetailsDto,
  CloseOrdersDto,
  CloseOrdersResp,
  DeleteOrderDetailDto,
  DeleteOrderDto,
  MergeOrderDto,
  MergeOrderResp,
  ReplaceOrderDetailDto,
  UpdateOrderDetailDto,
  UpdateOrderDetailsDto,
  UpdateOrderDto,
  UpdateOrderResp,
} from "@/core/orders/dto/update-order.dto";
import { useOrdersStore } from "../store/orders.store";
import { orderKeys } from "./useOrderDetail";

/**
 * Order actions over the socket, like the app's useOrders (online only on
 * the web, plan decision 12). Each answer updates the open orders list and
 * the order's page. The code dialog shows authorization errors itself.
 */
export const useOrderActions = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const updateInStore = useOrdersStore((state) => state.updateOrder);
  const deleteFromStore = useOrdersStore((state) => state.deleteOrder);

  const apply = (order?: Order | null) => {
    if (!order?.id) return;
    if (order.isClosed) deleteFromStore(order.id);
    else updateInStore(order as unknown as WebOrder);
    queryClient.setQueryData(orderKeys.one(order.id), order);
  };
  const onError = (resp: SocketErrorResponse) => {
    if (isAuthorizationError(resp.code)) return;
    toast.error(socketErrorMessage(resp));
  };
  const withOrder = {
    onSuccess: (resp: { data?: UpdateOrderResp }) => apply(resp.data?.order),
    onError,
  };

  const updateOrder = useWebsocketEventEmitter<Order, UpdateOrderDto>(
    OrderSocketEvent.updateOrder,
    { onSuccess: (resp) => apply(resp.data), onError },
  );
  const updateOrderDetail = useWebsocketEventEmitter<
    UpdateOrderResp,
    UpdateOrderDetailDto
  >(OrderSocketEvent.updateOrderDetail, withOrder);
  const updateOrderDetails = useWebsocketEventEmitter<
    UpdateOrderResp,
    UpdateOrderDetailsDto
  >(OrderSocketEvent.updateOrderDetails, withOrder);
  const addOrderDetails = useWebsocketEventEmitter<
    UpdateOrderResp,
    AddOrderDetailsDto
  >(OrderSocketEvent.addOrderDetails, withOrder);
  const removeOrderDetail = useWebsocketEventEmitter<
    UpdateOrderResp,
    DeleteOrderDetailDto
  >(OrderSocketEvent.deleteOrderDetail, withOrder);
  const replaceOrderDetail = useWebsocketEventEmitter<
    UpdateOrderResp,
    ReplaceOrderDetailDto
  >(OrderSocketEvent.replaceOrderDetail, withOrder);
  const mergeOrder = useWebsocketEventEmitter<MergeOrderResp, MergeOrderDto>(
    OrderSocketEvent.mergeOrder,
    {
      onSuccess: (resp) => {
        if (resp.data?.mergedOrder?.id) {
          deleteFromStore(resp.data.mergedOrder.id);
          queryClient.removeQueries({
            queryKey: orderKeys.one(resp.data.mergedOrder.id),
          });
        }
        apply(resp.data?.order);
      },
      onError,
    },
  );
  const closeOrders = useWebsocketEventEmitter<CloseOrdersResp, CloseOrdersDto>(
    OrderSocketEvent.closeOrders,
    {
      onSuccess: (resp) => {
        const ids = resp.data?.closedOrderIds ?? [];
        ids.forEach((id) => deleteFromStore(id));
        toast.success(t("orders.closePaid.success", { count: ids.length }));
        queryClient.invalidateQueries({ queryKey: orderKeys.all });
      },
      onError,
    },
  );
  const deleteOrder = useWebsocketEventEmitter<Order, string | DeleteOrderDto>(
    OrderSocketEvent.deleteOrder,
    {
      onSuccess: (resp) => {
        if (resp.data?.id) deleteFromStore(resp.data.id);
        queryClient.invalidateQueries({ queryKey: ["bills"] });
      },
      onError,
    },
  );

  return {
    updateOrder,
    updateOrderDetail,
    updateOrderDetails,
    addOrderDetails,
    removeOrderDetail,
    replaceOrderDetail,
    mergeOrder,
    closeOrders,
    deleteOrder,
  };
};
