import { appRoute } from "@/app/router/router.config";
import { createRoute, redirect } from "@tanstack/react-router";
import { HomePage } from "../pages/home.page";

export const homeRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "home",
  component: HomePage,
});

/** Old best-sellers page; it now lives in Reportes > Productos. */
export const productsReportsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "home/products-reports",
  beforeLoad: () => {
    throw redirect({ to: "/app/reports" });
  },
});
