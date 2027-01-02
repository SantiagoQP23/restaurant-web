import { Link, Outlet } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";

const TABS = [
  { to: "/app/inventory/items", label: "inventory.tabs.inventory" },
  { to: "/app/inventory/purchases", label: "inventory.tabs.purchases" },
  { to: "/app/inventory/counts", label: "inventory.tabs.counts" },
  { to: "/app/inventory/recipes", label: "inventory.recipes.title" },
  { to: "/app/inventory/movements", label: "inventoryWeb.tabs.movements" },
] as const;

/** Inventario with the app's sections as tabs; each tab is its own URL. */
export const InventoryLayout = () => {
  const { t } = useTranslation();
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">
        {t("inventoryWeb.title")}
      </h1>
      <nav className="flex gap-1 border-b" aria-label={t("inventoryWeb.title")}>
        {TABS.map((tab) => (
          <Link
            key={tab.to}
            to={tab.to}
            className={cn(
              "-mb-px border-b-2 border-transparent px-3 py-2 text-sm text-muted-foreground hover:text-foreground",
            )}
            activeProps={{
              className: "border-primary! font-medium text-foreground!",
            }}
          >
            {t(tab.label)}
          </Link>
        ))}
      </nav>
      <Outlet />
    </div>
  );
};
