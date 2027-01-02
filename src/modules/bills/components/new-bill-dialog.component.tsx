import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { formatCurrency } from "@/shared/lib/utils";
import type { Order } from "@/core/orders/models/order.model";
import {
  formatQuantity,
  getUnbilledQty,
  roundQty,
} from "@/core/orders/utils/bill-split.util";
import { generateIdempotencyKey } from "@/helpers/idempotency";
import { QuantityStepper } from "@/modules/pos/components/quantity-stepper.component";
import {
  getSplitDetailName,
  getSplittableDetails,
} from "../store/split-bill.store";
import { useBillActions } from "../hooks/useBills";

const NewBillForm = ({
  order,
  onDone,
  onCreated,
}: {
  order: Order;
  onDone: () => void;
  onCreated: () => void;
}) => {
  const { t } = useTranslation();
  const { createBill } = useBillActions();
  const details = useMemo(
    () => getSplittableDetails(order.details),
    [order.details],
  );
  // Every unbilled unit is on the new bill until taken off.
  const [qty, setQty] = useState<Record<string, number>>(() =>
    Object.fromEntries(details.map((d) => [d.id, getUnbilledQty(d)])),
  );
  const [label, setLabel] = useState("");
  const [idempotencyKey] = useState(generateIdempotencyKey);
  const lines = details
    .map((detail) => ({ detail, quantity: qty[detail.id] ?? 0 }))
    .filter((line) => line.quantity > 0);
  const total = lines.reduce(
    (sum, line) => sum + line.quantity * Number(line.detail.price),
    0,
  );
  const allSelected = details.every(
    (d) => (qty[d.id] ?? 0) === getUnbilledQty(d),
  );

  const create = () =>
    createBill.mutate(
      {
        idempotencyKey,
        orderId: order.id,
        ...(label.trim() && { label: label.trim() }),
        details: lines.map((line) => ({
          orderDetailId: line.detail.id,
          quantity: line.quantity,
        })),
      },
      { onSuccess: onCreated },
    );

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t("bills.newBill.title")}</DialogTitle>
        <DialogDescription>
          {t("bills.newBill.orderNumber", { number: order.num })}
        </DialogDescription>
      </DialogHeader>
      {details.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          {t("bills.newBill.allItemsBilled")}
        </p>
      ) : (
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="bill-label">{t("bills.split.rename")}</Label>
            <Input
              id="bill-label"
              value={label}
              placeholder={t("bills.split.namePlaceholder")}
              onChange={(event) => setLabel(event.target.value)}
            />
          </div>
          <label className="flex items-center gap-2 text-sm font-medium">
            <Checkbox
              checked={allSelected}
              onCheckedChange={(on) =>
                setQty(
                  Object.fromEntries(
                    details.map((d) => [d.id, on ? getUnbilledQty(d) : 0]),
                  ),
                )
              }
            />
            {t("bills.newBill.selectAllItems")}
          </label>
          <div className="grid max-h-[50vh] divide-y overflow-y-auto rounded-md border">
            {details.map((detail) => {
              const unbilled = getUnbilledQty(detail);
              const value = qty[detail.id] ?? 0;
              const whole = Number.isInteger(unbilled);
              return (
                <div
                  key={detail.id}
                  className="flex items-center gap-3 px-3 py-2 text-sm"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">
                      {getSplitDetailName(detail)}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {formatQuantity(unbilled)} {t("bills.newBill.available")}{" "}
                      · {formatCurrency(Number(detail.price))}
                    </div>
                  </div>
                  {whole ? (
                    <QuantityStepper
                      size="xs"
                      value={value}
                      min={0}
                      max={unbilled}
                      label={detail.product.name}
                      onChange={(next) =>
                        setQty((current) => ({ ...current, [detail.id]: next }))
                      }
                    />
                  ) : (
                    <Checkbox
                      checked={value > 0}
                      aria-label={detail.product.name}
                      onCheckedChange={(on) =>
                        setQty((current) => ({
                          ...current,
                          [detail.id]: on ? roundQty(unbilled) : 0,
                        }))
                      }
                    />
                  )}
                  <span className="w-20 text-right tabular-nums">
                    {formatCurrency(value * Number(detail.price))}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
      <DialogFooter>
        <Button variant="outline" onClick={onDone}>
          {t("appCommon.actions.cancel")}
        </Button>
        <Button
          disabled={lines.length === 0 || createBill.isLoading}
          onClick={create}
        >
          {t("bills.newBill.createBill", { amount: formatCurrency(total) })}
        </Button>
      </DialogFooter>
    </>
  );
};

/** Nueva cuenta: which unbilled items (and how many) go on it. */
export const NewBillDialog = ({
  order,
  open,
  onClose,
  onCreated,
}: {
  order: Order;
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}) => (
  <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
    <DialogContent className="sm:max-w-lg">
      {open && (
        <NewBillForm order={order} onDone={onClose} onCreated={onCreated} />
      )}
    </DialogContent>
  </Dialog>
);
