import { createRoute } from "@tanstack/react-router";
import { appRoute } from "@/app/router/router.config";
import { IncomesPage } from "../pages/incomes.page";

export const incomesRoute = createRoute({
  getParentRoute: () => appRoute,
  path: "incomes",
  component: IncomesPage,
});
