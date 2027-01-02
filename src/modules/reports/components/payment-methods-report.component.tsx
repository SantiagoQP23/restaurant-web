import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/shared/components/data-table.component";
import { StatCard } from "@/shared/components/stat-card.component";
import { downloadCsv } from "@/shared/lib/csv";
import { toDayStrings, type DateRange } from "@/shared/lib/date-range";
import { formatCurrency } from "@/shared/lib/utils";
import { usePaymentMethodReport } from "../hooks/useReports";
import type {
  AccountReportItem,
  PaymentMethodReportItem,
} from "../services/reports.service";
import { ExportButton } from "./export-button.component";

const percent = (value: number) => `${Number(value ?? 0).toFixed(1)}%`;

/** Income per payment method and per account (the app's payment-method report). */
export const PaymentMethodsReport = ({ range }: { range: DateRange }) => {
  const { t } = useTranslation();
  const { data, isLoading } = usePaymentMethodReport(range);
  const methods = data?.report ?? [];
  const accounts = data?.accounts ?? [];
  const summary = data?.summary;
  const hasCommission = (summary?.totalCommission ?? 0) > 0;

  const methodColumns = useMemo<ColumnDef<PaymentMethodReportItem, unknown>[]>(
    () => [
      { accessorKey: "paymentMethodName", header: t("reports.methods.method") },
      {
        accessorKey: "transactionCount",
        header: t("reports.methods.transactions"),
        meta: { align: "right" },
      },
      ...(hasCommission
        ? ([
            {
              accessorKey: "totalGross",
              header: t("reports.methods.gross"),
              meta: { align: "right" },
              cell: ({ row }) =>
                formatCurrency(row.original.totalGross ?? row.original.totalIncome),
            },
            {
              accessorKey: "totalCommission",
              header: t("reports.methods.commission"),
              meta: { align: "right" },
              cell: ({ row }) => formatCurrency(row.original.totalCommission ?? 0),
            },
          ] as ColumnDef<PaymentMethodReportItem, unknown>[])
        : []),
      {
        accessorKey: "totalIncome",
        header: t("reports.methods.income"),
        meta: { align: "right" },
        cell: ({ getValue }) => formatCurrency(getValue() as number),
      },
      {
        accessorKey: "percentageOfIncome",
        header: t("reports.methods.share"),
        meta: { align: "right" },
        cell: ({ getValue }) => percent(getValue() as number),
      },
    ],
    [t, hasCommission],
  );

  const accountColumns = useMemo<ColumnDef<AccountReportItem, unknown>[]>(
    () => [
      { accessorKey: "accountName", header: t("reports.methods.account") },
      {
        accessorKey: "pendingCount",
        header: t("reports.methods.pending"),
        meta: { align: "right" },
      },
      {
        accessorKey: "totalIncome",
        header: t("reports.methods.income"),
        meta: { align: "right" },
        cell: ({ getValue }) => formatCurrency(getValue() as number),
      },
    ],
    [t],
  );

  const exportCsv = () => {
    const days = toDayStrings(range);
    downloadCsv(
      `metodos_de_pago_${days.startDate}_${days.endDate}`,
      [
        t("reports.methods.method"),
        t("reports.methods.transactions"),
        t("reports.methods.gross"),
        t("reports.methods.commission"),
        t("reports.methods.income"),
        t("reports.methods.share"),
      ],
      methods.map((m) => [
        m.paymentMethodName,
        m.transactionCount,
        Number(m.totalGross ?? m.totalIncome).toFixed(2),
        Number(m.totalCommission ?? 0).toFixed(2),
        Number(m.totalIncome).toFixed(2),
        Number(m.percentageOfIncome ?? 0).toFixed(1),
      ]),
    );
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          title={t("reports.methods.income")}
          value={formatCurrency(summary?.totalIncome ?? 0)}
          loading={isLoading}
        />
        <StatCard
          title={t("reports.methods.transactions")}
          value={summary?.totalTransactions ?? 0}
          loading={isLoading}
        />
        {hasCommission && (
          <StatCard
            title={t("reports.methods.commission")}
            value={formatCurrency(summary?.totalCommission ?? 0)}
            loading={isLoading}
          />
        )}
      </div>
      <div className="flex justify-end">
        <ExportButton onClick={exportCsv} disabled={methods.length === 0} />
      </div>
      <DataTable
        columns={methodColumns}
        data={methods}
        isLoading={isLoading}
        getRowId={(row) => String(row.paymentMethodId)}
        initialSorting={[{ id: "totalIncome", desc: true }]}
        empty={t("reports.methods.empty")}
      />
      <h2 className="pt-2 text-lg font-semibold">
        {t("reports.methods.accounts")}
      </h2>
      <DataTable
        columns={accountColumns}
        data={accounts}
        isLoading={isLoading}
        getRowId={(row) => String(row.accountId)}
        initialSorting={[{ id: "totalIncome", desc: true }]}
        empty={t("reports.methods.empty")}
      />
    </div>
  );
};
