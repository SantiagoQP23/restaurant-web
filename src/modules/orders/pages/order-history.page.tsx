import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "@tanstack/react-router";
import dayjs from "dayjs";
import type { ColumnDef } from "@tanstack/react-table";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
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
import { toDayStrings } from "@/shared/lib/date-range";
import { formatCurrency } from "@/shared/lib/utils";
import { useIsAdmin } from "@/modules/auth/hooks/useIsAdmin";
import { useStaff } from "@/modules/reports/hooks/useReports";
import type { Order } from "@/core/orders/models/order.model";
import { useOrderHistory } from "../hooks/useOrderDetail";
import {
  orderPlace,
  paymentText,
  paymentVariant,
  statusText,
  statusVariant,
} from "../models/order-labels";

const PAGE_SIZE = 20;
const ALL = "all";

/** Historial de pedidos: every order of a day range, open or closed. */
export const OrderHistoryPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isAdmin = useIsAdmin();
  const staff = useStaff();
  const dateRange = useDateRangeFilter("web_order_history_range");
  const days = toDayStrings(dateRange.range);
  const [userId, setUserId] = useState(ALL);
  const [page, setPage] = useState(0);
  const filters = {
    ...days,
    // Non-admins only ever get their own orders from the server.
    userId: isAdmin && userId !== ALL ? userId : undefined,
    limit: PAGE_SIZE,
    offset: page * PAGE_SIZE,
  };
  const history = useOrderHistory(filters);
  const orders = history.data?.orders ?? [];
  const count = history.data?.count ?? 0;
  const pages = Math.max(1, Math.ceil(count / PAGE_SIZE));

  const columns = useMemo<ColumnDef<Order>[]>(
    () => [
      {
        accessorKey: "num",
        header: "#",
        cell: ({ row }) => (
          <span className="font-medium">#{row.original.num}</span>
        ),
      },
      {
        accessorKey: "createdAt",
        header: t("orders.details.date"),
        cell: ({ row }) =>
          dayjs(row.original.createdAt).format("DD/MM/YYYY HH:mm"),
      },
      {
        id: "place",
        header: t("orders.details.table"),
        cell: ({ row }) => orderPlace(t, row.original),
      },
      {
        id: "waiter",
        header: t("orders.details.waiter"),
        cell: ({ row }) => row.original.user?.person?.firstName ?? "",
      },
      {
        accessorKey: "status",
        header: t("orders.detailActions.statusTitle"),
        cell: ({ row }) => (
          <div className="flex flex-wrap gap-1">
            <Badge variant={statusVariant(row.original.status)}>
              {statusText(t, row.original.status)}
            </Badge>
            <Badge variant={paymentVariant(row.original.paymentStatus)}>
              {paymentText(t, row.original.paymentStatus)}
            </Badge>
            {row.original.isClosed && (
              <Badge variant="neutral">{t("orders.details.closedOrder")}</Badge>
            )}
          </div>
        ),
      },
      {
        accessorKey: "total",
        header: t("orders.details.total"),
        meta: { align: "right" },
        cell: ({ row }) => (
          <span className="tabular-nums">
            {formatCurrency(row.original.total)}
          </span>
        ),
      },
    ],
    [t],
  );

  return (
    <div className="flex flex-col gap-6 p-6 md:p-10">
      <header className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t("appCommon.actions.back")}
          onClick={() => navigate({ to: "/app/orders" })}
        >
          <ArrowLeft />
        </Button>
        <h1 className="text-2xl font-semibold">{t("ordersWeb.history")}</h1>
      </header>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <DateRangeFilterBar
          state={{
            ...dateRange,
            setFilter: (value) => {
              dateRange.setFilter(value);
              setPage(0);
            },
            applyCustom: (range) => {
              dateRange.applyCustom(range);
              setPage(0);
            },
          }}
        />
        {isAdmin && (
          <Select
            value={userId}
            onValueChange={(value) => {
              setUserId(value);
              setPage(0);
            }}
          >
            <SelectTrigger
              className="w-52"
              aria-label={t("orders.details.waiter")}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>
                {t("orders.details.waiter")}: {t("incomes.filters.all")}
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
        data={orders}
        isLoading={history.isLoading}
        empty={t("orders.list.noClosedOrders")}
        getRowId={(row) => row.id}
        onRowClick={(row) =>
          navigate({ to: "/app/orders/$orderId", params: { orderId: row.id } })
        }
      />
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>
          {t("ordersWeb.count", { count })}
          {history.data && ` · ${formatCurrency(history.data.totalAmount)}`}
        </span>
        {pages > 1 && (
          <div className="flex items-center gap-2">
            <span>{t("common.pageOf", { page: page + 1, pages })}</span>
            <Button
              variant="outline"
              size="icon-sm"
              disabled={page === 0 || history.isFetching}
              onClick={() => setPage((value) => value - 1)}
              aria-label={t("common.previous")}
            >
              <ChevronLeft />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              disabled={page + 1 >= pages || history.isFetching}
              onClick={() => setPage((value) => value + 1)}
              aria-label={t("common.next")}
            >
              <ChevronRight />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};
