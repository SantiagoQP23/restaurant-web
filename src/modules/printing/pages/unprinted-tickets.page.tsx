import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "@tanstack/react-router";
import dayjs from "dayjs";
import { toast } from "sonner";
import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { orderName } from "@/modules/orders/models/order-labels";
import {
  ticketSummary,
  useTicketActions,
  useUnprintedTickets,
  type UnprintedTicket,
} from "../hooks/useTickets";
import { PrintDialog } from "../components/print-dialog.component";
import { TicketComanda } from "../components/receipts.component";

/** Tickets por imprimir: every pending ticket of the open orders. */
export const UnprintedTicketsPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { tickets, isLoading } = useUnprintedTickets();
  const { markPrinted, skip } = useTicketActions();
  const [printing, setPrinting] = useState<UnprintedTicket[] | null>(null);

  const skipAll = (ids: string[]) =>
    skip.mutate(ids, {
      onError: () =>
        toast.error(
          t("orders.unprintedTickets.skipSelectedError", { count: ids.length }),
        ),
    });

  return (
    <div className="flex flex-col gap-6 p-6 md:p-10">
      <header className="flex flex-wrap items-center gap-3">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t("appCommon.actions.back")}
          onClick={() => navigate({ to: "/app/orders" })}
        >
          <ArrowLeft />
        </Button>
        <h1 className="flex-1 text-2xl font-semibold">
          {t("orders.unprintedTickets.title")}
        </h1>
        {tickets.length > 0 && (
          <>
            <Button
              variant="outline"
              disabled={skip.isPending}
              onClick={() => skipAll(tickets.map((u) => u.ticket.id))}
            >
              {t("printWeb.skipAll")}
            </Button>
            <Button onClick={() => setPrinting(tickets)}>
              <Printer data-icon="inline-start" />
              {t("printWeb.printAll", { count: tickets.length })}
            </Button>
          </>
        )}
      </header>
      {isLoading ? (
        <Skeleton className="h-40" />
      ) : tickets.length === 0 ? (
        <p className="text-muted-foreground">
          {t("orders.unprintedTickets.empty")}
        </p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {tickets.map((item) => (
            <Card key={item.ticket.id}>
              <CardContent className="grid gap-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">
                    {orderName(t, item.order)} ·{" "}
                    {t(`orders.comanda.ticketType.${item.ticket.type}`)}
                  </span>
                  <span className="text-muted-foreground">
                    {dayjs(item.ticket.createdAt).format("HH:mm")}
                  </span>
                </div>
                <p className="text-muted-foreground">
                  {ticketSummary(item.ticket)}
                </p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setPrinting([item])}
                  >
                    <Printer data-icon="inline-start" />
                    {t("orders.tickets.print")}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={skip.isPending}
                    onClick={() => skipAll([item.ticket.id])}
                  >
                    {t("orders.tickets.skip")}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <PrintDialog
        open={!!printing}
        title={t("orders.options.printComanda")}
        onClose={() => setPrinting(null)}
        onPrinted={() => {
          printing?.forEach((item) => markPrinted.mutate(item.ticket.id));
          setPrinting(null);
        }}
      >
        {printing?.map((item) => (
          <TicketComanda
            key={item.ticket.id}
            ticket={item.ticket}
            order={item.order}
          />
        ))}
      </PrintDialog>
    </div>
  );
};
