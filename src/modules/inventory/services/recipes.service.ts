import restaurantApi from "@/app/api/restaurant-api";
import type {
  MenuProductWithRecipe,
  ProductRecipe,
  SaveProductRecipeInput,
} from "../models/product-recipe.model";

export class RecipesService {
  static async getMenuProducts(restaurantId: string) {
    const { data } = await restaurantApi.get<MenuProductWithRecipe[]>(
      `/products/all/${restaurantId}`,
    );
    return data;
  }

  static async get(productId: string) {
    const { data } = await restaurantApi.get<ProductRecipe>(
      `/products/${productId}/recipe`,
    );
    return data;
  }

  /** Replaces the whole recipe, every variant at once. */
  static async save(productId: string, input: SaveProductRecipeInput) {
    const { data } = await restaurantApi.put<ProductRecipe>(
      `/products/${productId}/recipe`,
      input,
    );
    return data;
  }
}
