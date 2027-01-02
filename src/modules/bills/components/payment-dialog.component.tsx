import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  Banknote,
  CreditCard,
  Landmark,
  Smartphone,
  Wallet,
  WifiOff,
} from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Chip } from "@/shared/components/ui/chip";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Switch } from "@/shared/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { cn, formatCurrency } from "@/shared/lib/utils";
import { socketErrorMessage } from "@/shared/lib/errors/socket-error-message";
import {
  PaymentMethodCategory,
  type PaymentMethod,
} from "@/shared/models/payment-method.model";
import type { Bill } from "@/core/orders/models/bill.model";
import { TransactionStatus } from "@/core/transactions/models/transaction-status.enum";
import { roundTo } from "@/core/common/utils/format.util";
import {
  applyCommission,
  customerCommissionPercentage,
  getBillAmountDue,
  getCashTenderSuggestions,
  isSameAmount,
  parseAmount,
} from "@/core/orders/utils/bill-payment.util";
import { generateIdempotencyKey } from "@/helpers/idempotency";
import { useIsAdmin } from "@/modules/auth/hooks/useIsAdmin";
import { usePaymentMethods } from "@/modules/finances/hooks/usePaymentMethods";
import { useAllowedRegisters } from "@/modules/cash-register/hooks/useCashSessions";
import { TransactionsService } from "@/modules/incomes/services/transactions.service";
import { useBillActions } from "../hooks/useBills";
import { billTitle } from "../models/bill-labels";

const methodIcon = (type: PaymentMethodCategory) =>
  ({
    [PaymentMethodCategory.CASH]: Banknote,
    [PaymentMethodCategory.CARD]: CreditCard,
    [PaymentMethodCategory.TRANSFER]: Landmark,
    [PaymentMethodCategory.DIGITAL_WALLET]: Smartphone,
    [PaymentMethodCategory.OTHER]: Wallet,
  })[type] ?? Wallet;

/**
 * Cobrar: the app's three payment screens (amount + method, then account)
 * on one form. Cash registers follow plans/apertura-cierre-caja.md: while any
 * register of the method is open only open ones are offered, and a cashier
 * only gets their own.
 */
const PaymentForm = ({ bill, onDone }: { bill: Bill; onDone: () => void }) => {
  const { t } = useTranslation();
  const isAdmin = useIsAdmin();
  const { payBill } = useBillActions();
  const { paymentMethodsQuery } = usePaymentMethods();
  const methods = (paymentMethodsQuery.data ?? []).filter((m) => m.isActive);
  const amountDue = getBillAmountDue(bill);
  const [idempotencyKey] = useState(generateIdempotencyKey);
  const [amountText, setAmountText] = useState(amountDue.toFixed(2));
  const [methodId, setMethodId] = useState<number | null>(null);
  const [accountChoice, setAccountChoice] = useState<number | null>(null);
  const [receivedText, setReceivedText] = useState("");
  const [note, setNote] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [proof, setProof] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const method: PaymentMethod | undefined = methods.find(
    (m) => m.id === methodId,
  );
  const isCash = method?.type === PaymentMethodCategory.CASH;
  const isTransfer = method?.type === PaymentMethodCategory.TRANSFER;

  const { rule } = useAllowedRegisters(isCash ? method?.id : undefined);
  const accounts = (() => {
    const all = method?.allowedDestinationAccounts ?? [];
    if (!rule?.anyOpen) return all;
    const registerIds = new Set(rule.linked.map((r) => r.account.id));
    const allowedIds = new Set(rule.allowed.map((r) => r.account.id));
    return all.filter((a) => !registerIds.has(a.id) || allowedIds.has(a.id));
  })();
  const needsOwnRegister = !!rule?.anyOpen && rule.allowed.length === 0;
  // The pick if it's still offered, else the method's default, else the first.
  const accountId =
    (accountChoice && accounts.find((a) => a.id === accountChoice)?.id) ||
    accounts.find((a) => a.id === method?.defaultDestinationAccount?.id)?.id ||
    accounts[0]?.id ||
    null;

  const amount = parseAmount(amountText);
  const amountError = !(amount > 0)
    ? t("billsWeb.amountRequired")
    : amount > amountDue && !isSameAmount(amount, amountDue)
      ? t("billsWeb.amountExceeds", {
          amount: formatCurrency(amountDue),
        })
      : null;
  const commission = customerCommissionPercentage(method);
  const totalToPay = amount > 0 ? applyCommission(amount, commission) : 0;
  const received = parseAmount(receivedText);
  const receivedShort =
    isCash &&
    received > 0 &&
    received < amount &&
    !isSameAmount(received, amount);
  const change =
    isCash && received > amount ? roundTo(received - amount, 2) : 0;

  if (amountDue <= 0)
    return (
      <>
        <DialogHeader>
          <DialogTitle>{t("bills.payment.alreadyPaidTitle")}</DialogTitle>
          <DialogDescription>
            {t("bills.payment.alreadyPaidDescription")}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button onClick={onDone}>{t("appCommon.actions.close")}</Button>
        </DialogFooter>
      </>
    );

  const pay = () => {
    if (!method || !accountId || amountError || receivedShort) return;
    payBill.mutate(
      {
        idempotencyKey,
        name: `Ingreso por Venta #${String(bill.num)}`,
        amount,
        paymentMethodId: method.id,
        accountId,
        billId: bill.id,
        ...(isTransfer && { description: note.trim() || undefined }),
        ...(isTransfer && isAdmin && confirmed && { requestApproval: false }),
      },
      {
        onSuccess: async (resp) => {
          const transaction = resp.data?.transaction;
          if (
            transaction?.status === TransactionStatus.PENDING_PROOF &&
            proof
          ) {
            setUploading(true);
            try {
              await TransactionsService.uploadProof(transaction.id, proof);
              toast.success(t("bills.proofUpload.uploadSuccess"));
            } catch {
              toast.error(t("billsWeb.proofUploadError"));
            } finally {
              setUploading(false);
            }
          }
          if (transaction && transaction.status !== TransactionStatus.COMPLETED)
            toast.success(
              t("bills.payment.transferRegistered", {
                amount: formatCurrency(amount),
              }),
            );
          else
            toast.success(
              change > 0
                ? t("bills.payment.paidWithChange", {
                    amount: formatCurrency(amount),
                    change: formatCurrency(change),
                  })
                : t("bills.payment.paid", { amount: formatCurrency(amount) }),
              { duration: change > 0 ? 10000 : 5000 },
            );
          onDone();
        },
        onError: (resp) => toast.error(socketErrorMessage(resp)),
      },
    );
  };

  const quickAmounts = [0.25, 0.5, 0.75].map((f) => roundTo(amountDue * f, 2));

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t("bills.details.payBill")}</DialogTitle>
        <DialogDescription>
          {billTitle(t, bill)} · {t("bills.details.remaining")}:{" "}
          {formatCurrency(amountDue)}
        </DialogDescription>
      </DialogHeader>
      <div className="grid gap-5">
        <div className="grid gap-2">
          <Label htmlFor="pay-amount">
            {t("bills.details.amountToCharge")}
          </Label>
          <Input
            id="pay-amount"
            inputMode="decimal"
            value={amountText}
            aria-invalid={!!amountError}
            onChange={(event) => setAmountText(event.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <Chip
              selected={isSameAmount(amount, amountDue)}
              onClick={() => setAmountText(amountDue.toFixed(2))}
            >
              {t("bills.details.total")} {formatCurrency(amountDue)}
            </Chip>
            {quickAmounts.map((value, index) => (
              <Chip
                key={index}
                selected={isSameAmount(amount, value)}
                onClick={() => setAmountText(value.toFixed(2))}
              >
                {(index + 1) * 25}% · {formatCurrency(value)}
              </Chip>
            ))}
          </div>
          {amountError && amountText.trim() && (
            <p className="text-sm text-destructive">{amountError}</p>
          )}
        </div>

        <div className="grid gap-2">
          <Label>{t("bills.details.paymentMethod")}</Label>
          {methods.length === 0 && !paymentMethodsQuery.isLoading ? (
            <div className="rounded-md border p-3 text-sm">
              <div className="font-medium">
                {t("bills.payment.noMethodsTitle")}
              </div>
              <div className="text-muted-foreground">
                {t("bills.payment.noMethodsDescription")}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {methods.map((m) => {
                const Icon = methodIcon(m.type);
                return (
                  <button
                    key={m.id}
                    type="button"
                    aria-pressed={m.id === methodId}
                    onClick={() => {
                      setMethodId(m.id);
                      setAccountChoice(null);
                    }}
                    className={cn(
                      "flex items-center gap-2 rounded-md border px-3 py-2 text-left text-sm transition-colors hover:bg-muted",
                      m.id === methodId &&
                        "border-foreground bg-accent font-medium",
                    )}
                  >
                    <Icon className="size-4 shrink-0" />
                    <span className="truncate">{m.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {isCash && (
          <div className="grid gap-2">
            <Label htmlFor="pay-received">
              {t("bills.details.receivedAmount")}
            </Label>
            <Input
              id="pay-received"
              inputMode="decimal"
              placeholder={formatCurrency(amount > 0 ? amount : 0)}
              value={receivedText}
              aria-invalid={receivedShort}
              onChange={(event) => setReceivedText(event.target.value)}
            />
            <div className="flex flex-wrap gap-2">
              <Chip
                selected={isSameAmount(received, amount)}
                onClick={() => setReceivedText(amount.toFixed(2))}
              >
                {t("bills.details.exactAmount")}
              </Chip>
              {getCashTenderSuggestions(amount > 0 ? amount : 0).map(
                (value) => (
                  <Chip
                    key={value}
                    selected={isSameAmount(received, value)}
                    onClick={() => setReceivedText(value.toFixed(2))}
                  >
                    {formatCurrency(value)}
                  </Chip>
                ),
              )}
            </div>
            {receivedShort && (
              <p className="text-sm text-destructive">
                {t("bills.alerts.insufficientAmount")}
              </p>
            )}
            {change > 0 && (
              <div className="flex justify-between rounded-md bg-muted px-3 py-2 text-sm font-medium">
                <span>{t("bills.details.change")}</span>
                <span className="tabular-nums">{formatCurrency(change)}</span>
              </div>
            )}
          </div>
        )}

        {commission > 0 && (
          <div className="grid gap-1 rounded-md bg-muted px-3 py-2 text-sm">
            <div className="flex justify-between text-muted-foreground">
              <span>
                {t("bills.details.plusCommission", { percentage: commission })}
              </span>
              <span className="tabular-nums">
                {formatCurrency(totalToPay - (amount > 0 ? amount : 0))}
              </span>
            </div>
            <div className="flex justify-between font-medium">
              <span>{t("bills.details.totalToPay")}</span>
              <span className="tabular-nums">{formatCurrency(totalToPay)}</span>
            </div>
          </div>
        )}

        {isTransfer && (
          <div className="grid gap-3">
            <div className="grid gap-2">
              <Label htmlFor="pay-note">
                {t("bills.details.transferNote")}
              </Label>
              <Input
                id="pay-note"
                value={note}
                placeholder={t("bills.details.transferNotePlaceholder")}
                onChange={(event) => setNote(event.target.value)}
              />
            </div>
            {isAdmin && (
              <label className="flex items-center justify-between gap-3 text-sm">
                <span>
                  <span className="font-medium">
                    {t("bills.proofUpload.alreadyConfirmed")}
                  </span>
                  <span className="block text-muted-foreground">
                    {t("bills.proofUpload.autoApproveHint")}
                  </span>
                </span>
                <Switch checked={confirmed} onCheckedChange={setConfirmed} />
              </label>
            )}
            {!(isAdmin && confirmed) && (
              <div className="grid gap-2">
                <Label htmlFor="pay-proof">
                  {t("bills.proofUpload.uploadTitle")}
                </Label>
                <Input
                  id="pay-proof"
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={(event) =>
                    setProof(event.target.files?.[0] ?? null)
                  }
                />
              </div>
            )}
          </div>
        )}

        {method && (
          <div className="grid gap-2">
            <Label>{t("bills.account.destinationAccount")}</Label>
            {needsOwnRegister ? (
              <p className="text-sm text-destructive">
                {t("billsWeb.needsOwnRegister")}
              </p>
            ) : accounts.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t("bills.account.noAccountsAvailable")}
              </p>
            ) : (
              <Select
                value={accountId ? String(accountId) : undefined}
                onValueChange={(value) => setAccountChoice(Number(value))}
              >
                <SelectTrigger
                  className="w-full"
                  aria-label={t("bills.account.destinationAccount")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {accounts.map((account) => (
                    <SelectItem key={account.id} value={String(account.id)}>
                      {account.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {rule && !rule.anyOpen && (
              <p className="text-xs text-muted-foreground">
                {t("billsWeb.registersClosed")}
              </p>
            )}
          </div>
        )}
      </div>
      <DialogFooter className="items-center">
        {!payBill.isOnline && (
          <span className="mr-auto flex items-center gap-1 text-sm text-destructive">
            <WifiOff className="size-4" /> {t("billsWeb.offline")}
          </span>
        )}
        <Button variant="outline" onClick={onDone}>
          {t("appCommon.actions.cancel")}
        </Button>
        <Button
          disabled={
            !method ||
            !accountId ||
            !!amountError ||
            receivedShort ||
            payBill.isLoading ||
            uploading ||
            !payBill.isOnline
          }
          onClick={pay}
        >
          {isTransfer
            ? t("bills.account.confirmTransfer")
            : t("bills.account.payButton", {
                amount: formatCurrency(totalToPay),
              })}
        </Button>
      </DialogFooter>
    </>
  );
};

export const PaymentDialog = ({
  bill,
  open,
  onClose,
}: {
  bill: Bill;
  open: boolean;
  onClose: () => void;
}) => (
  <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
    <DialogContent className="sm:max-w-lg">
      {open && <PaymentForm bill={bill} onDone={onClose} />}
    </DialogContent>
  </Dialog>
);
