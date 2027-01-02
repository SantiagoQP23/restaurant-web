import { appRoute } from "@/app/router/router.config";
import { createRoute } from "@tanstack/react-router";
import { OrdersPage } from "../pages/orders.page";
import { OrderDetailPage } from "../pages/order-detail.page";
import { AddItemsPage } from "../pages/add-items.page";
import { OrderHistoryPage } from "../pages/order-history.page";
import { AuthorizationCodesPage } from "../pages/authorization-codes.page";
import { NewOrderPage } from "@/modules/pos/pages/new-order.page";

export const ordersRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "orders",
});
const indexRoute = createRoute({
  getParentRoute: () => ordersRoute,
  path: "/",
  component: OrdersPage,
});

const newOrderRoute = createRoute({
  getParentRoute: () => ordersRoute,
  path: "new",
  component: NewOrderPage,
});

const historyRoute = createRoute({
  getParentRoute: () => ordersRoute,
  path: "history",
  component: OrderHistoryPage,
});

const authorizationCodesRoute = createRoute({
  getParentRoute: () => ordersRoute,
  path: "authorization-codes",
  component: AuthorizationCodesPage,
});

const orderRoute = createRoute({
  getParentRoute: () => ordersRoute,
  path: "$orderId",
});

const orderIndexRoute = createRoute({
  getParentRoute: () => orderRoute,
  path: "/",
  component: OrderDetailPage,
});

const addItemsRoute = createRoute({
  getParentRoute: () => orderRoute,
  path: "add",
  // `?replace=<item id>`: pick the product that replaces that item.
  validateSearch: (search: Record<string, unknown>): { replace?: string } =>
    typeof search.replace === "string" ? { replace: search.replace } : {},
  component: AddItemsPage,
});

export const ordersRouteTree = ordersRoute.addChildren([
  indexRoute,
  newOrderRoute,
  historyRoute,
  authorizationCodesRoute,
  orderRoute.addChildren([orderIndexRoute, addItemsRoute]),
]);
