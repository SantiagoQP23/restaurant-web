import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import dayjs from "dayjs";
import type { ColumnDef } from "@tanstack/react-table";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DataTable } from "@/shared/components/data-table.component";
import { StatCard } from "@/shared/components/stat-card.component";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { downloadCsv } from "@/shared/lib/csv";
import { toDayStrings, type DateRange } from "@/shared/lib/date-range";
import { formatCurrency } from "@/shared/lib/utils";
import { useIsAdmin } from "@/modules/auth/hooks/useIsAdmin";
import { useAuthStore } from "@/modules/auth/store/auth.store";
import { BILLS_PAGE_SIZE, useBillsList, useStaff } from "../hooks/useReports";
import {
  BillSource,
  BillStatus,
  type BillListItem,
} from "../services/reports.service";
import { ExportButton } from "./export-button.component";

const ALL = "all";

const statusVariant = (status: BillStatus) =>
  status === BillStatus.PAID
    ? "success"
    : status === BillStatus.PARTIALLY_PAID
      ? "warning"
      : "neutral";

const personName = (bill: BillListItem) =>
  bill.owner?.person
    ? `${bill.owner.person.firstName} ${bill.owner.person.lastName}`.trim()
    : (bill.owner?.username ?? "");

/** Every bill in the range (the app's bills list). Non-admins see their own. */
export const BillsReport = ({ range }: { range: DateRange }) => {
  const { t } = useTranslation();
  const isAdmin = useIsAdmin();
  const userId = useAuthStore((state) => state.user?.id);
  const staff = useStaff();
  const [status, setStatus] = useState<"paid" | "unpaid" | "all">("all");
  const [ownerId, setOwnerId] = useState<string>(ALL);
  const [page, setPage] = useState(0);

  const filters = {
    status,
    ownerId: isAdmin ? (ownerId === ALL ? undefined : ownerId) : userId,
  };
  const { data, isLoading, isFetching } = useBillsList(range, filters, page);
  const bills = data?.bills ?? [];
  const count = data?.count ?? 0;
  const pages = Math.max(1, Math.ceil(count / BILLS_PAGE_SIZE));

  const reset = <T,>(setter: (value: T) => void) => (value: T) => {
    setter(value);
    setPage(0);
  };

  const billLabel = (bill: BillListItem) =>
    bill.label || t("reports.bills.billNumber", { num: bill.num });

  const origin = (bill: BillListItem) =>
    bill.source === BillSource.DIRECT || !bill.order
      ? t("reports.bills.directSale")
      : bill.order.table?.name
        ? t("reports.bills.orderAtTable", {
            num: bill.order.num,
            table: bill.order.table.name,
          })
        : t("reports.bills.order", { num: bill.order.num });

  const columns = useMemo<ColumnDef<BillListItem, unknown>[]>(
    () => [
      {
        accessorKey: "num",
        header: t("reports.bills.bill"),
        cell: ({ row }) => (
          <div>
            <div className="font-medium">{billLabel(row.original)}</div>
            <div className="text-xs text-muted-foreground">
              {origin(row.original)}
            </div>
          </div>
        ),
      },
      {
        id: "person",
        accessorFn: personName,
        header: t("reports.bills.person"),
      },
      {
        accessorKey: "status",
        header: t("reports.bills.status"),
        cell: ({ row }) => (
          <Badge variant={statusVariant(row.original.status)}>
            {t(`reports.bills.statuses.${row.original.status}`)}
          </Badge>
        ),
      },
      {
        accessorKey: "createdAt",
        header: t("reports.bills.date"),
        cell: ({ getValue }) => dayjs(getValue() as string).format("DD/MM/YYYY HH:mm"),
      },
      {
        accessorKey: "total",
        header: t("reports.bills.total"),
        meta: { align: "right" },
        cell: ({ getValue }) => formatCurrency(getValue() as number),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t],
  );

  const exportCsv = () => {
    const days = toDayStrings(range);
    downloadCsv(
      `cuentas_${days.startDate}_${days.endDate}_p${page + 1}`,
      [
        t("reports.bills.bill"),
        t("reports.bills.origin"),
        t("reports.bills.person"),
        t("reports.bills.status"),
        t("reports.bills.date"),
        t("reports.bills.total"),
      ],
      bills.map((bill) => [
        billLabel(bill),
        origin(bill),
        personName(bill),
        t(`reports.bills.statuses.${bill.status}`),
        dayjs(bill.createdAt).format("YYYY-MM-DD HH:mm"),
        Number(bill.total).toFixed(2),
      ]),
    );
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          title={t("reports.bills.totalSales")}
          value={formatCurrency(data?.totalSales ?? 0)}
          hint={t("reports.bills.count", { count })}
          loading={isLoading}
        />
        <StatCard
          title={t("reports.bills.paid")}
          value={formatCurrency(data?.totalPaid ?? 0)}
          hint={t("reports.bills.count", { count: data?.countPaid ?? 0 })}
          loading={isLoading}
        />
        <StatCard
          title={t("reports.bills.unpaid")}
          value={formatCurrency(data?.totalUnpaid ?? 0)}
          hint={t("reports.bills.count", { count: data?.countUnpaid ?? 0 })}
          loading={isLoading}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Select value={status} onValueChange={reset(setStatus as (v: string) => void)}>
          <SelectTrigger className="w-44" aria-label={t("reports.bills.status")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("reports.bills.filters.all")}</SelectItem>
            <SelectItem value="paid">{t("reports.bills.filters.paid")}</SelectItem>
            <SelectItem value="unpaid">{t("reports.bills.filters.unpaid")}</SelectItem>
          </SelectContent>
        </Select>
        {isAdmin && (
          <Select value={ownerId} onValueChange={reset(setOwnerId)}>
            <SelectTrigger className="w-52" aria-label={t("reports.bills.person")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t("reports.bills.filters.everyone")}</SelectItem>
              {(staff.data ?? []).map((person) => (
                <SelectItem key={person.id} value={person.id}>
                  {person.fullName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <div className="ml-auto">
          <ExportButton onClick={exportCsv} disabled={bills.length === 0} />
        </div>
      </div>

      <DataTable
        columns={columns}
        data={bills}
        isLoading={isLoading}
        getRowId={(row) => String(row.id)}
        empty={t("reports.bills.empty")}
        footer={
          count > BILLS_PAGE_SIZE && (
            <div className="flex items-center justify-end gap-2 border-t p-2 text-sm">
              <span className="text-muted-foreground">
                {t("common.pageOf", { page: page + 1, pages })}
              </span>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t("common.previous")}
                disabled={page === 0 || isFetching}
                onClick={() => setPage((p) => p - 1)}
              >
                <ChevronLeft />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t("common.next")}
                disabled={page + 1 >= pages || isFetching}
                onClick={() => setPage((p) => p + 1)}
              >
                <ChevronRight />
              </Button>
            </div>
          )
        }
      />
    </div>
  );
};
