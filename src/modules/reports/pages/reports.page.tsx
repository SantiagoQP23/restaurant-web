import { useTranslation } from "react-i18next";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import { DateRangeFilterBar } from "@/shared/components/date-range-filter.component";
import { useDateRangeFilter } from "@/shared/hooks/useDateRangeFilter";
import { useIsAdmin } from "@/modules/auth/hooks/useIsAdmin";
import { StaffReport } from "../components/staff-report.component";
import { PaymentMethodsReport } from "../components/payment-methods-report.component";
import { BillsReport } from "../components/bills-report.component";
import { ProductsReport } from "../components/products-report.component";

/**
 * Reportes: the app's report screens in one place, with one date range.
 * "Personal" and the restaurant-wide numbers are owner/admin; other roles see
 * their own bills and sales (same rule as the app and the backend).
 */
export const ReportsPage = () => {
  const { t } = useTranslation();
  const isAdmin = useIsAdmin();
  const dateRange = useDateRangeFilter("web_reports_date_range");

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">
        {t("reports.title")}
      </h1>
      <DateRangeFilterBar state={dateRange} />
      <Tabs defaultValue={isAdmin ? "staff" : "bills"}>
        <TabsList>
          {isAdmin && (
            <TabsTrigger value="staff">{t("reports.tabs.staff")}</TabsTrigger>
          )}
          {isAdmin && (
            <TabsTrigger value="methods">{t("reports.tabs.methods")}</TabsTrigger>
          )}
          <TabsTrigger value="bills">{t("reports.tabs.bills")}</TabsTrigger>
          <TabsTrigger value="products">{t("reports.tabs.products")}</TabsTrigger>
        </TabsList>
        {isAdmin && (
          <TabsContent value="staff" className="pt-4">
            <StaffReport range={dateRange.range} />
          </TabsContent>
        )}
        {isAdmin && (
          <TabsContent value="methods" className="pt-4">
            <PaymentMethodsReport range={dateRange.range} />
          </TabsContent>
        )}
        <TabsContent value="bills" className="pt-4">
          <BillsReport range={dateRange.range} />
        </TabsContent>
        <TabsContent value="products" className="pt-4">
          {/* The backend already scopes best sellers to non-admins' own sales. */}
          <ProductsReport range={dateRange.range} />
        </TabsContent>
      </Tabs>
    </div>
  );
};
