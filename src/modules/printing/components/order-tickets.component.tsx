import { useState } from "react";
import { useTranslation } from "react-i18next";
import dayjs from "dayjs";
import { toast } from "sonner";
import { Printer } from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import type { Order } from "@/core/orders/models/order.model";
import type { Ticket } from "@/core/tickets/models/ticket.model";
import {
  isPendingTicket,
  ticketStatus,
  ticketSummary,
  useOrderTickets,
  useTicketActions,
} from "../hooks/useTickets";
import { PrintDialog } from "./print-dialog.component";
import { TicketComanda } from "./receipts.component";

/** Comandas of one order: print, reprint or skip each ticket. */
export const OrderTicketsCard = ({ order }: { order: Order }) => {
  const { t } = useTranslation();
  const { data: tickets = [], isError } = useOrderTickets(order.id);
  const { markPrinted, skip } = useTicketActions();
  const [printing, setPrinting] = useState<Ticket | null>(null);
  const sorted = [...tickets].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  return (
    <Card>
      <CardContent className="grid gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-medium">{t("printWeb.comandas")}</h2>
          <span className="text-sm text-muted-foreground">
            {tickets.length}
          </span>
        </div>
        {isError ? (
          <p className="text-sm text-destructive">
            {t("orders.tickets.loadError")}
          </p>
        ) : sorted.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("orders.tickets.noTickets")}
          </p>
        ) : (
          <div className="grid divide-y">
            {sorted.map((ticket) => {
              const status = ticketStatus(t, ticket);
              const pending = isPendingTicket(ticket);
              return (
                <div key={ticket.id} className="grid gap-1 py-2 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">
                      {t(`orders.comanda.ticketType.${ticket.type}`)} ·{" "}
                      {dayjs(ticket.createdAt).format("HH:mm")}
                    </span>
                    <Badge variant={status.variant}>{status.text}</Badge>
                  </div>
                  <p className="line-clamp-2 text-xs text-muted-foreground">
                    {ticketSummary(ticket)}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => setPrinting(ticket)}
                    >
                      <Printer data-icon="inline-start" />
                      {ticket.printed
                        ? t("orders.tickets.reprint")
                        : t("orders.tickets.print")}
                    </Button>
                    {pending && (
                      <Button
                        size="xs"
                        variant="ghost"
                        disabled={skip.isPending}
                        onClick={() =>
                          skip.mutate([ticket.id], {
                            onError: () =>
                              toast.error(
                                t("orders.unprintedTickets.skipError"),
                              ),
                          })
                        }
                      >
                        {t("orders.tickets.skip")}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
      <PrintDialog
        open={!!printing}
        title={t("orders.options.printComanda")}
        onClose={() => setPrinting(null)}
        onPrinted={() => {
          if (printing && !printing.printed) markPrinted.mutate(printing.id);
          setPrinting(null);
        }}
      >
        {printing && <TicketComanda ticket={printing} order={order} />}
      </PrintDialog>
    </Card>
  );
};
