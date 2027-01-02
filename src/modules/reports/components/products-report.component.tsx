import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ColumnDef } from "@tanstack/react-table";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DataTable } from "@/shared/components/data-table.component";
import { Button } from "@/shared/components/ui/button";
import { downloadCsv } from "@/shared/lib/csv";
import { toDayStrings, type DateRange } from "@/shared/lib/date-range";
import { formatCurrency } from "@/shared/lib/utils";
import {
  useBestSellingCategories,
  useBestSellingProducts,
} from "../hooks/useReports";
import type {
  BestSellingCategory,
  BestSellingProduct,
} from "../services/reports.service";
import { ExportButton } from "./export-button.component";

const PAGE = 20;

const Pager = ({
  page,
  count,
  onChange,
  disabled,
}: {
  page: number;
  count: number;
  onChange: (page: number) => void;
  disabled?: boolean;
}) => {
  const { t } = useTranslation();
  const pages = Math.max(1, Math.ceil(count / PAGE));
  if (count <= PAGE) return null;
  return (
    <div className="flex items-center justify-end gap-2 border-t p-2 text-sm">
      <span className="text-muted-foreground">
        {t("common.pageOf", { page: page + 1, pages })}
      </span>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={t("common.previous")}
        disabled={page === 0 || disabled}
        onClick={() => onChange(page - 1)}
      >
        <ChevronLeft />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={t("common.next")}
        disabled={page + 1 >= pages || disabled}
        onClick={() => onChange(page + 1)}
      >
        <ChevronRight />
      </Button>
    </div>
  );
};

/** Best-selling products and categories, paged (replaces "products-reports"). */
export const ProductsReport = ({
  range,
  userId,
}: {
  range: DateRange;
  userId?: string;
}) => {
  const { t } = useTranslation();
  const [productPage, setProductPage] = useState(0);
  const [categoryPage, setCategoryPage] = useState(0);
  const products = useBestSellingProducts(range, userId, PAGE, productPage);
  const categories = useBestSellingCategories(range, userId, PAGE, categoryPage);

  const productColumns = useMemo<ColumnDef<BestSellingProduct, unknown>[]>(
    () => [
      {
        accessorKey: "productName",
        header: t("reports.products.product"),
        cell: ({ row }) => (
          <div>
            <div className="font-medium">{row.original.productName}</div>
            {row.original.productOptionName && (
              <div className="text-xs text-muted-foreground">
                {row.original.productOptionName}
              </div>
            )}
          </div>
        ),
      },
      { accessorKey: "categoryName", header: t("reports.products.category") },
      {
        accessorKey: "productPrice",
        header: t("reports.products.price"),
        meta: { align: "right" },
        cell: ({ getValue }) => formatCurrency(getValue() as number),
      },
      {
        accessorKey: "totalSold",
        header: t("reports.products.sold"),
        meta: { align: "right" },
        sortingFn: (a, b) =>
          Number(a.original.totalSold) - Number(b.original.totalSold),
      },
    ],
    [t],
  );

  const categoryColumns = useMemo<ColumnDef<BestSellingCategory, unknown>[]>(
    () => [
      { accessorKey: "categoryName", header: t("reports.products.category") },
      {
        accessorKey: "totalSold",
        header: t("reports.products.sold"),
        meta: { align: "right" },
        sortingFn: (a, b) =>
          Number(a.original.totalSold) - Number(b.original.totalSold),
      },
      {
        accessorKey: "totalAmountSold",
        header: t("reports.products.amount"),
        meta: { align: "right" },
        cell: ({ getValue }) => formatCurrency(getValue() as number),
      },
    ],
    [t],
  );

  const days = toDayStrings(range);

  return (
    <div className="grid gap-6 xl:grid-cols-[3fr_2fr]">
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">
            {t("reports.bestSelling.products")}
          </h2>
          <ExportButton
            disabled={!products.data?.products.length}
            onClick={() =>
              downloadCsv(
                `productos_${days.startDate}_${days.endDate}_p${productPage + 1}`,
                [
                  t("reports.products.product"),
                  t("reports.products.variant"),
                  t("reports.products.category"),
                  t("reports.products.price"),
                  t("reports.products.sold"),
                ],
                (products.data?.products ?? []).map((p) => [
                  p.productName,
                  p.productOptionName ?? "",
                  p.categoryName,
                  Number(p.productPrice).toFixed(2),
                  p.totalSold,
                ]),
              )
            }
          />
        </div>
        <DataTable
          columns={productColumns}
          data={products.data?.products ?? []}
          isLoading={products.isLoading}
          getRowId={(p) => `${p.productId}-${p.productOptionId ?? ""}`}
          empty={t("reports.bestSelling.productsEmpty")}
          footer={
            <Pager
              page={productPage}
              count={products.data?.count ?? 0}
              onChange={setProductPage}
              disabled={products.isFetching}
            />
          }
        />
      </section>
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">
            {t("reports.bestSelling.categories")}
          </h2>
          <ExportButton
            disabled={!categories.data?.categories.length}
            onClick={() =>
              downloadCsv(
                `categorias_${days.startDate}_${days.endDate}_p${categoryPage + 1}`,
                [
                  t("reports.products.category"),
                  t("reports.products.sold"),
                  t("reports.products.amount"),
                ],
                (categories.data?.categories ?? []).map((c) => [
                  c.categoryName,
                  c.totalSold,
                  Number(c.totalAmountSold).toFixed(2),
                ]),
              )
            }
          />
        </div>
        <DataTable
          columns={categoryColumns}
          data={categories.data?.categories ?? []}
          isLoading={categories.isLoading}
          getRowId={(c) => c.categoryId}
          empty={t("reports.bestSelling.categoriesEmpty")}
          footer={
            <Pager
              page={categoryPage}
              count={categories.data?.count ?? 0}
              onChange={setCategoryPage}
              disabled={categories.isFetching}
            />
          }
        />
      </section>
    </div>
  );
};
