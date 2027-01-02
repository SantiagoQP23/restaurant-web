import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "@tanstack/react-router";
import dayjs from "dayjs";
import type { ColumnDef } from "@tanstack/react-table";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { DataTable } from "@/shared/components/data-table.component";
import { DateRangeFilterBar } from "@/shared/components/date-range-filter.component";
import { useDateRangeFilter } from "@/shared/hooks/useDateRangeFilter";
import { toDayStrings } from "@/shared/lib/date-range";
import { formatCurrency } from "@/shared/lib/utils";
import {
  CashSessionStatus,
  type CashSession,
} from "@/core/cash-sessions/models/cash-session.model";
import { useCashSessionsHistory } from "../hooks/useCashSessions";
import { DifferenceText } from "../components/cash-counter.component";

const PAGE_SIZE = 20;

/** Cierres de caja: every register session of a day range. */
export const CashHistoryPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dateRange = useDateRangeFilter("web_cash_history_range");
  const days = toDayStrings(dateRange.range);
  const [page, setPage] = useState(0);
  const history = useCashSessionsHistory({
    ...days,
    limit: PAGE_SIZE,
    offset: page * PAGE_SIZE,
  });
  const sessions = history.data?.sessions ?? [];
  const count = history.data?.count ?? 0;
  const pages = Math.max(1, Math.ceil(count / PAGE_SIZE));

  const columns = useMemo<ColumnDef<CashSession>[]>(
    () => [
      {
        id: "register",
        header: t("appCommon.cashRegister.register"),
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <span className="font-medium">{row.original.account.name}</span>
            {row.original.status === CashSessionStatus.OPEN && (
              <Badge variant="success">
                {t("appCommon.cashRegister.open")}
              </Badge>
            )}
          </div>
        ),
      },
      {
        accessorKey: "openedAt",
        header: t("cashWeb.opened"),
        cell: ({ row }) =>
          dayjs(row.original.openedAt).format("DD/MM/YYYY HH:mm"),
      },
      {
        id: "closedAt",
        header: t("cashWeb.closedAt"),
        cell: ({ row }) =>
          row.original.closedAt
            ? dayjs(row.original.closedAt).format("DD/MM/YYYY HH:mm")
            : "",
      },
      {
        id: "who",
        header: t("appCommon.cashRegister.summary.openedBy"),
        cell: ({ row }) =>
          row.original.openedBy?.person?.firstName ??
          row.original.openedBy?.username ??
          "",
      },
      {
        id: "expected",
        header: t("appCommon.cashRegister.summary.expected"),
        meta: { align: "right" },
        cell: ({ row }) =>
          row.original.expectedAmount != null
            ? formatCurrency(row.original.expectedAmount)
            : "",
      },
      {
        id: "counted",
        header: t("appCommon.cashRegister.summary.counted"),
        meta: { align: "right" },
        cell: ({ row }) =>
          row.original.countedAmount != null
            ? formatCurrency(row.original.countedAmount)
            : "",
      },
      {
        id: "difference",
        header: t("appCommon.cashRegister.summary.difference"),
        cell: ({ row }) =>
          row.original.status === CashSessionStatus.CLOSED ? (
            <DifferenceText difference={row.original.difference} />
          ) : null,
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
          onClick={() => navigate({ to: "/app/cash" })}
        >
          <ArrowLeft />
        </Button>
        <h1 className="text-2xl font-semibold">
          {t("appCommon.cashRegister.history")}
        </h1>
      </header>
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
      <DataTable
        columns={columns}
        data={sessions}
        isLoading={history.isLoading}
        empty={t("cashWeb.noSessions")}
        getRowId={(row) => String(row.id)}
        onRowClick={(row) =>
          navigate({
            to: "/app/cash/$sessionId",
            params: { sessionId: String(row.id) },
          })
        }
      />
      {pages > 1 && (
        <div className="flex items-center justify-end gap-2 text-sm text-muted-foreground">
          <span>{t("common.pageOf", { page: page + 1, pages })}</span>
          <Button
            variant="outline"
            size="icon-sm"
            disabled={page === 0}
            onClick={() => setPage((p) => p - 1)}
            aria-label={t("common.previous")}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            disabled={page + 1 >= pages}
            onClick={() => setPage((p) => p + 1)}
            aria-label={t("common.next")}
          >
            <ChevronRight />
          </Button>
        </div>
      )}
    </div>
  );
};
