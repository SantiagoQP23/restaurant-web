import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Search } from "lucide-react";
import { Input } from "@/shared/components/ui/input";
import { Badge } from "@/shared/components/ui/badge";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { cn, formatCurrency } from "@/shared/lib/utils";
import type { Menu } from "@/core/menu/models/menu.model";
import {
  ProductStatus,
  isComboProduct,
  type Product,
} from "@/core/menu/models/product.model";
import {
  getProductOptionAvailableQuantity,
  getProductOptionStockLevel,
} from "@/core/menu/models/product-optionl.model";
import { isComboAvailable } from "@/core/menu/models/combo.model";

const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** Stock note and price of a menu product, like the app's ProductRow. */
const describe = (
  product: Product,
  menuProducts: Product[],
  t: (key: string, options?: Record<string, unknown>) => string,
) => {
  const activeOptions = product.options.filter((option) => option.isActive);
  const single = activeOptions.length === 1 ? activeOptions[0] : null;
  let stock: { level: "ok" | "low" | "out"; text: string } | null = null;
  if (single) {
    const available = getProductOptionAvailableQuantity(single);
    const level = getProductOptionStockLevel(single, available);
    if (level)
      stock = {
        level,
        text:
          level === "out"
            ? t("menu.product.stock.out")
            : t("menu.product.stock.left", { count: available ?? 0 }),
      };
  } else {
    const levels = activeOptions
      .map((option) => getProductOptionStockLevel(option))
      .filter((level) => level !== null);
    if (
      levels.length === activeOptions.length &&
      levels.length > 0 &&
      levels.every((l) => l === "out")
    )
      stock = { level: "out", text: t("menu.product.stock.out") };
  }
  if (
    isComboProduct(product) &&
    !stock &&
    !isComboAvailable(product, menuProducts, false)
  )
    stock = { level: "out", text: t("menu.product.stock.out") };
  const prices = activeOptions.map((option) => Number(option.price));
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const price =
    activeOptions.length === 0
      ? t("menu.product.noOptions")
      : min === max
        ? formatCurrency(min)
        : `${formatCurrency(min)} – ${formatCurrency(max)}`;
  return { stock, price };
};

/**
 * The menu for taking orders: sections and categories on the left, products
 * as cards. A card adds one unit when there is nothing to choose, otherwise
 * it opens the product (the caller decides through `onPick`).
 */
export const MenuBrowser = ({
  menu,
  isLoading,
  allowsCombos,
  countByProduct,
  onPick,
}: {
  menu: Menu | undefined;
  isLoading: boolean;
  allowsCombos: boolean;
  countByProduct: Map<string, number>;
  onPick: (product: Product) => void;
}) => {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [sectionId, setSectionId] = useState<string | null>(null);

  const products = useMemo(
    () =>
      (menu?.products ?? []).filter(
        (product) =>
          product.isActive && (allowsCombos || !isComboProduct(product)),
      ),
    [menu, allowsCombos],
  );
  const byCategory = useMemo(() => {
    const map = new Map<string, Product[]>();
    for (const product of products) {
      const list = map.get(product.category.id);
      if (list) list.push(product);
      else map.set(product.category.id, [product]);
    }
    return map;
  }, [products]);
  const sections = useMemo(
    () =>
      (menu?.sections ?? [])
        .filter((section) => section.isActive)
        .sort((a, b) => a.order - b.order)
        .filter((section) =>
          (menu?.categories ?? []).some(
            (c) =>
              c.sectionId === section.id && c.isActive && byCategory.has(c.id),
          ),
        ),
    [menu, byCategory],
  );
  const section = sectionId ?? sections[0]?.id ?? null;
  const categories = (menu?.categories ?? []).filter(
    (category) =>
      category.isActive &&
      category.sectionId === section &&
      byCategory.has(category.id),
  );
  const query = normalize(search.trim());
  const results = query
    ? products.filter(
        (product) =>
          normalize(product.name).includes(query) ||
          normalize(product.category?.name ?? "").includes(query) ||
          product.options.some((option) =>
            normalize(option.name).includes(query),
          ),
      )
    : [];

  const card = (product: Product) => {
    const { stock, price } = describe(product, menu?.products ?? [], t);
    const count = countByProduct.get(product.id) ?? 0;
    const unavailable = product.status !== ProductStatus.AVAILABLE;
    return (
      <button
        key={product.id}
        type="button"
        onClick={() => onPick(product)}
        className={cn(
          "relative grid min-h-24 content-between gap-2 rounded-md border bg-card p-3 text-left transition-colors hover:bg-muted/50",
          count > 0 && "ring-1 ring-foreground",
          (unavailable || stock?.level === "out") && "opacity-60",
        )}
      >
        <span className="pr-6 font-medium leading-tight">{product.name}</span>
        {count > 0 && (
          <span
            className="absolute top-2 right-2 flex size-6 items-center justify-center rounded-full bg-foreground text-xs font-semibold text-background"
            aria-label={t("menu.inCart", { count })}
          >
            {count}
          </span>
        )}
        <span className="flex flex-wrap items-center justify-between gap-1 text-sm">
          <span className="tabular-nums">{price}</span>
          {unavailable ? (
            <Badge variant="neutral">
              {t(`menu.product.status.${product.status}`)}
            </Badge>
          ) : stock ? (
            <span
              className={cn(
                "text-xs",
                stock.level === "ok"
                  ? "text-muted-foreground"
                  : "text-orange-800",
              )}
            >
              {stock.text}
            </span>
          ) : isComboProduct(product) ? (
            <Badge variant="neutral">{t("menu.combo.label")}</Badge>
          ) : null}
        </span>
      </button>
    );
  };

  const grid = (list: Product[]) => (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-3">
      {list.map(card)}
    </div>
  );

  return (
    <div className="grid min-h-0 gap-3">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          className="pl-9"
          value={search}
          placeholder={t("menu.searchPlaceholder")}
          aria-label={t("menu.searchPlaceholder")}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>
      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : query ? (
        results.length ? (
          grid(results)
        ) : (
          <p className="p-6 text-center text-sm text-muted-foreground">
            {t("menu.noResults")}
          </p>
        )
      ) : (
        <>
          {sections.length > 1 && (
            <div className="flex gap-1 overflow-x-auto border-b" role="tablist">
              {sections.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={item.id === section}
                  onClick={() => setSectionId(item.id)}
                  className={cn(
                    "-mb-px border-b-2 px-3 py-2 text-sm whitespace-nowrap",
                    item.id === section
                      ? "border-foreground font-medium"
                      : "border-transparent text-muted-foreground",
                  )}
                >
                  {item.name}
                </button>
              ))}
            </div>
          )}
          {categories.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">
              {t("menu.noMenu.title")}
            </p>
          ) : (
            categories.map((category) => (
              <section key={category.id} className="grid gap-2">
                <h3 className="text-sm font-medium text-muted-foreground">
                  {category.name}
                </h3>
                {grid(byCategory.get(category.id) ?? [])}
              </section>
            ))
          )}
        </>
      )}
    </div>
  );
};
