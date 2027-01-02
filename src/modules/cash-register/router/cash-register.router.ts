import { appRoute } from "@/app/router/router.config";
import { createRoute } from "@tanstack/react-router";
import { RegistersPage } from "../pages/registers.page";
import { CashSessionPage } from "../pages/session.page";
import { CashHistoryPage } from "../pages/history.page";

const cashRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "cash",
});
const indexRoute = createRoute({
  getParentRoute: () => cashRoute,
  path: "/",
  component: RegistersPage,
});
const historyRoute = createRoute({
  getParentRoute: () => cashRoute,
  path: "history",
  component: CashHistoryPage,
});
const sessionRoute = createRoute({
  getParentRoute: () => cashRoute,
  path: "$sessionId",
  component: CashSessionPage,
});

export const cashRouteTree = cashRoute.addChildren([
  indexRoute,
  historyRoute,
  sessionRoute,
]);
