import { useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import dayjs from "dayjs";
import { ImageUp } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/shared/components/ui/sheet";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Label } from "@/shared/components/ui/label";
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { formatCurrency } from "@/shared/lib/utils";
import { Roles, isAdminLevelRole } from "@/shared/models/roles";
import { PaymentMethodCategory } from "@/shared/models/payment-method.model";
import { useAuthStore } from "@/modules/auth/store/auth.store";
import { usePaymentMethods } from "@/modules/finances/hooks/usePaymentMethods";
import {
  PaymentProofStatus,
  TransactionStatus,
  isCashDeposit,
  isCashWithdrawal,
  personName,
  type Transaction,
} from "../models/transaction.model";
import {
  useTransaction,
  useTransactionActions,
  useTransactionProofs,
} from "../hooks/useTransactions";
import { TransactionStatusBadge } from "./transaction-status-badge.component";

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex items-start justify-between gap-4 py-2 text-sm">
    <span className="text-muted-foreground">{label}</span>
    <span className="text-right font-medium">{children}</span>
  </div>
);

/** What the signed-in person may do with this transaction (app rules). */
const usePermissions = (transaction?: Transaction) => {
  const role = useAuthStore((state) => state.user?.role?.name);
  const isAdmin = isAdminLevelRole(role);
  const canManage = isAdmin || role === Roles.CASHIER;
  const { paymentMethodsQuery } = usePaymentMethods();

  const status = transaction?.status;
  const isTransfer =
    transaction?.paymentMethod?.type === PaymentMethodCategory.TRANSFER;
  const isWithdrawal = isCashWithdrawal(transaction);
  const isDeposit = isCashDeposit(transaction);
  const isPendingWithdrawal =
    isWithdrawal && isAdmin && status === TransactionStatus.PENDING_APPROVAL;

  const canApprove =
    isPendingWithdrawal ||
    (canManage &&
      isTransfer &&
      (status === TransactionStatus.PENDING_PROOF ||
        status === TransactionStatus.PENDING_APPROVAL ||
        status === TransactionStatus.REJECTED));
  const canReject =
    isPendingWithdrawal ||
    (canManage &&
      isTransfer &&
      (status === TransactionStatus.PENDING_PROOF ||
        status === TransactionStatus.PENDING_APPROVAL));
  const canUploadProof =
    isTransfer &&
    (status === TransactionStatus.PENDING_PROOF ||
      status === TransactionStatus.REJECTED);

  const allowedAccounts =
    paymentMethodsQuery.data?.find(
      (method) => method.id === transaction?.paymentMethod?.id,
    )?.allowedDestinationAccounts ?? [];
  // Approving a transfer puts the money in its account; from then on only
  // owner/admin move it. A cancelled payment never changes.
  const accountLocked =
    status === TransactionStatus.CANCELLED ||
    (isTransfer && status === TransactionStatus.COMPLETED && !isAdmin);
  const canChangeAccount =
    canManage &&
    !isWithdrawal &&
    !isDeposit &&
    transaction?.cashSession?.status !== "CLOSED" &&
    allowedAccounts.length > 0 &&
    !accountLocked;

  return {
    canApprove,
    canReject,
    canUploadProof,
    canChangeAccount,
    allowedAccounts,
    isWithdrawal,
    isDeposit,
  };
};

export const TransactionDetailSheet = ({
  transactionId,
  onClose,
}: {
  transactionId: number | null;
  onClose: () => void;
}) => {
  const { t } = useTranslation();
  const { data: transaction, isLoading } = useTransaction(transactionId);
  const proofs = useTransactionProofs(transactionId);
  const actions = useTransactionActions(transactionId ?? 0);
  const permissions = usePermissions(transaction);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  const title = transaction
    ? permissions.isWithdrawal
      ? t("incomes.detail.withdrawal", { num: transaction.num })
      : permissions.isDeposit
        ? t("incomes.detail.deposit", { num: transaction.num })
        : t("incomes.detail.title", { num: transaction.num })
    : t("incomes.detail.loading");

  const hasCommission = (transaction?.commissionAmount ?? 0) > 0;
  const busy =
    actions.approve.isPending ||
    actions.reject.isPending ||
    actions.changeAccount.isPending ||
    actions.uploadProof.isPending;

  return (
    <Sheet open={transactionId !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          {transaction && (
            <SheetDescription>
              {dayjs(transaction.createdAt).format("DD/MM/YYYY HH:mm")}
            </SheetDescription>
          )}
        </SheetHeader>

        {isLoading || !transaction ? (
          <div className="grid gap-3 px-4">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-5 w-full" />
            ))}
          </div>
        ) : (
          <div className="grid gap-6 px-4">
            <div>
              <div className="text-3xl font-semibold tabular-nums">
                {permissions.isWithdrawal ? "-" : ""}
                {formatCurrency(transaction.amount)}
              </div>
              <div className="mt-2">
                <TransactionStatusBadge status={transaction.status} />
              </div>
            </div>

            <div className="divide-y">
              {hasCommission && (
                <>
                  <Row label={t("incomes.detail.gross")}>
                    {formatCurrency(transaction.grossAmount ?? transaction.amount)}
                  </Row>
                  <Row
                    label={t("incomes.detail.commission", {
                      percent: transaction.commissionPercentage ?? 0,
                    })}
                  >
                    -{formatCurrency(transaction.commissionAmount ?? 0)}
                  </Row>
                  <Row label={t("incomes.detail.net")}>
                    {formatCurrency(transaction.netAmount ?? transaction.amount)}
                  </Row>
                </>
              )}
              {transaction.paymentMethod && (
                <Row label={t("incomes.detail.method")}>
                  {transaction.paymentMethod.name}
                </Row>
              )}
              <Row label={t("incomes.detail.account")}>
                {permissions.canChangeAccount ? (
                  <Select
                    value={String(transaction.account?.id ?? "")}
                    onValueChange={(value) =>
                      actions.changeAccount.mutate(Number(value))
                    }
                    disabled={busy}
                  >
                    <SelectTrigger
                      className="w-48"
                      aria-label={t("incomes.detail.account")}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {permissions.allowedAccounts.map((account) => (
                        <SelectItem key={account.id} value={String(account.id)}>
                          {account.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  (transaction.account?.name ?? "—")
                )}
              </Row>
              {transaction.bill && (
                <Row label={t("incomes.detail.bill")}>
                  {transaction.bill.label ||
                    t("reports.bills.billNumber", { num: transaction.bill.num })}
                  {transaction.bill.order &&
                    ` · ${t("reports.bills.order", { num: transaction.bill.order.num })}`}
                </Row>
              )}
              {transaction.metadata?.type === "TRANSFER" &&
                transaction.metadata.bankReference && (
                  <Row label={t("incomes.detail.reference")}>
                    {transaction.metadata.bankReference}
                  </Row>
                )}
              {transaction.metadata?.type === "TRANSFER" &&
                transaction.metadata.senderName && (
                  <Row label={t("incomes.detail.sender")}>
                    {transaction.metadata.senderName}
                  </Row>
                )}
              {transaction.metadata?.type === "CASH" &&
                transaction.metadata.cashReceived !== undefined && (
                  <Row label={t("incomes.detail.cashReceived")}>
                    {formatCurrency(transaction.metadata.cashReceived)}
                  </Row>
                )}
              {transaction.metadata?.type === "CASH" &&
                transaction.metadata.changeGiven !== undefined && (
                  <Row label={t("incomes.detail.change")}>
                    {formatCurrency(transaction.metadata.changeGiven)}
                  </Row>
                )}
              {transaction.createdBy && (
                <Row label={t("incomes.detail.createdBy")}>
                  {personName(transaction.createdBy)}
                </Row>
              )}
              {transaction.approvedBy && (
                <Row label={t("incomes.detail.approvedBy")}>
                  {personName(transaction.approvedBy)}
                </Row>
              )}
              {transaction.description && (
                <Row label={t("incomes.detail.note")}>
                  {transaction.description}
                </Row>
              )}
            </div>

            {(proofs.data?.length || permissions.canUploadProof) && (
              <section className="grid gap-3">
                <h3 className="text-sm font-semibold">
                  {t("incomes.detail.proofs")}
                </h3>
                {(proofs.data ?? []).map((proof) => (
                  <div key={proof.id} className="grid gap-2 rounded-md border p-3">
                    <a href={proof.fileUrl} target="_blank" rel="noreferrer">
                      {proof.mimeType?.startsWith("image/") ? (
                        <img
                          src={proof.fileUrl}
                          alt={t("incomes.detail.proofAlt")}
                          className="max-h-72 w-full rounded-md object-contain bg-muted"
                        />
                      ) : (
                        <span className="text-sm underline">{proof.fileName}</span>
                      )}
                    </a>
                    <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span>
                        {personName(proof.uploadedBy)} ·{" "}
                        {dayjs(proof.createdAt).format("DD/MM HH:mm")}
                      </span>
                      <Badge
                        variant={
                          proof.status === PaymentProofStatus.APPROVED
                            ? "success"
                            : proof.status === PaymentProofStatus.REJECTED
                              ? "error"
                              : "warning"
                        }
                      >
                        {t(`incomes.proofStatus.${proof.status}`)}
                      </Badge>
                    </div>
                    {proof.rejectionReason && (
                      <p className="text-xs text-red-700">{proof.rejectionReason}</p>
                    )}
                  </div>
                ))}
                {permissions.canUploadProof && (
                  <>
                    <input
                      ref={fileInput}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) actions.uploadProof.mutate(file);
                        event.target.value = "";
                      }}
                    />
                    <Button
                      variant="outline"
                      disabled={busy}
                      onClick={() => fileInput.current?.click()}
                    >
                      <ImageUp data-icon="inline-start" />
                      {actions.uploadProof.isPending
                        ? t("incomes.detail.uploading")
                        : t("incomes.detail.uploadProof")}
                    </Button>
                  </>
                )}
              </section>
            )}
          </div>
        )}

        {(permissions.canApprove || permissions.canReject) && (
          <SheetFooter className="flex-row gap-2">
            {permissions.canReject && (
              <Button
                variant="outline"
                className="flex-1"
                disabled={busy}
                onClick={() => {
                  setReason("");
                  setRejectOpen(true);
                }}
              >
                {t("incomes.detail.reject")}
              </Button>
            )}
            {permissions.canApprove && (
              <Button
                className="flex-1"
                disabled={busy}
                onClick={() => actions.approve.mutate()}
              >
                {t("incomes.detail.approve")}
              </Button>
            )}
          </SheetFooter>
        )}
      </SheetContent>

      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent>
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (!reason.trim()) return;
              actions.reject.mutate(reason.trim(), {
                onSuccess: () => setRejectOpen(false),
              });
            }}
          >
            <DialogHeader>
              <DialogTitle>{t("incomes.detail.rejectTitle")}</DialogTitle>
            </DialogHeader>
            <div className="grid gap-1.5">
              <Label htmlFor="reject-reason">{t("incomes.detail.rejectReason")}</Label>
              <textarea
                id="reject-reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                rows={3}
                autoFocus
                className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRejectOpen(false)}
              >
                {t("common.cancel")}
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={!reason.trim() || actions.reject.isPending}
              >
                {t("incomes.detail.reject")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Sheet>
  );
};
