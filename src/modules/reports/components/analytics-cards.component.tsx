import { useTranslation } from "react-i18next";
import { formatCurrency } from "@/shared/lib/utils";
import type { DateRange } from "@/shared/lib/date-range";
import {
  useBestSellingCategories,
  useBestSellingProducts,
  useSalesByProductionArea,
} from "../hooks/useReports";
import { RankedListCard } from "./ranked-list-card.component";

const productLabel = (name: string, option: string | null) =>
  option ? `${name} · ${option}` : name;

export const BestSellingProductsCard = ({
  range,
  userId,
}: {
  range: DateRange;
  userId?: string;
}) => {
  const { t } = useTranslation();
  const query = useBestSellingProducts(range, userId);
  return (
    <RankedListCard
      title={t("reports.bestSelling.products")}
      loading={query.isLoading}
      empty={t("reports.bestSelling.productsEmpty")}
      rows={(query.data?.products ?? []).map((product) => ({
        key: `${product.productId}-${product.productOptionId ?? ""}`,
        name: productLabel(product.productName, product.productOptionName),
        detail: product.categoryName,
        value: t("reports.bestSelling.unitsSold", {
          count: Number(product.totalSold),
        }),
      }))}
    />
  );
};

export const BestSellingCategoriesCard = ({
  range,
  userId,
}: {
  range: DateRange;
  userId?: string;
}) => {
  const { t } = useTranslation();
  const query = useBestSellingCategories(range, userId);
  return (
    <RankedListCard
      title={t("reports.bestSelling.categories")}
      loading={query.isLoading}
      empty={t("reports.bestSelling.categoriesEmpty")}
      rows={(query.data?.categories ?? []).map((category) => ({
        key: category.categoryId,
        name: category.categoryName,
        value: formatCurrency(category.totalAmountSold),
        secondary: t("reports.bestSelling.unitsSold", {
          count: Number(category.totalSold),
        }),
      }))}
    />
  );
};

export const SalesByProductionAreaCard = ({
  range,
  userId,
}: {
  range: DateRange;
  userId?: string;
}) => {
  const { t } = useTranslation();
  const query = useSalesByProductionArea(range, userId);
  return (
    <RankedListCard
      title={t("reports.salesByArea.title")}
      loading={query.isLoading}
      empty={t("reports.bestSelling.noData")}
      rows={(query.data?.areas ?? []).map((area) => ({
        key: String(area.productionAreaId ?? "none"),
        name: area.productionAreaName ?? t("reports.salesByArea.noArea"),
        value: formatCurrency(area.totalAmountSold),
        secondary: t("reports.bestSelling.unitsSold", {
          count: Number(area.totalSold),
        }),
      }))}
    />
  );
};
