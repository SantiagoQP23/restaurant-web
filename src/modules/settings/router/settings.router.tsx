import { appRoute } from "@/app/router/router.config";
import { createRoute } from "@tanstack/react-router";
import { SettingsLayout } from "../layout/settings.layout";
import { RestaurantSettingsPage } from "../pages/restaurant-settings.page";
import { ProductsPage } from "@/modules/setup/pages/products.page";
import { PaymentMethodsPage } from "@/modules/setup/pages/payment-methods.page";
import { TablesSettingsPage } from "@/modules/tables/pages/tables-settings.page";
import { PrintersPage } from "../pages/printers.page";
import { ProductionAreasPage } from "../pages/production-areas.page";
import { OtherSettingsPage } from "../pages/other-settings.page";

export const settingsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "restaurant",
  component: SettingsLayout,
});

const restaurantRoute = createRoute({
  getParentRoute: () => settingsRoute,
  path: "information",
  component: RestaurantSettingsPage,
});

const settingsIndexRoute = createRoute({
  getParentRoute: () => settingsRoute,
  path: "/",
  component: RestaurantSettingsPage,
});

const productionAreasRoute = createRoute({
  getParentRoute: () => settingsRoute,
  path: "production-areas",
  component: ProductionAreasPage,
});

const productsRoute = createRoute({
  getParentRoute: () => settingsRoute,
  path: "products",
  component: ProductsPage,
});

const tablesRoute = createRoute({
  getParentRoute: () => settingsRoute,
  path: "tables",
  component: TablesSettingsPage,
});

const printersRoute = createRoute({
  getParentRoute: () => settingsRoute,
  path: "printers",
  component: PrintersPage,
});

const paymentMethodsRoute = createRoute({
  getParentRoute: () => settingsRoute,
  path: "payment-methods",
  component: PaymentMethodsPage,
});

const otherSettings = createRoute({
  getParentRoute: () => settingsRoute,
  path: "other-settings",
  component: OtherSettingsPage,
});

export const settingsRouteTree = settingsRoute.addChildren([
  settingsIndexRoute,
  restaurantRoute,
  productionAreasRoute,
  productsRoute,
  tablesRoute,
  printersRoute,
  paymentMethodsRoute,
  otherSettings,
]);
