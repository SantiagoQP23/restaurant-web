import restaurantApi from "@/app/api/restaurant-api";
import type { Menu } from "@/core/menu/models/menu.model";
import type { RestaurantSettings } from "@/core/restaurant/models/restaurant-settings.model";

export class PosService {
  /** Sections, categories and products with variants, groups, recipes and combos. */
  static async getMenu(restaurantId: string): Promise<Menu> {
    const resp = await restaurantApi.get<Menu>(`/menu/${restaurantId}`);
    return resp.data;
  }

  static async getSettings(): Promise<RestaurantSettings> {
    const resp = await restaurantApi.get<RestaurantSettings>("/settings");
    return resp.data;
  }
}
