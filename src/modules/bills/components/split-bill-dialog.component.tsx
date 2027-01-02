import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Share2, Trash2, UserPlus, X } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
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
import type { SplitBillItemDto } from "@/core/orders/dto/split-bills.dto";
import { formatQuantity } from "@/core/orders/utils/bill-split.util";
import { generateIdempotencyKey } from "@/helpers/idempotency";
import { QuantityStepper } from "@/modules/pos/components/quantity-stepper.component";
import {
  MAX_SPLIT_PEOPLE,
  MIN_SPLIT_PEOPLE,
  getPersonQty,
  getPersonTotal,
  getSplitDetailName,
  getSplittableDetails,
  getUnassignedQty,
  useSplitBillStore,
} from "../store/split-bill.store";
import { useBillActions } from "../hooks/useBills";

/**
 * Dividir cuenta: one column per person, one row per item. A cell is what
 * that person has on their own; "Compartir" splits what's left of an item
 * equally between everyone. What nobody has stays on the order.
 */
const SplitForm = ({ order, onDone }: { order: Order; onDone: () => void }) => {
  const { t } = useTranslation();
  const { splitBills } = useBillActions();
  const [idempotencyKey] = useState(generateIdempotencyKey);
  const store = useSplitBillStore();
  const draft = { own: store.own, shared: store.shared };
  const details = useMemo(
    () => getSplittableDetails(order.details),
    [order.details],
  );
  const defaultLabel = (index: number) =>
    t("bills.split.personDefault", { number: index + 1 });

  useEffect(() => {
    const count = Math.min(
      Math.max(order.people ?? 0, MIN_SPLIT_PEOPLE),
      MAX_SPLIT_PEOPLE,
    );
    store.start(
      order.id,
      Array.from({ length: count }, (_, i) =>
        t("bills.split.personDefault", { number: i + 1 }),
      ),
    );
    return () => store.reset();
    // A fresh split each time the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order.id]);

  if (store.orderId !== order.id) return null;

  const bills: SplitBillItemDto[] = store.people
    .map((person) => ({
      label: person.label.trim(),
      details: details
        .map((detail) => ({
          orderDetailId: detail.id,
          quantity: getPersonQty(draft, person.key, detail.id),
        }))
        .filter((d) => d.quantity > 0),
    }))
    .filter((bill) => bill.details.length > 0);
  const assignedTotal = store.people.reduce(
    (sum, p) => sum + getPersonTotal(draft, p.key, details),
    0,
  );
  const unassignedCount = details.filter(
    (d) => getUnassignedQty(draft, d) > 0,
  ).length;

  const create = () =>
    splitBills.mutate(
      { idempotencyKey, orderId: order.id, bills },
      { onSuccess: onDone },
    );

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t("bills.split.title")}</DialogTitle>
        <DialogDescription>
          {t("bills.split.subtitle", { number: order.num })}
        </DialogDescription>
      </DialogHeader>
      <div className="max-h-[60vh] overflow-auto rounded-md border">
        <table className="w-full text-sm">
          <thead className="sticky top-0 z-10 bg-background">
            <tr className="border-b">
              <th className="min-w-52 px-3 py-2 text-left font-medium">
                {t("bills.details.products")}
              </th>
              {store.people.map((person, index) => (
                <th key={person.key} className="min-w-36 px-2 py-2">
                  <div className="flex items-center gap-1">
                    <Input
                      className="h-8"
                      value={person.label}
                      aria-label={t("bills.split.rename")}
                      onChange={(event) =>
                        store.renamePerson(person.key, event.target.value)
                      }
                      onBlur={(event) =>
                        !event.target.value.trim() &&
                        store.renamePerson(person.key, defaultLabel(index))
                      }
                    />
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      disabled={store.people.length <= MIN_SPLIT_PEOPLE}
                      aria-label={t("bills.split.removePerson")}
                      onClick={() => store.removePerson(person.key)}
                    >
                      <X />
                    </Button>
                  </div>
                </th>
              ))}
              <th className="px-2 py-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={store.people.length >= MAX_SPLIT_PEOPLE}
                  onClick={() =>
                    store.addPerson(defaultLabel(store.people.length))
                  }
                >
                  <UserPlus data-icon="inline-start" />
                  {t("bills.split.addPersonFull")}
                </Button>
              </th>
            </tr>
          </thead>
          <tbody>
            {details.map((detail) => {
              const unassigned = getUnassignedQty(draft, detail);
              const share = store.shared[detail.id];
              return (
                <tr key={detail.id} className="border-b last:border-b-0">
                  <td className="px-3 py-2 align-top">
                    <div className="font-medium">
                      {getSplitDetailName(detail)}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {formatCurrency(Number(detail.price))} ·{" "}
                      {unassigned > 0
                        ? t("bills.split.unassigned", {
                            quantity: formatQuantity(unassigned),
                          })
                        : t("bills.split.allAssigned")}
                    </div>
                    {share ? (
                      <Button
                        variant="link"
                        size="xs"
                        className="h-auto px-0"
                        onClick={() => store.unshare(detail.id)}
                      >
                        <Trash2 data-icon="inline-start" />
                        {t("bills.split.unshare")} (
                        {formatQuantity(share.units)})
                      </Button>
                    ) : (
                      unassigned > 0 && (
                        <Button
                          variant="link"
                          size="xs"
                          className="h-auto px-0"
                          onClick={() =>
                            store.setShare(detail.id, {
                              units: unassigned,
                              people: store.people.map((p) => p.key),
                            })
                          }
                        >
                          <Share2 data-icon="inline-start" />
                          {t("bills.split.share")}
                        </Button>
                      )
                    )}
                  </td>
                  {store.people.map((person) => {
                    const own = store.own[person.key]?.[detail.id] ?? 0;
                    const total = getPersonQty(draft, person.key, detail.id);
                    return (
                      <td key={person.key} className="px-2 py-2 align-top">
                        <div className="grid justify-items-center gap-1">
                          <QuantityStepper
                            size="xs"
                            value={own}
                            min={0}
                            max={Math.floor(own + unassigned)}
                            label={`${getSplitDetailName(detail)} · ${person.label}`}
                            onChange={(value) =>
                              store.setOwnQty(person.key, detail.id, value)
                            }
                          />
                          {total !== own && (
                            <span className="text-xs text-muted-foreground">
                              + {formatQuantity(total - own)}{" "}
                              {t("bills.split.sharedTag").toLowerCase()}
                            </span>
                          )}
                        </div>
                      </td>
                    );
                  })}
                  <td />
                </tr>
              );
            })}
          </tbody>
          <tfoot className="sticky bottom-0 bg-muted">
            <tr className="border-t font-medium">
              <td className="px-3 py-2">{t("bills.details.total")}</td>
              {store.people.map((person) => (
                <td
                  key={person.key}
                  className="px-2 py-2 text-center tabular-nums"
                >
                  {formatCurrency(getPersonTotal(draft, person.key, details))}
                </td>
              ))}
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
      {unassignedCount > 0 && (
        <p className="text-sm text-muted-foreground">
          {t("bills.split.unassignedItems", { count: unassignedCount })}
        </p>
      )}
      <DialogFooter>
        <Button variant="outline" onClick={onDone}>
          {t("appCommon.actions.cancel")}
        </Button>
        <Button
          disabled={bills.length === 0 || splitBills.isLoading}
          onClick={create}
        >
          {t("bills.split.create", {
            count: bills.length,
            amount: formatCurrency(assignedTotal),
          })}
        </Button>
      </DialogFooter>
    </>
  );
};

export const SplitBillDialog = ({
  order,
  open,
  onClose,
}: {
  order: Order;
  open: boolean;
  onClose: () => void;
}) => (
  <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
    <DialogContent className="sm:max-w-5xl">
      {open && <SplitForm order={order} onDone={onClose} />}
    </DialogContent>
  </Dialog>
);
