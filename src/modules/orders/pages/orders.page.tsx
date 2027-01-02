import { useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useUnprintedTickets } from "@/modules/printing/hooks/useTickets";
import { useTranslation } from "react-i18next";
import { History, Lock, Plus, ShoppingBag, Printer } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Chip } from "@/shared/components/ui/chip";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/shared/components/ui/empty";
import { OrderStatus } from "@/shared/models/order.model";
import { useAuthStore } from "@/modules/auth/store/auth.store";
import { useIsAdmin } from "@/modules/auth/hooks/useIsAdmin";
import { useOrdersStore } from "../store/orders.store";
import { OrderCard } from "../components/order-card.component";
import { useOrderActions } from "../hooks/useOrderActions";
import { statusText } from "../models/order-labels";

const FILTERS = [
  "all",
  OrderStatus.PENDING,
  OrderStatus.IN_PROGRESS,
  OrderStatus.READY,
  OrderStatus.DELIVERED,
] as const;

/** Open orders, live over the socket. A card opens the order's page. */
export const OrdersPage = () => {
  const { t } = useTranslation();
  const { tickets: unprinted } = useUnprintedTickets();
  const navigate = useNavigate();
  const isAdmin = useIsAdmin();
  const userId = useAuthStore((state) => state.user?.id);
  const orders = useOrdersStore((state) => state.orders);
  const { closeOrders } = useOrderActions();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [closing, setClosing] = useState(false);

  const visible = useMemo(
    () =>
      filter === "all"
        ? orders
        : orders.filter((order) => order.status === filter),
    [filter, orders],
  );
  // Paid and delivered: nothing left to do but close them.
  const closable = orders.filter(
    (order) => order.isPaid && order.status === OrderStatus.DELIVERED,
  );
  const mine = closable.filter((order) => order.user?.id === userId);
  const closeCount = isAdmin ? closable.length : mine.length;

  const close = (scope: "mine" | "all") =>
    closeOrders.mutate({ scope }, { onSuccess: () => setClosing(false) });

  return (
    <div className="flex min-h-svh flex-col gap-6 p-6 md:p-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{t("orders.list.title")}</h1>
          <p className="text-sm text-muted-foreground">
            {t("ordersWeb.subtitle")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {closeCount > 0 && (
            <Button variant="outline" onClick={() => setClosing(true)}>
              <Lock data-icon="inline-start" />
              {t("orders.closePaid.button", { count: closeCount })}
            </Button>
          )}
          {unprinted.length > 0 && (
            <Button variant="outline" asChild>
              <Link to="/app/orders/unprinted">
                <Printer data-icon="inline-start" />
                {t("orders.pendingStatus.unprinted", {
                  count: unprinted.length,
                })}
              </Link>
            </Button>
          )}
          <Button variant="outline" asChild>
            <Link to="/app/orders/history">
              <History data-icon="inline-start" />
              {t("ordersWeb.history")}
            </Link>
          </Button>
          <Button asChild>
            <Link to="/app/orders/new">
              <Plus data-icon="inline-start" />
              {t("posWeb.newOrder")}
            </Link>
          </Button>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((status) => (
          <Chip
            key={status}
            selected={filter === status}
            onClick={() => setFilter(status)}
          >
            {status === "all"
              ? t("orders.list.filter.all")
              : statusText(t, status as never)}
          </Chip>
        ))}
      </div>
      {orders.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ShoppingBag />
            </EmptyMedia>
            <EmptyTitle>{t("orders.list.noOrders")}</EmptyTitle>
            <EmptyDescription>
              {t("orders.list.noOrdersDescription")}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {visible.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              onClick={() =>
                navigate({
                  to: "/app/orders/$orderId",
                  params: { orderId: order.id },
                })
              }
            />
          ))}
        </div>
      )}

      <Dialog open={closing} onOpenChange={setClosing}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("orders.closePaid.title")}</DialogTitle>
            <DialogDescription>
              {t("orders.closePaid.message", { count: closeCount })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="sm:flex-col sm:items-stretch">
            {mine.length > 0 && (
              <Button
                variant={isAdmin ? "outline" : "default"}
                disabled={closeOrders.isLoading}
                onClick={() => close("mine")}
              >
                {t("orders.closePaid.onlyMine", { count: mine.length })}
              </Button>
            )}
            {isAdmin && (
              <Button
                disabled={closeOrders.isLoading}
                onClick={() => close("all")}
              >
                {t("orders.closePaid.all", { count: closable.length })}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
