import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Chip } from "@/shared/components/ui/chip";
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
import type { Bill } from "@/core/orders/models/bill.model";
import type { Order } from "@/core/orders/models/order.model";
import { OrderDetailStatus } from "@/core/orders/models/order-detail.model";
import { roundTo } from "@/core/common/utils/format.util";
import {
  isSameAmount,
  parseAmount,
} from "@/core/orders/utils/bill-payment.util";
import {
  formatQuantity,
  getUnbilledQty,
  roundQty,
} from "@/core/orders/utils/bill-split.util";
import { QuantityStepper } from "@/modules/pos/components/quantity-stepper.component";
import { getSplitDetailName } from "../store/split-bill.store";
import { useBillActions } from "../hooks/useBills";
import { billTitle } from "../models/bill-labels";

/** Cambiar nombre: an empty name shows the bill's number again. */
const RenameForm = ({ bill, onDone }: { bill: Bill; onDone: () => void }) => {
  const { t } = useTranslation();
  const { updateBill } = useBillActions();
  const [label, setLabel] = useState(bill.label ?? "");
  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        updateBill.mutate(
          { id: bill.id, label: label.trim() },
          { onSuccess: onDone },
        );
      }}
    >
      <DialogHeader>
        <DialogTitle>{t("bills.details.rename")}</DialogTitle>
        <DialogDescription>
          {billTitle(t, { ...bill, label: null })}
        </DialogDescription>
      </DialogHeader>
      <Input
        autoFocus
        aria-label={t("bills.split.rename")}
        value={label}
        placeholder={t("bills.split.namePlaceholder")}
        onChange={(event) => setLabel(event.target.value)}
      />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          {t("appCommon.actions.cancel")}
        </Button>
        <Button type="submit" disabled={updateBill.isLoading}>
          {t("appCommon.actions.save")}
        </Button>
      </DialogFooter>
    </form>
  );
};

/** Descuento: at most 10% of the subtotal, like the app. */
const DiscountForm = ({ bill, onDone }: { bill: Bill; onDone: () => void }) => {
  const { t } = useTranslation();
  const { updateBill } = useBillActions();
  const current = Number(bill.discount) || 0;
  const [text, setText] = useState(current > 0 ? current.toFixed(2) : "");
  const subtotal = Number(bill.subtotal);
  const five = roundTo(subtotal * 0.05, 2);
  const max = roundTo(subtotal * 0.1, 2);
  const value = text.trim() === "" ? 0 : parseAmount(text);
  const error = Number.isNaN(value)
    ? t("bills.alerts.invalidDiscount")
    : value > max && !isSameAmount(value, max)
      ? t("bills.alerts.maxDiscountAllowed", { amount: formatCurrency(max) })
      : null;
  const unchanged = !error && isSameAmount(value, current);
  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (error || unchanged) return;
        updateBill.mutate(
          { id: bill.id, discount: roundTo(value, 2) },
          { onSuccess: onDone },
        );
      }}
    >
      <DialogHeader>
        <DialogTitle>
          {current > 0
            ? t("bills.details.editDiscount")
            : t("bills.details.addDiscount")}
        </DialogTitle>
        <DialogDescription>
          {t("bills.details.subtotal")}: {formatCurrency(subtotal)}
        </DialogDescription>
      </DialogHeader>
      <div className="grid gap-2">
        <Label htmlFor="bill-discount">{t("bills.details.discount")}</Label>
        <Input
          id="bill-discount"
          autoFocus
          inputMode="decimal"
          value={text}
          placeholder="0.00"
          aria-invalid={!!error}
          onChange={(event) => setText(event.target.value)}
        />
        <div className="flex flex-wrap gap-2">
          <Chip selected={isSameAmount(value, 0)} onClick={() => setText("")}>
            {formatCurrency(0)}
          </Chip>
          <Chip
            selected={isSameAmount(value, five)}
            onClick={() => setText(five.toFixed(2))}
          >
            5% · {formatCurrency(five)}
          </Chip>
          <Chip
            selected={isSameAmount(value, max)}
            onClick={() => setText(max.toFixed(2))}
          >
            10% · {formatCurrency(max)}
          </Chip>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          {t("appCommon.actions.cancel")}
        </Button>
        <Button
          type="submit"
          disabled={!!error || unchanged || updateBill.isLoading}
        >
          {t("appCommon.actions.save")}
        </Button>
      </DialogFooter>
    </form>
  );
};

/**
 * Editar cuenta (order bills): how many of each order item this bill has,
 * up to what it has now plus what no bill has yet.
 */
const EditItemsForm = ({
  bill,
  order,
  onDone,
}: {
  bill: Bill;
  order: Order;
  onDone: () => void;
}) => {
  const { t } = useTranslation();
  const { editBill } = useBillActions();
  const inBill = useMemo(() => {
    const map = new Map<string, number>();
    bill.details.forEach((d) => {
      if (d.orderDetail?.id)
        map.set(
          d.orderDetail.id,
          (map.get(d.orderDetail.id) ?? 0) + Number(d.quantity),
        );
    });
    return map;
  }, [bill.details]);
  const rows = useMemo(
    () =>
      order.details
        .filter(
          (d) =>
            !d.parentDetailId &&
            d.status !== OrderDetailStatus.CANCELLED &&
            ((inBill.get(d.id) ?? 0) > 0 || getUnbilledQty(d) > 0),
        )
        .map((detail) => ({
          detail,
          max: roundQty((inBill.get(detail.id) ?? 0) + getUnbilledQty(detail)),
        })),
    [order.details, inBill],
  );
  const [qty, setQty] = useState<Record<string, number>>(() =>
    Object.fromEntries(
      rows.map((r) => [r.detail.id, inBill.get(r.detail.id) ?? 0]),
    ),
  );
  const lines = rows.filter((r) => (qty[r.detail.id] ?? 0) > 0);
  const total = lines.reduce(
    (sum, r) => sum + (qty[r.detail.id] ?? 0) * Number(r.detail.price),
    0,
  );
  return (
    <>
      <DialogHeader>
        <DialogTitle>{t("bills.editBill.title")}</DialogTitle>
        <DialogDescription>{billTitle(t, bill)}</DialogDescription>
      </DialogHeader>
      <div className="grid max-h-[55vh] divide-y overflow-y-auto rounded-md border">
        {rows.map(({ detail, max }) => {
          const value = qty[detail.id] ?? 0;
          const whole = Number.isInteger(max);
          return (
            <div
              key={detail.id}
              className="flex items-center gap-3 px-3 py-2 text-sm"
            >
              <div className="min-w-0 flex-1">
                <div className="font-medium">{getSplitDetailName(detail)}</div>
                <div className="text-xs text-muted-foreground">
                  {formatQuantity(max)} {t("bills.newBill.available")} ·{" "}
                  {formatCurrency(Number(detail.price))}
                </div>
              </div>
              <QuantityStepper
                size="xs"
                value={value}
                min={0}
                max={whole ? max : Math.ceil(max)}
                label={detail.product.name}
                onChange={(next) =>
                  setQty((current) => ({
                    ...current,
                    [detail.id]: Math.min(next, max),
                  }))
                }
              />
              <span className="w-20 text-right tabular-nums">
                {formatCurrency(value * Number(detail.price))}
              </span>
            </div>
          );
        })}
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onDone}>
          {t("appCommon.actions.cancel")}
        </Button>
        <Button
          disabled={lines.length === 0 || editBill.isLoading}
          onClick={() =>
            editBill.mutate(
              {
                billId: bill.id,
                details: lines.map((r) => ({
                  orderDetailId: r.detail.id,
                  quantity: qty[r.detail.id],
                })),
              },
              { onSuccess: onDone },
            )
          }
        >
          {t("bills.editBill.saveBill", { amount: formatCurrency(total) })}
        </Button>
      </DialogFooter>
    </>
  );
};

type Props = { bill: Bill; open: boolean; onClose: () => void };

export const RenameBillDialog = ({ bill, open, onClose }: Props) => (
  <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
    <DialogContent className="sm:max-w-md">
      {open && <RenameForm bill={bill} onDone={onClose} />}
    </DialogContent>
  </Dialog>
);

export const DiscountDialog = ({ bill, open, onClose }: Props) => (
  <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
    <DialogContent className="sm:max-w-md">
      {open && <DiscountForm bill={bill} onDone={onClose} />}
    </DialogContent>
  </Dialog>
);

export const EditBillItemsDialog = ({
  bill,
  order,
  open,
  onClose,
}: Props & { order: Order | undefined }) => (
  <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
    <DialogContent className="sm:max-w-lg">
      {open && order && (
        <EditItemsForm bill={bill} order={order} onDone={onClose} />
      )}
    </DialogContent>
  </Dialog>
);
