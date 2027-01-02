import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { useWebsocketEventEmitter } from "@/shared/hooks/useWebsocketEventEmmitter";
import { socketErrorMessage } from "@/shared/lib/errors/socket-error-message";
import type { CreateOrderDto } from "@/core/orders/dto/create-order.dto";
import type { Order } from "@/core/orders/models/order.model";

/**
 * Creates an order through the socket, like the app. The draft's
 * idempotency key makes a retry after a lost answer return the same order.
 */
export const useCreateOrder = () => {
  const { t } = useTranslation();
  return useWebsocketEventEmitter<Order, CreateOrderDto>("create-order", {
    onError: (resp) =>
      toast.error(socketErrorMessage(resp, t("posWeb.createError"))),
  });
};
