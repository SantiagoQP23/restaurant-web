import { appRoute } from "@/app/router/router.config";
import { createRoute } from "@tanstack/react-router";
import { NewSalePage } from "@/modules/pos/pages/new-order.page";
import { BillPage } from "../pages/bill.page";
import { EditSalePage } from "../pages/edit-sale.page";
import { SalesPage } from "../pages/sales.page";

const billsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "bills",
});
const billRoute = createRoute({
  getParentRoute: () => billsRoute,
  path: "$billId",
});
const billIndexRoute = createRoute({
  getParentRoute: () => billRoute,
  path: "/",
  component: BillPage,
});
const editSaleRoute = createRoute({
  getParentRoute: () => billRoute,
  path: "edit-sale",
  component: EditSalePage,
});

const salesRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "sales",
});
const salesIndexRoute = createRoute({
  getParentRoute: () => salesRoute,
  path: "/",
  component: SalesPage,
});
const newSaleRoute = createRoute({
  getParentRoute: () => salesRoute,
  path: "new",
  component: NewSalePage,
});

export const billsRouteTree = billsRoute.addChildren([
  billRoute.addChildren([billIndexRoute, editSaleRoute]),
]);
export const salesRouteTree = salesRoute.addChildren([
  salesIndexRoute,
  newSaleRoute,
]);
