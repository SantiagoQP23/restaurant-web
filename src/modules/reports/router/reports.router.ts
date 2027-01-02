import { createRoute } from "@tanstack/react-router";
import { appRoute } from "@/app/router/router.config";
import { ReportsPage } from "../pages/reports.page";

export const reportsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "reports",
  component: ReportsPage,
});
