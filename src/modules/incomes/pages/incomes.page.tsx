import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import dayjs from "dayjs";
import type { ColumnDef } from "@tanstack/react-table";
import { ChevronLeft, ChevronRight, Eye, EyeOff } from "lucide-react";
import { Card } from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Progress } from "@/shared/components/ui/progress";
import { Skeleton } from "@/shared/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { DataTable } from "@/shared/components/data-table.component";
import { DateRangeFilterBar } from "@/shared/components/date-range-filter.component";
import { useDateRangeFilter } from "@/shared/hooks/useDateRangeFilter";
import { useInvalidateOnSocketEvents } from "@/shared/hooks/useInvalidateOnSocketEvents";
import { toDayStrings } from "@/shared/lib/date-range";
import { downloadCsv } from "@/shared/lib/csv";
import { formatCurrency } from "@/shared/lib/utils";
import { useIsAdmin } from "@/modules/auth/hooks/useIsAdmin";
import { usePaymentMethods } from "@/modules/finances/hooks/usePaymentMethods";
import {
  reportKeys,
  useDailyReport,
  useDashboardStats,
  usePaymentMethodReport,
  useStaff,
} from "@/modules/reports/hooks/useReports";
import { ExportButton } from "@/modules/reports/components/export-button.component";
import {
  TRANSACTIONS_PAGE_SIZE,
  transactionKeys,
  useTransactionsList,
} from "../hooks/useTransactions";
import {
  TransactionStatus,
  isCashWithdrawal,
  personName,
  type Transaction,
  type TransactionFilters,
} from "../models/transaction.model";
import { TransactionStatusBadge } from "../components/transaction-status-badge.component";
import { TransactionDetailSheet } from "../components/transaction-detail-sheet.component";

const ALL = "all";
const SOCKET_EVENTS = [
  "payment-proof-uploaded",
  "payment-proof-approved",
  "payment-proof-rejected",
  "transaction-status-updated",
];
const REFRESH_KEYS = [transactionKeys.all, reportKeys.all];

const FilterSelect = ({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) => {
  const { t } = useTranslation();
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-44" aria-label={label}>
        <SelectValue placeholder={label} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>
          {label}: {t("incomes.filters.all")}
        </SelectItem>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};

/**
 * Ingresos, like the app's tab: billed vs collected, money per account,
 * per-person totals (owner/admin) and every payment with its detail.
 * Non-admins see their own payments (the backend scopes them).
 */
export const IncomesPage = () => {
  const { t } = useTranslation();
  const isAdmin = useIsAdmin();
  const dateRange = useDateRangeFilter("web_incomes_date_range");
  const { range } = dateRange;
  const days = toDayStrings(range);

  const [showTotal, setShowTotal] = useState(false);
  const [paymentMethodId, setPaymentMethodId] = useState(ALL);
  const [accountId, setAccountId] = useState(ALL);
  const [createdById, setCreatedById] = useState(ALL);
  const [page, setPage] = useState(0);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  useInvalidateOnSocketEvents(SOCKET_EVENTS, REFRESH_KEYS);

  const stats = useDashboardStats(range);
  const dailyReport = useDailyReport(range, isAdmin);
  const methodReport = usePaymentMethodReport(range);
  const { paymentMethodsQuery } = usePaymentMethods();
  const staff = useStaff();

  const filters: TransactionFilters = {
    startDate: days.startDate,
    endDate: days.endDate,
    paymentMethodId: paymentMethodId === ALL ? undefined : Number(paymentMethodId),
    accountId: accountId === ALL ? undefined : Number(accountId),
    createdById: isAdmin && createdById !== ALL ? createdById : undefined,
    excludeCashMovements: true,
    limit: TRANSACTIONS_PAGE_SIZE,
    offset: page * TRANSACTIONS_PAGE_SIZE,
  };
  const list = useTransactionsList(filters);
  const transactions = list.data?.transactions ?? [];
  const count = list.data?.count ?? 0;
  const pages = Math.max(1, Math.ceil(count / TRANSACTIONS_PAGE_SIZE));
  const pendingCount =
    (list.data?.statusCounts?.[TransactionStatus.PENDING_PROOF] ?? 0) +
    (list.data?.statusCounts?.[TransactionStatus.PENDING_APPROVAL] ?? 0);

  const setFilter = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setPage(0);
  };

  // Every account, even without income, with its pending count. Older
  // backends only send income per method, so add that up instead.
  const accounts = useMemo(() => {
    const report = methodReport.data;
    if (report?.accounts) return report.accounts;
    const byId = new Map<
      number,
      { accountId: number; accountName: string; totalIncome: number; pendingCount: number }
    >();
    report?.report.forEach((method) =>
      method.incomeByAccount.forEach((account) => {
        const existing = byId.get(account.accountId);
        if (existing) existing.totalIncome += account.totalIncome;
        else byId.set(account.accountId, { ...account, pendingCount: 0 });
      }),
    );
    return [...byId.values()].sort((a, b) => b.totalIncome - a.totalIncome);
  }, [methodReport.data]);

  const accountOptions = useMemo(() => {
    const byId = new Map<number, string>();
    paymentMethodsQuery.data?.forEach((method) =>
      method.allowedDestinationAccounts?.forEach((account) =>
        byId.set(account.id, account.name),
      ),
    );
    accounts.forEach((account) => byId.set(account.accountId, account.accountName));
    return [...byId].map(([id, name]) => ({ value: String(id), label: name }));
  }, [paymentMethodsQuery.data, accounts]);

  const totalAmount = stats.data?.totalAmount ?? 0;
  const totalIncome = stats.data?.totalIncome ?? 0;
  const totalCommission = methodReport.data?.summary.totalCommission ?? 0;
  const formattedTotal = formatCurrency(totalAmount);

  const columns = useMemo<ColumnDef<Transaction>[]>(
    () => [
      {
        id: "num",
        header: "#",
        accessorKey: "num",
        cell: ({ row }) => <span className="tabular-nums">{row.original.num}</span>,
      },
      {
        id: "date",
        header: t("incomes.columns.date"),
        accessorFn: (row) => row.createdAt,
        cell: ({ row }) => dayjs(row.original.createdAt).format("DD/MM HH:mm"),
      },
      {
        id: "name",
        header: t("incomes.columns.concept"),
        accessorFn: (row) => row.name,
        cell: ({ row }) => (
          <div className="min-w-0">
            <div className="truncate font-medium">{row.original.name}</div>
            {row.original.description && (
              <div className="truncate text-xs text-muted-foreground">
                {row.original.description}
              </div>
            )}
          </div>
        ),
      },
      {
        id: "method",
        header: t("incomes.columns.method"),
        accessorFn: (row) => row.paymentMethod?.name ?? "",
      },
      {
        id: "account",
        header: t("incomes.columns.account"),
        accessorFn: (row) => row.account?.name ?? "",
      },
      ...(isAdmin
        ? ([
            {
              id: "person",
              header: t("incomes.columns.person"),
              accessorFn: (row) => personName(row.createdBy),
            },
          ] satisfies ColumnDef<Transaction>[])
        : []),
      {
        id: "status",
        header: t("incomes.columns.status"),
        accessorFn: (row) => row.status,
        cell: ({ row }) =>
          row.original.status === TransactionStatus.COMPLETED ? null : (
            <TransactionStatusBadge status={row.original.status} />
          ),
      },
      {
        id: "amount",
        header: t("incomes.columns.amount"),
        accessorFn: (row) => Number(row.amount),
        meta: { align: "right" },
        cell: ({ row }) => (
          <span className="font-medium tabular-nums">
            {isCashWithdrawal(row.original) ? "-" : ""}
            {formatCurrency(row.original.amount)}
          </span>
        ),
      },
    ],
    [t, isAdmin],
  );

  const exportCsv = () =>
    downloadCsv(
      `ingresos_${days.startDate}_${days.endDate}`,
      [
        "#",
        t("incomes.columns.date"),
        t("incomes.columns.concept"),
        t("incomes.columns.method"),
        t("incomes.columns.account"),
        t("incomes.columns.person"),
        t("incomes.columns.status"),
        t("incomes.columns.amount"),
      ],
      transactions.map((row) => [
        row.num,
        dayjs(row.createdAt).format("YYYY-MM-DD HH:mm"),
        row.name,
        row.paymentMethod?.name ?? "",
        row.account?.name ?? "",
        personName(row.createdBy),
        t(`incomes.status.${row.status}`),
        Number(row.amount).toFixed(2),
      ]),
    );

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">{t("incomes.title")}</h1>
      <DateRangeFilterBar state={dateRange} />

      <Card className="gap-4 p-5">
        <div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            {t("incomes.totalAmount")}
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => setShowTotal((value) => !value)}
              aria-label={showTotal ? t("incomes.hide") : t("incomes.show")}
            >
              {showTotal ? <EyeOff /> : <Eye />}
            </Button>
          </div>
          {stats.isLoading ? (
            <Skeleton className="h-10 w-48" />
          ) : (
            <div className="text-4xl font-semibold tabular-nums">
              {showTotal ? formattedTotal : formattedTotal.replace(/\d/g, "*")}
            </div>
          )}
        </div>
        <div className="grid gap-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">{t("incomes.totalIncome")}</span>
            <span className="font-semibold tabular-nums">
              {formatCurrency(totalIncome)}
            </span>
          </div>
          <Progress value={Math.min(100, (totalIncome / (totalAmount || 1)) * 100)} />
        </div>
        {totalCommission > 0 && (
          <div className="flex items-center justify-between border-t pt-3 text-sm">
            <span className="text-muted-foreground">
              {t("incomes.cardCommission")}
            </span>
            <span className="tabular-nums">
              {formatCurrency(methodReport.data?.summary.totalGross ?? 0)} −{" "}
              {formatCurrency(totalCommission)}
            </span>
          </div>
        )}
      </Card>

      {accounts.length > 0 && (
        <section className="grid gap-3">
          <h2 className="text-lg font-semibold">{t("incomes.accounts")}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {accounts.map((account) => (
              <Card
                key={account.accountId}
                className="cursor-pointer gap-1 p-4 hover:bg-muted/50"
                role="button"
                tabIndex={0}
                onClick={() =>
                  setFilter(setAccountId)(
                    accountId === String(account.accountId)
                      ? ALL
                      : String(account.accountId),
                  )
                }
                data-selected={accountId === String(account.accountId)}
              >
                <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
                  <span className="truncate">{account.accountName}</span>
                  {account.pendingCount > 0 && (
                    <Badge variant="warning" size="sm">
                      {t("incomes.pendingCount", { count: account.pendingCount })}
                    </Badge>
                  )}
                </div>
                <div className="text-xl font-semibold tabular-nums">
                  {formatCurrency(account.totalIncome)}
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      {isAdmin && (dailyReport.data?.waiterStats.length ?? 0) > 0 && (
        <section className="grid gap-3">
          <h2 className="text-lg font-semibold">{t("incomes.byPerson")}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {dailyReport.data!.waiterStats.map((waiter) => (
              <Card key={waiter.userId} className="gap-2 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium">
                    {waiter.fullName || waiter.username}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {t(`roles.${waiter.roleName}`, { defaultValue: waiter.roleName })}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">{t("incomes.collected")}</span>
                  <span className="font-semibold tabular-nums">
                    {formatCurrency(waiter.totalIncome)}
                  </span>
                </div>
                <Progress
                  value={Math.min(
                    100,
                    (waiter.totalIncome / (waiter.totalAmount || 1)) * 100,
                  )}
                />
                <div className="text-xs text-muted-foreground">
                  {t("incomes.ofBilled", { amount: formatCurrency(waiter.totalAmount) })}
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      <section className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            {t("incomes.transactions")}
            {pendingCount > 0 && (
              <Badge variant="warning" size="sm">
                {t("incomes.pendingCount", { count: pendingCount })}
              </Badge>
            )}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <FilterSelect
              label={t("incomes.columns.method")}
              value={paymentMethodId}
              onChange={setFilter(setPaymentMethodId)}
              options={(paymentMethodsQuery.data ?? []).map((method) => ({
                value: String(method.id),
                label: method.name,
              }))}
            />
            <FilterSelect
              label={t("incomes.columns.account")}
              value={accountId}
              onChange={setFilter(setAccountId)}
              options={accountOptions}
            />
            {isAdmin && (
              <FilterSelect
                label={t("incomes.columns.person")}
                value={createdById}
                onChange={setFilter(setCreatedById)}
                options={(staff.data ?? []).map((person) => ({
                  value: person.id,
                  label: person.fullName,
                }))}
              />
            )}
            <ExportButton onClick={exportCsv} disabled={!transactions.length} />
          </div>
        </div>

        <DataTable
          columns={columns}
          data={transactions}
          isLoading={list.isLoading}
          empty={t("incomes.empty")}
          getRowId={(row) => String(row.id)}
          onRowClick={(row) => setSelectedId(row.id)}
          isRowSelected={(row) => row.id === selectedId}
        />

        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            {t("incomes.count", { count })}
            {list.data && ` · ${formatCurrency(list.data.totalIncome)}`}
          </span>
          {pages > 1 && (
            <div className="flex items-center gap-2">
              <span>{t("common.pageOf", { page: page + 1, pages })}</span>
              <Button
                variant="outline"
                size="icon-sm"
                disabled={page === 0 || list.isFetching}
                onClick={() => setPage((value) => value - 1)}
                aria-label={t("common.previous")}
              >
                <ChevronLeft />
              </Button>
              <Button
                variant="outline"
                size="icon-sm"
                disabled={page + 1 >= pages || list.isFetching}
                onClick={() => setPage((value) => value + 1)}
                aria-label={t("common.next")}
              >
                <ChevronRight />
              </Button>
            </div>
          )}
        </div>
      </section>

      <TransactionDetailSheet
        transactionId={selectedId}
        onClose={() => setSelectedId(null)}
      />
    </div>
  );
};
