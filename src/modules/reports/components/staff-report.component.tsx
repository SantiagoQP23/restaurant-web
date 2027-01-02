import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/shared/components/data-table.component";
import { StatCard } from "@/shared/components/stat-card.component";
import { downloadCsv } from "@/shared/lib/csv";
import { toDayStrings, type DateRange } from "@/shared/lib/date-range";
import { formatCurrency } from "@/shared/lib/utils";
import { useDailyReport } from "../hooks/useReports";
import type { WaiterStats } from "../services/reports.service";
import { ExportButton } from "./export-button.component";

/** Totals per person for the range (the app's daily report, owner/admin). */
export const StaffReport = ({ range }: { range: DateRange }) => {
  const { t } = useTranslation();
  const { data, isLoading } = useDailyReport(range);
  const rows = data?.waiterStats ?? [];

  const columns = useMemo<ColumnDef<WaiterStats, unknown>[]>(
    () => [
      {
        accessorKey: "fullName",
        header: t("reports.staff.person"),
        cell: ({ row }) => (
          <div>
            <div className="font-medium">
              {row.original.fullName || row.original.username}
            </div>
            <div className="text-xs text-muted-foreground">
              {t(`roles.${row.original.roleName}`, {
                defaultValue: row.original.roleName,
              })}
            </div>
          </div>
        ),
      },
      {
        accessorKey: "totalOrders",
        header: t("reports.staff.orders"),
        meta: { align: "right" },
      },
      {
        accessorKey: "totalAmount",
        header: t("reports.staff.amount"),
        meta: { align: "right" },
        cell: ({ getValue }) => formatCurrency(getValue() as number),
      },
      {
        accessorKey: "totalIncome",
        header: t("reports.staff.collected"),
        meta: { align: "right" },
        cell: ({ getValue }) => formatCurrency(getValue() as number),
      },
      {
        accessorKey: "totalBills",
        header: t("reports.staff.bills"),
        meta: { align: "right" },
      },
      {
        accessorKey: "averageOrderAmount",
        header: t("reports.staff.average"),
        meta: { align: "right" },
        cell: ({ getValue }) => formatCurrency((getValue() as number) ?? 0),
      },
    ],
    [t],
  );

  const exportCsv = () => {
    const days = toDayStrings(range);
    downloadCsv(
      `personal_${days.startDate}_${days.endDate}`,
      [
        t("reports.staff.person"),
        t("reports.staff.role"),
        t("reports.staff.orders"),
        t("reports.staff.amount"),
        t("reports.staff.collected"),
        t("reports.staff.bills"),
        t("reports.staff.average"),
      ],
      rows.map((row) => [
        row.fullName || row.username,
        t(`roles.${row.roleName}`, { defaultValue: row.roleName }),
        row.totalOrders,
        Number(row.totalAmount).toFixed(2),
        Number(row.totalIncome).toFixed(2),
        row.totalBills,
        Number(row.averageOrderAmount ?? 0).toFixed(2),
      ]),
    );
  };

  const summary = data?.summary;

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title={t("reports.staff.orders")}
          value={summary?.totalOrders ?? 0}
          loading={isLoading}
        />
        <StatCard
          title={t("reports.staff.amount")}
          value={formatCurrency(summary?.totalAmount ?? 0)}
          loading={isLoading}
        />
        <StatCard
          title={t("reports.staff.collected")}
          value={formatCurrency(summary?.totalIncome ?? 0)}
          loading={isLoading}
        />
        <StatCard
          title={t("reports.staff.average")}
          value={formatCurrency(summary?.averageOrderAmount ?? 0)}
          loading={isLoading}
        />
      </div>
      <div className="flex justify-end">
        <ExportButton onClick={exportCsv} disabled={rows.length === 0} />
      </div>
      <DataTable
        columns={columns}
        data={rows}
        isLoading={isLoading}
        getRowId={(row) => row.userId}
        initialSorting={[{ id: "totalAmount", desc: true }]}
        empty={t("reports.staff.empty")}
      />
    </div>
  );
};
