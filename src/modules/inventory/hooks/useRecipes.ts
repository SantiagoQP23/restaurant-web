import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { queryKeys } from "@/app/api/query-client";
import { useAuthStore } from "@/modules/auth/store/auth.store";
import { useIsAdmin } from "@/modules/auth/hooks/useIsAdmin";
import { getErrorMessage } from "@/shared/lib/errors/get-error-message";
import type { SaveProductRecipeInput } from "../models/product-recipe.model";
import { InventoryService } from "../services/inventory.service";
import { RecipesService } from "../services/recipes.service";
import { inventoryKeys } from "./useInventory";

export const useMenuProducts = () => {
  const restaurantId = useAuthStore((state) => state.restaurant?.id);
  return useQuery({
    queryKey: [...inventoryKeys.all, "menu-products", restaurantId],
    queryFn: () => RecipesService.getMenuProducts(restaurantId!),
    enabled: !!restaurantId,
  });
};

export const useProductRecipe = (productId: string) =>
  useQuery({
    queryKey: [...inventoryKeys.all, "recipe", productId],
    queryFn: () => RecipesService.get(productId),
  });

/** Dish costs from recipes; owner/admin only (plans/costo-platos.md). */
export const useProductCosts = () => {
  const restaurantId = useAuthStore((state) => state.restaurant?.id);
  const isAdmin = useIsAdmin();
  return useQuery({
    queryKey: [...inventoryKeys.all, "product-costs", restaurantId],
    queryFn: () => InventoryService.getProductCosts(),
    enabled: !!restaurantId && isAdmin,
  });
};

export const useSaveRecipe = (productId: string) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveProductRecipeInput) =>
      RecipesService.save(productId, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: inventoryKeys.all });
      // The menu shows stock and removals from the recipe too.
      queryClient.invalidateQueries({ queryKey: queryKeys.menu.all });
      toast.success(t("inventory.productRecipe.saved"));
    },
    onError: (error) =>
      toast.error(
        getErrorMessage(error, {
          fallback: t("inventory.productRecipe.saveError"),
        }),
      ),
  });
};
