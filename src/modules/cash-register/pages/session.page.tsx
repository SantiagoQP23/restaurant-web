import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "@tanstack/react-router";
import dayjs from "dayjs";
import { toast } from "sonner";
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpFromLine,
  Lock,
  UserRoundPen,
} from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Chip } from "@/shared/components/ui/chip";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { formatCurrency } from "@/shared/lib/utils";
import { getErrorMessage } from "@/shared/lib/errors/get-error-message";
import {
  CashSessionStatus,
  isRegisterHolder,
  registerHolder,
  type CashSessionDetail,
} from "@/core/cash-sessions/models/cash-session.model";
import {
  isCashDeposit,
  isCashWithdrawal,
  type Transaction,
} from "@/core/transactions/models/transaction.model";
import { TransactionStatus } from "@/core/transactions/models/transaction-status.enum";
import { ConfirmDialog } from "@/modules/orders/components/order-dialogs.component";
import { TransactionStatusBadge } from "@/modules/incomes/components/transaction-status-badge.component";
import { TransactionDetailSheet } from "@/modules/incomes/components/transaction-detail-sheet.component";
import type { TransactionStatus as IncomeStatus } from "@/modules/incomes/models/transaction.model";
import {
  useCancelCashMovement,
  useCashRoles,
  useCashSession,
  useCashSessionsRealtime,
} from "../hooks/useCashSessions";
import { useCashCountDraftKey } from "../hooks/useCashCount";
import { useCashCountDraftStore } from "../store/cash-count-draft.store";
import {
  CashMovementDialog,
  CloseSessionDialog,
  ReassignDialog,
} from "../components/cash-dialogs.component";
import { DifferenceText } from "../components/cash-counter.component";

type Tab = "all" | "sales" | "deposits" | "withdrawals";
const matches = (tr: Transaction, tab: Tab) =>
  tab === "deposits"
    ? isCashDeposit(tr)
    : tab === "withdrawals"
      ? isCashWithdrawal(tr)
      : tab === "sales"
        ? !isCashDeposit(tr) && !isCashWithdrawal(tr)
        : true;

const name = (
  user?: { username?: string; person?: { firstName?: string } | null } | null,
) => user?.person?.firstName ?? user?.username ?? "—";

const Row = ({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) => (
  <div className="flex items-center justify-between gap-3 py-1.5 text-sm">
    <span className="text-muted-foreground">{label}</span>
    <span className="text-right tabular-nums">{children}</span>
  </div>
);

const SessionBody = ({ session }: { session: CashSessionDetail }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { isManager, userId } = useCashRoles();
  const cancel = useCancelCashMovement();
  const [dialog, setDialog] = useState<
    "close" | "reassign" | "deposit" | "withdraw" | null
  >(null);
  const [tab, setTab] = useState<Tab>("all");
  const [openTx, setOpenTx] = useState<number | null>(null);
  const [cancelling, setCancelling] = useState<Transaction | null>(null);
  const closeKey = useCashCountDraftKey("close", session.id);
  const reassignKey = useCashCountDraftKey("reassign", session.id);
  const hasCloseDraft = useCashCountDraftStore(
    (s) => !!closeKey && !!s.drafts[closeKey],
  );
  const hasReassignDraft = useCashCountDraftStore(
    (s) => !!reassignKey && !!s.drafts[reassignKey],
  );

  const isOpen = session.status === CashSessionStatus.OPEN;
  const canAct = isOpen && (isManager || isRegisterHolder(session, userId));
  const s = session.summary;
  const movements = session.transactions.filter((tr) => matches(tr, tab));
  const fmt = (d?: string | null) =>
    d ? dayjs(d).format("DD/MM/YYYY HH:mm") : "—";

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-4 p-4 md:p-6">
      <header className="flex flex-wrap items-center gap-3">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t("appCommon.actions.back")}
          onClick={() => navigate({ to: "/app/cash" })}
        >
          <ArrowLeft />
        </Button>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold">{session.account.name}</h1>
            <Badge variant={isOpen ? "success" : "neutral"}>
              {isOpen
                ? t("appCommon.cashRegister.open")
                : t("appCommon.cashRegister.closed")}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {fmt(session.openedAt)}
            {session.closedAt && ` – ${fmt(session.closedAt)}`}
          </p>
        </div>
        {canAct && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setDialog("deposit")}>
              <ArrowDownToLine data-icon="inline-start" />
              {t("appCommon.cashRegister.deposit.action")}
            </Button>
            <Button variant="outline" onClick={() => setDialog("withdraw")}>
              <ArrowUpFromLine data-icon="inline-start" />
              {t("appCommon.cashRegister.withdraw.action")}
            </Button>
            <Button variant="outline" onClick={() => setDialog("reassign")}>
              <UserRoundPen data-icon="inline-start" />
              {hasReassignDraft
                ? t("appCommon.cashRegister.draft.continueHandover")
                : t("appCommon.cashRegister.reassign.action")}
            </Button>
            <Button onClick={() => setDialog("close")}>
              <Lock data-icon="inline-start" />
              {hasCloseDraft
                ? t("appCommon.cashRegister.draft.continueClosing")
                : t("appCommon.cashRegister.closeRegister")}
            </Button>
          </div>
        )}
      </header>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardContent className="grid">
            <h2 className="mb-1 font-medium">
              {t("appCommon.cashRegister.summary.totalsTitle")}
            </h2>
            <Row label={t("appCommon.cashRegister.summary.opening")}>
              {formatCurrency(s.openingAmount)}
            </Row>
            <Row
              label={`${t("appCommon.cashRegister.summary.income")} (${s.incomeCount})`}
            >
              + {formatCurrency(s.cashIncome)}
            </Row>
            <Row
              label={`${t("appCommon.cashRegister.summary.added")} (${s.inCount})`}
            >
              + {formatCurrency(s.cashIn)}
            </Row>
            <Row
              label={`${t("appCommon.cashRegister.summary.out")} (${s.outCount})`}
            >
              − {formatCurrency(s.cashOut)}
            </Row>
            {s.pendingCount > 0 && (
              <Row
                label={`${t("appCommon.cashRegister.summary.pending")} (${s.pendingCount})`}
              >
                − {formatCurrency(s.pendingOut)}
              </Row>
            )}
            <div className="mt-1 border-t pt-1">
              <Row label={t("appCommon.cashRegister.summary.expected")}>
                <span className="font-semibold">
                  {s.expectedAmount != null
                    ? formatCurrency(s.expectedAmount)
                    : t("appCommon.cashRegister.summary.expectedHidden")}
                </span>
              </Row>
              {!isOpen && (
                <>
                  <Row label={t("appCommon.cashRegister.summary.counted")}>
                    {session.countedAmount != null
                      ? formatCurrency(session.countedAmount)
                      : t("appCommon.cashRegister.summary.notCounted")}
                  </Row>
                  <Row label={t("appCommon.cashRegister.summary.difference")}>
                    <DifferenceText difference={session.difference} />
                  </Row>
                </>
              )}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="grid">
            <h2 className="mb-1 font-medium">
              {t("appCommon.cashRegister.summary.detailsTitle")}
            </h2>
            <Row label={t("appCommon.cashRegister.summary.openedBy")}>
              {name(session.openedBy)}
            </Row>
            {isOpen && (
              <Row label={t("appCommon.cashRegister.summary.responsible")}>
                {name(registerHolder(session))}
              </Row>
            )}
            {!isOpen && (
              <Row label={t("appCommon.cashRegister.summary.closedBy")}>
                {name(session.closedBy)}
              </Row>
            )}
            {session.note && (
              <Row label={t("appCommon.cashRegister.summary.note")}>
                {session.note}
              </Row>
            )}
            {session.adjustedAfterClose && (
              <p className="text-sm text-muted-foreground">
                {t("appCommon.cashRegister.summary.adjusted")}
              </p>
            )}
            {!!session.assignments?.length && (
              <div className="mt-2 border-t pt-2">
                <h3 className="text-sm font-medium">
                  {t("appCommon.cashRegister.reassign.history")}
                </h3>
                {session.assignments.map((a) => (
                  <div key={a.id} className="grid py-1.5 text-sm">
                    <div className="flex justify-between gap-2">
                      <span>
                        {dayjs(a.assignedAt).format("HH:mm")} ·{" "}
                        {name(a.fromUser)} → {name(a.toUser)}
                      </span>
                      <DifferenceText
                        difference={
                          a.countedAmount != null ? a.difference : null
                        }
                      />
                    </div>
                    {a.note && (
                      <span className="text-muted-foreground">{a.note}</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="grid gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-medium">
              {t("appCommon.cashRegister.summary.movements")}
            </h2>
            <div className="flex flex-wrap gap-2">
              {(["all", "sales", "deposits", "withdrawals"] as const).map(
                (key) => (
                  <Chip
                    key={key}
                    selected={tab === key}
                    onClick={() => setTab(key)}
                  >
                    {t(`appCommon.cashRegister.summary.movementTabs.${key}`)}
                  </Chip>
                ),
              )}
            </div>
          </div>
          {movements.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("appCommon.cashRegister.summary.noMovements")}
            </p>
          ) : (
            <div className="divide-y">
              {movements.map((tr) => {
                const out = isCashWithdrawal(tr);
                const movement = out || isCashDeposit(tr);
                const cancelled = tr.status === TransactionStatus.CANCELLED;
                return (
                  <div
                    key={tr.id}
                    className="flex items-center gap-3 py-2 text-sm"
                  >
                    <button
                      type="button"
                      className="min-w-0 flex-1 text-left hover:underline"
                      onClick={() => setOpenTx(tr.id)}
                    >
                      <div className="truncate font-medium">
                        {out
                          ? t("appCommon.cashRegister.withdrawalLabel")
                          : isCashDeposit(tr)
                            ? t("appCommon.cashRegister.depositLabel")
                            : tr.name}
                      </div>
                      <div className="truncate text-xs text-muted-foreground">
                        {dayjs(tr.createdAt).format("HH:mm")} ·{" "}
                        {name(tr.createdBy)}
                        {tr.description && ` · ${tr.description}`}
                      </div>
                    </button>
                    {tr.status !== TransactionStatus.COMPLETED && (
                      <TransactionStatusBadge
                        status={tr.status as unknown as IncomeStatus}
                      />
                    )}
                    <span
                      className={
                        cancelled
                          ? "tabular-nums line-through text-muted-foreground"
                          : "font-medium tabular-nums"
                      }
                    >
                      {out ? "− " : "+ "}
                      {formatCurrency(Number(tr.amount))}
                    </span>
                    {isManager && movement && !cancelled && isOpen && (
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => setCancelling(tr)}
                      >
                        {t("appCommon.cashRegister.cancelMovement.confirm")}
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <CloseSessionDialog
        session={session}
        open={dialog === "close"}
        onClose={() => setDialog(null)}
      />
      <ReassignDialog
        session={session}
        open={dialog === "reassign"}
        onClose={() => setDialog(null)}
      />
      <CashMovementDialog
        kind={dialog === "deposit" || dialog === "withdraw" ? dialog : null}
        accountId={session.account.id}
        onClose={() => setDialog(null)}
      />
      <ConfirmDialog
        open={!!cancelling}
        title={t("appCommon.cashRegister.cancelMovement.title")}
        message={t("appCommon.cashRegister.cancelMovement.message", {
          amount: formatCurrency(Number(cancelling?.amount ?? 0)),
        })}
        confirmLabel={t("appCommon.cashRegister.cancelMovement.confirm")}
        destructive
        onCancel={() => setCancelling(null)}
        onConfirm={() =>
          cancelling &&
          cancel.mutate(cancelling.id, {
            onSuccess: () => {
              toast.success(t("appCommon.cashRegister.cancelMovement.done"));
              setCancelling(null);
            },
            onError: (error) => toast.error(getErrorMessage(error)),
          })
        }
      />
      <TransactionDetailSheet
        transactionId={openTx}
        onClose={() => setOpenTx(null)}
      />
    </div>
  );
};

export const CashSessionPage = () => {
  const { t } = useTranslation();
  const { sessionId } = useParams({ strict: false }) as { sessionId: string };
  const { data, isLoading } = useCashSession(Number(sessionId));
  useCashSessionsRealtime();
  if (data) return <SessionBody session={data} />;
  return (
    <div className="p-6">
      {isLoading ? (
        <Skeleton className="h-64" />
      ) : (
        <p className="text-muted-foreground">{t("cashWeb.notFound")}</p>
      )}
    </div>
  );
};
