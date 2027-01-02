import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "@tanstack/react-router";
import dayjs from "dayjs";
import type { ColumnDef } from "@tanstack/react-table";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Chip } from "@/shared/components/ui/chip";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { DataTable } from "@/shared/components/data-table.component";
import { DateRangeFilterBar } from "@/shared/components/date-range-filter.component";
import { StatCard } from "@/shared/components/stat-card.component";
import { useDateRangeFilter } from "@/shared/hooks/useDateRangeFilter";
import { toDayStrings } from "@/shared/lib/date-range";
import { formatCurrency } from "@/shared/lib/utils";
import { useIsAdmin } from "@/modules/auth/hooks/useIsAdmin";
import { useStaff } from "@/modules/reports/hooks/useReports";
import { BillSource, type Bill } from "@/core/orders/models/bill.model";
import { BillStatusFilter } from "@/core/orders/dto/bill-list-filters.dto";
import { getBillAmountDue } from "@/core/orders/utils/bill-payment.util";
import { useBillList } from "../hooks/useBills";
import { billStatus, billTitle } from "../models/bill-labels";

const PAGE_SIZE = 20;
const ALL = "all";

/** Ventas: the bills of a day range (order bills and direct sales). */
export const SalesPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isAdmin = useIsAdmin();
  const staff = useStaff();
  const dateRange = useDateRangeFilter("web_sales_range");
  const days = toDayStrings(dateRange.range);
  const [status, setStatus] = useState(BillStatusFilter.ALL);
  const [source, setSource] = useState<BillSource | typeof ALL>(ALL);
  const [ownerId, setOwnerId] = useState(ALL);
  const [page, setPage] = useState(0);
  const list = useBillList({
    ...days,
    status,
    source: source === ALL ? undefined : source,
    ownerId: isAdmin && ownerId !== ALL ? ownerId : undefined,
    limit: PAGE_SIZE,
    offset: page * PAGE_SIZE,
  });
  const bills = list.data?.bills ?? [];
  const count = list.data?.count ?? 0;
  const pages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const resetPage =
    <T,>(set: (v: T) => void) =>
    (value: T) => {
      set(value);
      setPage(0);
    };

  const columns = useMemo<ColumnDef<Bill>[]>(
    () => [
      {
        id: "title",
        header: t("bills.bill"),
        cell: ({ row }) => (
          <div className="grid">
            <span className="font-medium">{billTitle(t, row.original)}</span>
            {row.original.order && (
              <span className="text-xs text-muted-foreground">
                {t("bills.details.orderNumber", {
                  number: row.original.order.num,
                })}
              </span>
            )}
          </div>
        ),
      },
      {
        accessorKey: "createdAt",
        header: t("orders.details.date"),
        cell: ({ row }) =>
          dayjs(row.original.createdAt).format("DD/MM/YYYY HH:mm"),
      },
      {
        id: "owner",
        header: t("billsWeb.owner"),
        cell: ({ row }) =>
          row.original.owner?.person?.firstName ??
          row.original.owner?.username ??
          "",
      },
      {
        id: "status",
        header: t("bills.filters.paymentStatus"),
        cell: ({ row }) => {
          const s = billStatus(t, row.original);
          return <Badge variant={s.variant}>{s.text}</Badge>;
        },
      },
      {
        id: "due",
        header: t("bills.details.remaining"),
        meta: { align: "right" },
        cell: ({ row }) => {
          const due = getBillAmountDue(row.original);
          return due > 0 ? (
            <span className="tabular-nums">{formatCurrency(due)}</span>
          ) : (
            ""
          );
        },
      },
      {
        accessorKey: "total",
        header: t("bills.details.total"),
        meta: { align: "right" },
        cell: ({ row }) => (
          <span className="font-medium tabular-nums">
            {formatCurrency(Number(row.original.total))}
          </span>
        ),
      },
    ],
    [t],
  );

  return (
    <div className="flex flex-col gap-6 p-6 md:p-10">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{t("billsWeb.sales")}</h1>
          <p className="text-sm text-muted-foreground">
            {t("billsWeb.salesSubtitle")}
          </p>
        </div>
        <Button asChild>
          <Link to="/app/sales/new">
            <Plus data-icon="inline-start" />
            {t("bills.list.newSale")}
          </Link>
        </Button>
      </header>
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          title={t("billsWeb.totalSales")}
          value={formatCurrency(list.data?.totalSales ?? 0)}
          hint={t("bills.list.salesCount", { count })}
          loading={list.isLoading}
        />
        <StatCard
          title={t("bills.filters.paidCount")}
          value={formatCurrency(list.data?.totalPaid ?? 0)}
          hint={String(list.data?.countPaid ?? 0)}
          loading={list.isLoading}
        />
        <StatCard
          title={t("bills.filters.unpaidCount")}
          value={formatCurrency(list.data?.totalUnpaid ?? 0)}
          hint={String(list.data?.countUnpaid ?? 0)}
          loading={list.isLoading}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <DateRangeFilterBar
          state={{
            ...dateRange,
            setFilter: resetPage(dateRange.setFilter),
            applyCustom: resetPage(dateRange.applyCustom),
          }}
        />
        <div className="flex flex-wrap gap-2">
          {[
            BillStatusFilter.ALL,
            BillStatusFilter.UNPAID,
            BillStatusFilter.PAID,
          ].map((value) => (
            <Chip
              key={value}
              selected={status === value}
              onClick={() => resetPage(setStatus)(value)}
            >
              {t(`bills.filters.${value}`)}
            </Chip>
          ))}
        </div>
        <Select
          value={source}
          onValueChange={resetPage((v: string) => setSource(v as BillSource))}
        >
          <SelectTrigger
            className="w-44"
            aria-label={t("bills.filters.source")}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t("bills.filters.allSources")}</SelectItem>
            <SelectItem value={BillSource.ORDER}>
              {t("bills.filters.order")}
            </SelectItem>
            <SelectItem value={BillSource.DIRECT}>
              {t("bills.filters.direct")}
            </SelectItem>
          </SelectContent>
        </Select>
        {isAdmin && (
          <Select value={ownerId} onValueChange={resetPage(setOwnerId)}>
            <SelectTrigger
              className="w-52"
              aria-label={t("bills.filters.waiter")}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>
                {t("bills.filters.allWaiters")}
              </SelectItem>
              {(staff.data ?? []).map((person) => (
                <SelectItem key={person.id} value={person.id}>
                  {person.fullName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
      <DataTable
        columns={columns}
        data={bills}
        isLoading={list.isLoading}
        empty={t("bills.list.noBillsToday")}
        getRowId={(row) => String(row.id)}
        onRowClick={(row) =>
          navigate({
            to: "/app/bills/$billId",
            params: { billId: String(row.id) },
          })
        }
      />
      {pages > 1 && (
        <div className="flex items-center justify-end gap-2 text-sm text-muted-foreground">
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
  );
};
