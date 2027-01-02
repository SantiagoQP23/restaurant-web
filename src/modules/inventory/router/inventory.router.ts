import { createRoute, redirect } from "@tanstack/react-router";
import { appRoute } from "@/app/router/router.config";
import { InventoryLayout } from "../pages/inventory.layout";
import { InventoryItemsPage } from "../pages/items.page";
import { InventoryMovementsPage } from "../pages/movements.page";

export const inventoryRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "inventory",
  component: InventoryLayout,
});

const inventoryIndexRoute = createRoute({
  getParentRoute: () => inventoryRoute,
  path: "/",
  beforeLoad: () => {
    throw redirect({ to: "/app/inventory/items" });
  },
});

const inventoryItemsRoute = createRoute({
  getParentRoute: () => inventoryRoute,
  path: "items",
  component: InventoryItemsPage,
});

const inventoryMovementsRoute = createRoute({
  getParentRoute: () => inventoryRoute,
  path: "movements",
  component: InventoryMovementsPage,
});

export const inventoryRouteTree = inventoryRoute.addChildren([
  inventoryIndexRoute,
  inventoryItemsRoute,
  inventoryMovementsRoute,
]);
