import { createRoute, redirect } from "@tanstack/react-router";
import { appRoute } from "@/app/router/router.config";
import { InventoryLayout } from "../pages/inventory.layout";
import { InventoryItemsPage } from "../pages/items.page";
import { InventoryMovementsPage } from "../pages/movements.page";
import { InventoryPurchasesPage } from "../pages/purchases.page";
import { NewPurchasePage } from "../pages/new-purchase.page";
import { InventoryCountsPage } from "../pages/counts.page";
import { CountRunPage } from "../pages/count-run.page";
import { InventoryRecipesPage } from "../pages/recipes.page";
import { RecipeEditorPage } from "../pages/recipe-editor.page";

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

const inventoryPurchasesRoute = createRoute({
  getParentRoute: () => inventoryRoute,
  path: "purchases",
  component: InventoryPurchasesPage,
});

const newPurchaseRoute = createRoute({
  getParentRoute: () => inventoryRoute,
  path: "purchases/new",
  component: NewPurchasePage,
});

const inventoryCountsRoute = createRoute({
  getParentRoute: () => inventoryRoute,
  path: "counts",
  component: InventoryCountsPage,
});

const countRunRoute = createRoute({
  getParentRoute: () => inventoryRoute,
  path: "counts/$countId",
  component: CountRunPage,
});

const inventoryRecipesRoute = createRoute({
  getParentRoute: () => inventoryRoute,
  path: "recipes",
  component: InventoryRecipesPage,
});

const recipeEditorRoute = createRoute({
  getParentRoute: () => inventoryRoute,
  path: "recipes/$productId",
  component: RecipeEditorPage,
});

export const inventoryRouteTree = inventoryRoute.addChildren([
  inventoryIndexRoute,
  inventoryItemsRoute,
  inventoryPurchasesRoute,
  newPurchaseRoute,
  inventoryCountsRoute,
  countRunRoute,
  inventoryRecipesRoute,
  recipeEditorRoute,
  inventoryMovementsRoute,
]);
