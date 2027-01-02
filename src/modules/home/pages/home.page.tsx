import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Banknote, Calculator, ReceiptText, ShoppingBag } from "lucide-react";
import { Chip } from "@/shared/components/ui/chip";
import { StatCard } from "@/shared/components/stat-card.component";
import { DateRangeFilterBar } from "@/shared/components/date-range-filter.component";
import { useDateRangeFilter } from "@/shared/hooks/useDateRangeFilter";
import { formatCurrency } from "@/shared/lib/utils";
import { useIsAdmin } from "@/modules/auth/hooks/useIsAdmin";
import { useAuthStore } from "@/modules/auth/store/auth.store";
import { useDashboardStats } from "@/modules/reports/hooks/useReports";
import {
  BestSellingCategoriesCard,
  BestSellingProductsCard,
  SalesByProductionAreaCard,
} from "@/modules/reports/components/analytics-cards.component";

/**
 * Inicio = the app's Análisis tab: totals for a date range, best sellers and
 * (owner/admin) sales per production area. Admins can switch to their own
 * numbers; other roles always get theirs (the backend scopes it).
 */
export const HomePage = () => {
  const { t } = useTranslation();
  const isAdmin = useIsAdmin();
  const userId = useAuthStore((state) => state.user?.id);
  const dateRange = useDateRangeFilter("web_home_date_range");
  const [onlyMine, setOnlyMine] = useState(false);

  const statsUserId = isAdmin && onlyMine ? userId : undefined;
  const { data: stats, isLoading } = useDashboardStats(
    dateRange.range,
    statsUserId,
  );

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">
          {isAdmin ? t("dashboard.title") : t("dashboard.myStats")}
        </h1>
        {isAdmin && (
          <Chip selected={onlyMine} onClick={() => setOnlyMine((v) => !v)}>
            {t("dashboard.onlyMine")}
          </Chip>
        )}
      </div>

      <DateRangeFilterBar state={dateRange} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          title={t("dashboard.ordersQuantity")}
          value={stats?.ordersQuantity ?? 0}
          icon={ReceiptText}
          loading={isLoading}
        />
        <StatCard
          title={t("dashboard.ordersAmount")}
          value={formatCurrency(stats?.ordersAmount ?? 0)}
          icon={Banknote}
          loading={isLoading}
        />
        <StatCard
          title={t("dashboard.averageOrderAmount")}
          value={formatCurrency(stats?.averageOrderAmount ?? 0)}
          icon={Calculator}
          loading={isLoading}
        />
        <StatCard
          title={t("dashboard.salesQuantity")}
          value={stats?.salesQuantity ?? 0}
          icon={ShoppingBag}
          loading={isLoading}
        />
        <StatCard
          title={t("dashboard.totalSales")}
          value={formatCurrency(stats?.totalSales ?? 0)}
          icon={Banknote}
          loading={isLoading}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <BestSellingProductsCard range={dateRange.range} userId={statsUserId} />
        <BestSellingCategoriesCard
          range={dateRange.range}
          userId={statsUserId}
        />
        {isAdmin && (
          <SalesByProductionAreaCard
            range={dateRange.range}
            userId={statsUserId}
          />
        )}
      </div>
    </div>
  );
};
