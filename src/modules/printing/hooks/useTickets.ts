import { useMemo } from "react";
import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import restaurantApi from "@/app/api/restaurant-api";
import { useInvalidateOnSyncEvents } from "@/shared/hooks/useInvalidateOnSyncEvents";
import type { Ticket } from "@/core/tickets/models/ticket.model";
import type { Order } from "@/core/orders/models/order.model";
import { useOrdersStore } from "@/modules/orders/store/orders.store";

// Same endpoints as fast-serve-app core/tickets/services/tickets.service.ts.
export const TicketsService = {
  byOrder: async (orderId: string) =>
    (await restaurantApi.get<Ticket[]>(`/tickets/order/${orderId}`)).data,
  markPrinted: async (ticketId: string) =>
    (await restaurantApi.patch<Ticket>(`/tickets/${ticketId}/printed`)).data,
  skip: async (ticketIds: string[]) =>
    (await restaurantApi.patch<Ticket[]>(`/tickets/skip`, { ticketIds })).data,
};

export const ticketKeys = {
  all: ["tickets"] as const,
  byOrder: (orderId: string) => ["tickets", orderId] as const,
};

export const isPendingTicket = (ticket: Ticket) =>
  !ticket.printed && !ticket.skipped;

/** An order's kitchen tickets, newest first. */
export const useOrderTickets = (orderId: string) => {
  useInvalidateOnSyncEvents(["ticket", "order"], [ticketKeys.byOrder(orderId)]);
  return useQuery({
    queryKey: ticketKeys.byOrder(orderId),
    queryFn: () => TicketsService.byOrder(orderId),
    enabled: !!orderId,
  });
};

export interface UnprintedTicket {
  ticket: Ticket;
  order: Order;
}

/**
 * Tickets neither printed nor skipped of the open orders, oldest first (the
 * app keeps them from the sync snapshot; the web asks per open order).
 */
export const useUnprintedTickets = () => {
  const orders = useOrdersStore((state) => state.orders) as unknown as Order[];
  const open = useMemo(() => orders.filter((o) => !o.isClosed), [orders]);
  useInvalidateOnSyncEvents(["ticket", "order"], [ticketKeys.all]);
  return useQueries({
    queries: open.map((order) => ({
      queryKey: ticketKeys.byOrder(order.id),
      queryFn: () => TicketsService.byOrder(order.id),
      staleTime: 10000,
    })),
    combine: (results) => {
      const tickets: UnprintedTicket[] = [];
      results.forEach((result, i) =>
        (result.data ?? [])
          .filter(isPendingTicket)
          .forEach((ticket) => tickets.push({ ticket, order: open[i] })),
      );
      tickets.sort(
        (a, b) =>
          new Date(a.ticket.createdAt).getTime() -
          new Date(b.ticket.createdAt).getTime(),
      );
      return { tickets, isLoading: results.some((r) => r.isLoading) };
    },
  });
};

export const useTicketActions = () => {
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: ticketKeys.all });
  return {
    markPrinted: useMutation({
      mutationFn: TicketsService.markPrinted,
      onSettled: refresh,
    }),
    skip: useMutation({ mutationFn: TicketsService.skip, onSettled: refresh }),
  };
};

export const ticketStatus = (t: (k: string) => string, ticket: Ticket) =>
  ticket.printed
    ? { text: t("orders.tickets.printed"), variant: "success" as const }
    : ticket.skipped
      ? { text: t("orders.tickets.skipped"), variant: "neutral" as const }
      : { text: t("orders.tickets.notPrinted"), variant: "warning" as const };

export const ticketSummary = (ticket: Ticket) =>
  ticket.items
    .map((item) => `${Number(item.quantity)} ${item.productName}`)
    .join(", ");
