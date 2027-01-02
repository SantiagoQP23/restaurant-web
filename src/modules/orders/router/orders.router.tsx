import { appRoute } from "@/app/router/router.config";
import { createRoute } from "@tanstack/react-router";
import { OrdersPage } from "../pages/orders.page";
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

export const ordersRouteTree = ordersRoute.addChildren([indexRoute, newOrderRoute]);
