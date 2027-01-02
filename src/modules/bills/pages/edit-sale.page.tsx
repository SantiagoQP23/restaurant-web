import { useContext, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "@tanstack/react-router";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { formatCurrency } from "@/shared/lib/utils";
import { SocketContext } from "@/shared/context/SocketContext";
import { isComboProduct, type Product } from "@/core/menu/models/product.model";
import { lineCustomization } from "@/core/menu/models/customization.model";
import { toComboPayload } from "@/core/menu/models/combo.model";
import { roundTo } from "@/core/common/utils/format.util";
import { OrderType } from "@/core/orders/enums/order-type.enum";
import type { NewOrderDetail } from "@/core/orders/dto/new-order-detail.dto";
import type { Bill } from "@/core/orders/models/bill.model";
import { TransactionStatus } from "@/core/transactions/models/transaction-status.enum";
import { generateIdempotencyKey } from "@/helpers/idempotency";
import { usePosMenu, usePosSettings } from "@/modules/pos/hooks/usePosMenu";
import { useMenuCart } from "@/modules/pos/hooks/useMenuCart";
import { MenuBrowser } from "@/modules/pos/components/menu-browser.component";
import { ProductDialog } from "@/modules/pos/components/product-dialog.component";
import { ComboDialog } from "@/modules/pos/components/combo-dialog.component";
import { CartLine } from "@/modules/pos/components/cart-panel.component";
import { isSameOrderLine } from "@/modules/pos/models/same-order-line";
import type { CartTarget } from "@/modules/pos/models/cart-target";
import { useBill, useBillActions } from "../hooks/useBills";

/** A sale line: one already sold keeps its `billDetailId` and its price. */
type SaleLine = NewOrderDetail & { id: string; billDetailId?: number };

const fromBill = (bill: Bill): SaleLine[] =>
  bill.details
    .filter((detail) => detail.product)
    .map((detail) => ({
      id: `bill-${detail.id}`,
      billDetailId: detail.id,
      quantity: Number(detail.quantity),
      product: detail.product!,
      productOption: detail.productOption,
      price: Number(detail.price),
      modifiers: detail.modifiers,
      typeOrderDetail: OrderType.TAKE_AWAY,
    }));

const EditSaleBody = ({ bill }: { bill: Bill }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { online } = useContext(SocketContext);
  const menu = usePosMenu();
  const { blocksWithoutStock } = usePosSettings();
  const { editDirectBill } = useBillActions();
  const [lines, setLines] = useState<SaleLine[]>(() => fromBill(bill));
  const [operationId] = useState(generateIdempotencyKey);
  const [open, setOpen] = useState<{
    product: Product;
    line: NewOrderDetail | null;
  } | null>(null);

  const target: CartTarget = {
    kind: "sale",
    details: lines,
    defaultOrderType: OrderType.TAKE_AWAY,
    allowsCombos: true,
    addLine: (line) =>
      setLines((current) => {
        const same = current.find(
          (l) => !l.billDetailId && isSameOrderLine(l, line),
        );
        return same
          ? current.map((l) =>
              l === same ? { ...l, quantity: l.quantity + line.quantity } : l,
            )
          : [...current, { ...line, id: crypto.randomUUID() }];
      }),
    updateLine: (line) =>
      setLines((current) =>
        current.map((l) =>
          l.id === line.id ? { ...l, ...line, id: l.id } : l,
        ),
      ),
    removeLine: (line) =>
      setLines((current) => current.filter((l) => l.id !== line.id)),
  };
  const cart = useMenuCart(target, menu.products, blocksWithoutStock);

  const { paid, pendingTransfer } = useMemo(() => {
    const transactions = bill.transactions ?? [];
    return {
      paid: roundTo(
        transactions
          .filter((tr) => tr.status === TransactionStatus.COMPLETED)
          .reduce((sum, tr) => sum + Number(tr.amount), 0),
        2,
      ),
      pendingTransfer: transactions.some(
        (tr) =>
          tr.status === TransactionStatus.PENDING_PROOF ||
          tr.status === TransactionStatus.PENDING_APPROVAL,
      ),
    };
  }, [bill.transactions]);
  const subtotal = roundTo(
    lines.reduce(
      (sum, l) => sum + l.quantity * Number(l.price ?? l.productOption.price),
      0,
    ),
    2,
  );
  const discount = Number(bill.discount) || 0;
  const total = roundTo(subtotal - discount, 2);
  const blockReason = !online
    ? t("bills.editSale.offline")
    : pendingTransfer
      ? t("bills.editSale.transferPending")
      : lines.length === 0
        ? t("bills.editSale.noItems")
        : discount > subtotal
          ? t("bills.editSale.discountExceedsSubtotal")
          : total < paid
            ? t("bills.editSale.totalBelowPaid", {
                amount: formatCurrency(paid),
              })
            : null;

  const back = () =>
    navigate({ to: "/app/bills/$billId", params: { billId: String(bill.id) } });

  const save = () => {
    if (blockReason) return;
    editDirectBill.mutate(
      {
        billId: bill.id,
        operationId,
        details: lines.map((line) =>
          line.billDetailId
            ? { billDetailId: line.billDetailId, quantity: line.quantity }
            : {
                productId: line.product.id,
                productOptionId: line.productOption.id,
                quantity: line.quantity,
                price: line.price ?? line.productOption.price,
                customization: lineCustomization(line),
                ...(line.combo && { combo: toComboPayload(line.combo) }),
              },
        ),
      },
      {
        onSuccess: () => {
          toast.success(t("bills.editSale.saved"));
          back();
        },
      },
    );
  };

  const pick = (product: Product) => {
    if (!cart.quickAdd(product)) setOpen({ product, line: null });
  };
  const opened = open?.product ?? null;

  return (
    <div className="-m-4 grid h-[calc(100svh-3.5rem)] grid-rows-[auto_1fr] overflow-hidden">
      <header className="flex items-center gap-3 border-b px-4 py-3">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t("appCommon.actions.back")}
          onClick={back}
        >
          <ArrowLeft />
        </Button>
        <h1 className="text-lg font-semibold">{t("bills.editSale.title")}</h1>
        <span className="text-muted-foreground">
          · {t("bills.list.direct", { number: bill.num })}
        </span>
      </header>
      <div className="grid min-h-0 lg:grid-cols-[1fr_24rem]">
        <div className="min-h-0 overflow-y-auto p-4">
          <MenuBrowser
            menu={menu.data}
            isLoading={menu.isLoading}
            allowsCombos
            countByProduct={cart.countByProduct}
            onPick={pick}
          />
        </div>
        <aside
          className="flex min-h-0 flex-col border-l bg-muted/20"
          aria-label={t("bills.editSale.title")}
        >
          <h2 className="px-4 pt-4 font-medium">
            {t("bills.editSale.items", { count: cart.count })}
          </h2>
          <div className="min-h-0 flex-1 divide-y overflow-y-auto px-4">
            {lines.map((line) => (
              <CartLine
                key={line.id}
                line={line}
                showType={false}
                onQuantity={(quantity) =>
                  quantity < 1
                    ? target.removeLine(line)
                    : target.updateLine({ ...line, quantity })
                }
                // A sold line keeps what was picked; only its quantity changes.
                onEdit={() =>
                  !line.billDetailId && setOpen({ product: line.product, line })
                }
                onRemove={() => target.removeLine(line)}
              />
            ))}
          </div>
          <div className="grid gap-2 border-t bg-background p-4 text-sm">
            {discount > 0 && (
              <div className="flex justify-between text-muted-foreground">
                <span>
                  {t("bills.editSale.discount", {
                    amount: formatCurrency(discount),
                  })}
                </span>
              </div>
            )}
            {paid > 0 && (
              <div className="flex justify-between text-muted-foreground">
                <span>
                  {t("bills.editSale.paid", { amount: formatCurrency(paid) })}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="font-medium">{t("bills.details.total")}</span>
              <span className="text-xl font-semibold tabular-nums">
                {formatCurrency(total)}
              </span>
            </div>
            {blockReason && (
              <p className="text-sm text-destructive">{blockReason}</p>
            )}
            <Button
              size="lg"
              disabled={!!blockReason || editDirectBill.isLoading}
              onClick={save}
            >
              {t("bills.editSale.save")}
            </Button>
          </div>
        </aside>
      </div>
      <ProductDialog
        product={opened && !isComboProduct(opened) ? opened : null}
        line={open?.line ?? null}
        target={target}
        blocksWithoutStock={blocksWithoutStock}
        onClose={() => setOpen(null)}
      />
      <ComboDialog
        product={opened && isComboProduct(opened) ? opened : null}
        line={open?.line ?? null}
        target={target}
        menuProducts={menu.products}
        blocksWithoutStock={blocksWithoutStock}
        onClose={() => setOpen(null)}
      />
    </div>
  );
};

export const EditSalePage = () => {
  const { t } = useTranslation();
  const { billId } = useParams({ strict: false }) as { billId: string };
  const { data: bill, isLoading } = useBill(Number(billId));
  if (bill) return <EditSaleBody key={bill.id} bill={bill} />;
  return (
    <div className="p-6">
      {isLoading ? (
        <Skeleton className="h-64" />
      ) : (
        <p className="text-muted-foreground">
          {t("bills.loadState.notFoundTitle")}
        </p>
      )}
    </div>
  );
};
