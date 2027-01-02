import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "@tanstack/react-router";
import { Plus, Split } from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { formatCurrency } from "@/shared/lib/utils";
import type { Order } from "@/core/orders/models/order.model";
import { getBillAmountDue } from "@/core/orders/utils/bill-payment.util";
import { useOrderBills } from "../hooks/useBills";
import { billStatus, billTitle } from "../models/bill-labels";
import { getSplittableDetails } from "../store/split-bill.store";
import { NewBillDialog } from "./new-bill-dialog.component";
import { SplitBillDialog } from "./split-bill-dialog.component";

/** Cuentas on the order page: its bills, plus new and split. */
export const OrderBillsCard = ({ order }: { order: Order }) => {
  const { t } = useTranslation();
  const { data } = useOrderBills(order.id);
  const bills = (data ?? order.bills ?? []).filter((b) => b.isActive !== false);
  const [open, setOpen] = useState<"new" | "split" | null>(null);
  const canBill =
    !order.isClosed && getSplittableDetails(order.details).length > 0;

  return (
    <Card>
      <CardContent className="grid gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-medium">{t("bills.list.title")}</h2>
          <span className="text-sm text-muted-foreground">{bills.length}</span>
        </div>
        {bills.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("bills.list.noBillsDescription")}
          </p>
        ) : (
          <div className="grid gap-2">
            {bills.map((bill) => {
              const status = billStatus(t, bill);
              const due = getBillAmountDue(bill);
              return (
                <Link
                  key={bill.id}
                  to="/app/bills/$billId"
                  params={{ billId: String(bill.id) }}
                  className="grid gap-1 rounded-md border px-3 py-2 text-sm transition-colors hover:bg-muted"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">
                      {billTitle(t, bill)}
                    </span>
                    <span className="font-medium tabular-nums">
                      {formatCurrency(Number(bill.total))}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={status.variant}>{status.text}</Badge>
                    {due > 0 && due < Number(bill.total) && (
                      <span className="text-xs text-muted-foreground">
                        {t("bills.details.remaining")}: {formatCurrency(due)}
                      </span>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
        {canBill && (
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={() => setOpen("new")}>
              <Plus data-icon="inline-start" />
              {t("bills.newBill.title")}
            </Button>
            <Button variant="outline" onClick={() => setOpen("split")}>
              <Split data-icon="inline-start" />
              {t("bills.split.title")}
            </Button>
          </div>
        )}
      </CardContent>
      <NewBillDialog
        order={order}
        open={open === "new"}
        onClose={() => setOpen(null)}
        onCreated={() => setOpen(null)}
      />
      <SplitBillDialog
        order={order}
        open={open === "split"}
        onClose={() => setOpen(null)}
      />
    </Card>
  );
};
