import type { TFunction } from "i18next";
import type { BadgeVariant } from "@/shared/components/ui/badge";
import { OrderStatus } from "@/core/orders/enums/order-status.enum";
import { OrderType } from "@/core/orders/enums/order-type.enum";
import { OrderPaymentStatus } from "@/core/orders/enums/order-payment-status.enum";
import { OrderDetailStatus } from "@/core/orders/models/order-detail.model";
import type { Order } from "@/core/orders/models/order.model";

const STATUS_KEY: Record<string, string> = {
  PENDING: "pending",
  IN_PROGRESS: "inProgress",
  READY: "ready",
  DELIVERED: "delivered",
  CANCELLED: "cancelled",
};

/** Pendiente, En progreso… for an order or one of its items. */
export const statusText = (
  t: TFunction,
  status: OrderStatus | OrderDetailStatus,
) => t(`appCommon.status.${STATUS_KEY[status] ?? "pending"}`);

export const statusVariant = (
  status: OrderStatus | OrderDetailStatus,
): BadgeVariant => {
  switch (status) {
    case OrderDetailStatus.PENDING:
      return "warning";
    case OrderDetailStatus.IN_PROGRESS:
      return "info";
    case OrderDetailStatus.READY:
      return "success";
    case OrderDetailStatus.CANCELLED:
      return "error";
    default:
      return "neutral";
  }
};

export const paymentText = (t: TFunction, status: OrderPaymentStatus) =>
  status === OrderPaymentStatus.PAID
    ? t("appCommon.status.paid")
    : status === OrderPaymentStatus.PARTIALLY_PAID
      ? t("posWeb.partiallyPaid")
      : t("appCommon.status.unpaid");

export const paymentVariant = (status: OrderPaymentStatus): BadgeVariant =>
  status === OrderPaymentStatus.PAID
    ? "success"
    : status === OrderPaymentStatus.PARTIALLY_PAID
      ? "info"
      : "warning";

export const orderTypeText = (t: TFunction, type: OrderType) =>
  type === OrderType.TAKE_AWAY
    ? t("appCommon.orderType.takeAway")
    : t("appCommon.orderType.inPlace");

/** "Mesa 3" or "Para llevar". */
export const orderPlace = (
  t: TFunction,
  order: Pick<Order, "table" | "type">,
) =>
  order.table && order.type !== OrderType.TAKE_AWAY
    ? t("tables.card.table", { name: order.table.name })
    : t("appCommon.orderType.takeAway");

/** "Pedido #12 · Mesa 3" for summaries (authorization, merge). */
export const orderName = (t: TFunction, order: Order) =>
  `${t("orders.details.orderNumber", { num: order.num })} · ${orderPlace(t, order)}`;
