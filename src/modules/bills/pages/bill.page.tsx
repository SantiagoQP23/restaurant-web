import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "@tanstack/react-router";
import dayjs from "dayjs";
import {
  ArrowLeft,
  Banknote,
  MoreHorizontal,
  Pencil,
  Printer,
  Tag,
  Trash2,
} from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { formatCurrency } from "@/shared/lib/utils";
import { formatModifierLines } from "@/core/menu/models/customization.model";
import {
  BillSource,
  BillStatus,
  type Bill,
} from "@/core/orders/models/bill.model";
import type { BillDetail } from "@/core/orders/models/bill.detail.model";
import { TransactionStatus } from "@/core/transactions/models/transaction-status.enum";
import {
  getBillAmountDue,
  getBillCommittedAmount,
} from "@/core/orders/utils/bill-payment.util";
import { formatQuantity } from "@/core/orders/utils/bill-split.util";
import { useIsAdmin } from "@/modules/auth/hooks/useIsAdmin";
import { useCashRoles } from "@/modules/cash-register/hooks/useCashSessions";
import { useOrderDetail } from "@/modules/orders/hooks/useOrderDetail";
import { ConfirmDialog } from "@/modules/orders/components/order-dialogs.component";
import { TransactionStatusBadge } from "@/modules/incomes/components/transaction-status-badge.component";
import { TransactionDetailSheet } from "@/modules/incomes/components/transaction-detail-sheet.component";
import type { TransactionStatus as IncomeStatus } from "@/modules/incomes/models/transaction.model";
import { useBill, useBillActions } from "../hooks/useBills";
import { billStatus, billTitle } from "../models/bill-labels";
import { PaymentDialog } from "../components/payment-dialog.component";
import { PrintDialog } from "@/modules/printing/components/print-dialog.component";
import { BillReceipt } from "@/modules/printing/components/receipts.component";
import {
  DiscountDialog,
  EditBillItemsDialog,
  RenameBillDialog,
} from "../components/bill-dialogs.component";

type DialogName =
  | "pay"
  | "rename"
  | "discount"
  | "edit"
  | "delete"
  | "print"
  | { removePayment: number }
  | null;

const lineName = (detail: BillDetail) => {
  const product = detail.orderDetail?.product ?? detail.product;
  const option = detail.orderDetail?.productOption ?? detail.productOption;
  const several = (product?.options?.filter((o) => o.isActive).length ?? 0) > 1;
  return [product?.name, several ? option?.name : null]
    .filter(Boolean)
    .join(" · ");
};

const Row = ({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) => (
  <div className="flex items-center justify-between gap-3 py-1.5 text-sm">
    <span className="text-muted-foreground">{label}</span>
    <span className="text-right">{children}</span>
  </div>
);

const BillBody = ({ bill }: { bill: Bill }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isAdmin = useIsAdmin();
  const { isCashier } = useCashRoles();
  const canCharge = isAdmin || isCashier;
  const { removeBill, removeTransaction } = useBillActions();
  const orderId = bill.order?.id ?? "";
  const { order } = useOrderDetail(orderId);
  const [dialog, setDialog] = useState<DialogName>(null);
  const [transactionId, setTransactionId] = useState<number | null>(null);

  const isPaid = bill.status === BillStatus.PAID;
  const isDirect = bill.source === BillSource.DIRECT;
  const amountDue = getBillAmountDue(bill);
  const committed = getBillCommittedAmount(bill);
  const status = billStatus(t, bill);
  const discount = Number(bill.discount) || 0;
  const labels = { without: t("menu.customization.without") };
  const back = () =>
    bill.order
      ? navigate({
          to: "/app/orders/$orderId",
          params: { orderId: bill.order.id },
        })
      : navigate({ to: "/app/sales" });
  const payments = (bill.transactions ?? []).filter(
    (tr) => tr.isActive !== false,
  );

  const edit = () =>
    isDirect
      ? navigate({
          to: "/app/bills/$billId/edit-sale",
          params: { billId: String(bill.id) },
        })
      : setDialog("edit");

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-4 p-4 md:p-6">
      <header className="flex flex-wrap items-center gap-3">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t("appCommon.actions.back")}
          onClick={back}
        >
          <ArrowLeft />
        </Button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold">{billTitle(t, bill)}</h1>
            <Badge variant={status.variant}>{status.text}</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {[
              bill.label && billTitle(t, { ...bill, label: null }),
              bill.order &&
                t("bills.details.orderNumber", { number: bill.order.num }),
              dayjs(bill.createdAt).format("D MMM, HH:mm"),
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!isPaid && (
            <Button variant="outline" onClick={edit}>
              <Pencil data-icon="inline-start" />
              {t("appCommon.actions.edit")}
            </Button>
          )}
          <Button variant="outline" onClick={() => setDialog("print")}>
            <Printer data-icon="inline-start" />
            {t("bills.print.printButton")}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                aria-label={t("bills.details.moreOptions")}
              >
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {bill.order && (
                <DropdownMenuItem onSelect={() => setDialog("rename")}>
                  <Pencil /> {t("bills.details.rename")}
                </DropdownMenuItem>
              )}
              {!isPaid && (
                <DropdownMenuItem onSelect={() => setDialog("discount")}>
                  <Tag />
                  {discount > 0
                    ? t("bills.details.editDiscount")
                    : t("bills.details.addDiscount")}
                </DropdownMenuItem>
              )}
              {!isPaid && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    onSelect={() => setDialog("delete")}
                  >
                    <Trash2 /> {t("bills.details.deleteBill")}
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <div className="grid items-start gap-4 lg:grid-cols-[1fr_20rem]">
        <Card>
          <CardContent className="grid gap-3">
            <h2 className="font-medium">{t("bills.details.products")}</h2>
            <div className="divide-y">
              {bill.details.map((detail) => {
                const modifiers =
                  detail.modifiers ?? detail.orderDetail?.modifiers;
                return (
                  <div
                    key={detail.id}
                    className="flex items-start gap-3 py-2 text-sm"
                  >
                    <span className="w-10 shrink-0 font-medium tabular-nums">
                      {formatQuantity(Number(detail.quantity))}×
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="font-medium">{lineName(detail)}</div>
                      {formatModifierLines(modifiers, labels).map((line, i) => (
                        <div
                          key={i}
                          className="whitespace-pre text-xs text-muted-foreground"
                        >
                          {line}
                        </div>
                      ))}
                    </div>
                    <span className="tabular-nums">
                      {formatCurrency(
                        Number(
                          detail.total ??
                            Number(detail.price) * Number(detail.quantity),
                        ),
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="border-t pt-2">
              <Row label={t("bills.details.subtotal")}>
                {formatCurrency(Number(bill.subtotal))}
              </Row>
              {discount > 0 && (
                <Row label={t("bills.details.discount")}>
                  − {formatCurrency(discount)}
                </Row>
              )}
              <div className="flex items-center justify-between pt-2 text-lg font-semibold">
                <span>{t("bills.details.total")}</span>
                <span className="tabular-nums">
                  {formatCurrency(Number(bill.total))}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-4">
          <Card>
            <CardContent className="grid">
              <Row label={t("bills.details.paid")}>
                {formatCurrency(committed)}
              </Row>
              <Row label={t("bills.details.remaining")}>
                <span className="font-semibold">
                  {formatCurrency(amountDue)}
                </span>
              </Row>
              {bill.owner && (
                <Row label={t("billsWeb.owner")}>
                  {bill.owner.person?.firstName ?? bill.owner.username}
                </Row>
              )}
              {bill.order && (
                <Row label={t("bills.details.service")}>
                  {bill.order.table
                    ? `${t("bills.details.table")} ${bill.order.table.name}`
                    : t("bills.details.takeAway")}
                </Row>
              )}
              {!isPaid && canCharge && amountDue > 0 && (
                <Button
                  className="mt-3"
                  size="lg"
                  onClick={() => setDialog("pay")}
                >
                  <Banknote data-icon="inline-start" />
                  {t("bills.details.chargeAmount", {
                    amount: formatCurrency(amountDue),
                  })}
                </Button>
              )}
              {!isPaid && amountDue <= 0 && (
                <p className="mt-3 text-sm text-muted-foreground">
                  {t("bills.details.awaitingTransfer")}
                </p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardContent className="grid gap-2">
              <h2 className="font-medium">{t("bills.details.payments")}</h2>
              {payments.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t("billsWeb.noPayments")}
                </p>
              ) : (
                <div className="divide-y">
                  {payments.map((payment) => (
                    <div
                      key={payment.id}
                      className="flex items-center gap-2 py-2 text-sm"
                    >
                      <button
                        type="button"
                        className="min-w-0 flex-1 text-left hover:underline disabled:no-underline"
                        disabled={!canCharge}
                        onClick={() => setTransactionId(payment.id)}
                      >
                        <div className="font-medium">
                          {payment.paymentMethod?.name ?? payment.name} ·{" "}
                          {formatCurrency(Number(payment.amount))}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {payment.account?.name &&
                            `${payment.account.name} · `}
                          {dayjs(payment.createdAt).format("HH:mm")}
                        </div>
                      </button>
                      {payment.status !== TransactionStatus.COMPLETED && (
                        <TransactionStatusBadge
                          status={payment.status as unknown as IncomeStatus}
                        />
                      )}
                      {isAdmin && (
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          aria-label={t("billsWeb.removePayment")}
                          onClick={() =>
                            setDialog({ removePayment: payment.id })
                          }
                        >
                          <Trash2 />
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <PrintDialog
        open={dialog === "print"}
        title={t("bills.print.title")}
        onClose={() => setDialog(null)}
        onPrinted={() => setDialog(null)}
      >
        <BillReceipt bill={bill} />
      </PrintDialog>
      <PaymentDialog
        bill={bill}
        open={dialog === "pay"}
        onClose={() => setDialog(null)}
      />
      <RenameBillDialog
        bill={bill}
        open={dialog === "rename"}
        onClose={() => setDialog(null)}
      />
      <DiscountDialog
        bill={bill}
        open={dialog === "discount"}
        onClose={() => setDialog(null)}
      />
      <EditBillItemsDialog
        bill={bill}
        order={order}
        open={dialog === "edit"}
        onClose={() => setDialog(null)}
      />
      <ConfirmDialog
        open={dialog === "delete"}
        title={t("bills.dialogs.removeTitle")}
        message={t("bills.dialogs.removeMessage")}
        confirmLabel={t("appCommon.actions.remove")}
        destructive
        onCancel={() => setDialog(null)}
        onConfirm={() =>
          removeBill.mutate(
            { id: bill.id },
            {
              onSuccess: () => {
                setDialog(null);
                back();
              },
            },
          )
        }
      />
      <ConfirmDialog
        open={typeof dialog === "object" && dialog !== null}
        title={t("billsWeb.removePaymentTitle")}
        message={t("billsWeb.removePaymentMessage")}
        confirmLabel={t("appCommon.actions.remove")}
        destructive
        onCancel={() => setDialog(null)}
        onConfirm={() =>
          typeof dialog === "object" &&
          dialog &&
          removeTransaction.mutate(
            { transactionId: dialog.removePayment },
            { onSuccess: () => setDialog(null) },
          )
        }
      />
      <TransactionDetailSheet
        transactionId={transactionId}
        onClose={() => setTransactionId(null)}
      />
    </div>
  );
};

export const BillPage = () => {
  const { t } = useTranslation();
  const { billId } = useParams({ strict: false }) as { billId: string };
  const { data: bill, isLoading, isError } = useBill(Number(billId));
  if (bill) return <BillBody bill={bill} />;
  return (
    <div className="mx-auto grid w-full max-w-5xl gap-4 p-6">
      {isLoading ? (
        <Skeleton className="h-64" />
      ) : (
        <p className="text-muted-foreground">
          {isError
            ? t("bills.loadState.errorTitle")
            : t("bills.loadState.notFoundTitle")}
        </p>
      )}
    </div>
  );
};
