import restaurantApi from "@/app/api/restaurant-api";
import type {
  InventoryItem,
  InventoryItemKind,
  InventoryUnit,
} from "../models/inventory-item.model";
import type { InventoryItemCategory } from "../models/inventory-item-category.model";
import type {
  InventoryAdjustmentReason,
  InventoryMovement,
  InventoryMovementType,
} from "../models/inventory-movement.model";
import type {
  InventoryItemCost,
  InventoryItemCostDetail,
  ProductCost,
} from "../models/inventory-cost.model";

// Same routes as the app (presentation/inventory/services).

export interface InventoryItemsPage {
  items: InventoryItem[];
  count: number;
}

export interface SaveInventoryItemDto {
  name: string;
  unit: InventoryUnit;
  /** Create only, or once when an unlimited item starts being counted. */
  quantity?: number;
  minimumQuantity?: number | null;
  isActive?: boolean;
  isUnlimited?: boolean;
  categoryId?: string | null;
}

export interface AdjustInventoryDto {
  inventoryItemId: string;
  delta: number;
  type: InventoryMovementType;
  note?: string;
  reason?: InventoryAdjustmentReason;
}

export class InventoryService {
  static async getItems(
    params: { kind?: InventoryItemKind; limit?: number } = {},
  ) {
    const { data } = await restaurantApi.get<InventoryItemsPage>(
      "/inventory/items",
      { params: { limit: 1000, ...params } },
    );
    return data;
  }

  static async getItem(id: string) {
    const { data } = await restaurantApi.get<InventoryItem>(
      `/inventory/items/${id}`,
    );
    return data;
  }

  static async createItem(dto: SaveInventoryItemDto) {
    const { data } = await restaurantApi.post<InventoryItem>(
      "/inventory/items",
      dto,
    );
    return data;
  }

  static async updateItem(id: string, dto: Partial<SaveInventoryItemDto>) {
    const { data } = await restaurantApi.patch<InventoryItem>(
      `/inventory/items/${id}`,
      dto,
    );
    return data;
  }

  static async removeItem(id: string) {
    await restaurantApi.delete(`/inventory/items/${id}`);
  }

  static async bulkRemove(ids: string[]) {
    await restaurantApi.post("/inventory/items/bulk-delete", { ids });
  }

  static async bulkMoveCategory(ids: string[], categoryId: string | null) {
    await restaurantApi.post("/inventory/items/bulk-move-category", {
      ids,
      categoryId,
    });
  }

  static async adjust(dto: AdjustInventoryDto) {
    const { data } = await restaurantApi.post<InventoryMovement>(
      "/inventory/movements/adjust",
      dto,
    );
    return data;
  }

  static async getMovementsByItem(itemId: string) {
    const { data } = await restaurantApi.get<InventoryMovement[]>(
      `/inventory/movements/by-item/${itemId}`,
    );
    return data;
  }

  /** The restaurant's latest 200 movements. */
  static async getMovements() {
    const { data } = await restaurantApi.get<InventoryMovement[]>(
      "/inventory/movements",
    );
    return data;
  }

  static async getCategories() {
    const { data } = await restaurantApi.get<InventoryItemCategory[]>(
      "/inventory/categories",
    );
    return data;
  }

  static async createCategory(name: string) {
    const { data } = await restaurantApi.post<InventoryItemCategory>(
      "/inventory/categories",
      { name },
    );
    return data;
  }

  static async updateCategory(
    id: string,
    dto: { name?: string; isActive?: boolean },
  ) {
    const { data } = await restaurantApi.patch<InventoryItemCategory>(
      `/inventory/categories/${id}`,
      dto,
    );
    return data;
  }

  static async removeCategory(id: string) {
    await restaurantApi.delete(`/inventory/categories/${id}`);
  }

  // Costs: owner and admin only (plans/costo-platos.md).

  static async getItemCosts() {
    const { data } =
      await restaurantApi.get<InventoryItemCost[]>("/inventory/costs");
    return data;
  }

  static async getItemCost(id: string) {
    const { data } = await restaurantApi.get<InventoryItemCostDetail>(
      `/inventory/items/${id}/cost`,
    );
    return data;
  }

  /** `null` clears the cost. */
  static async setItemCost(id: string, unitCost: number | null) {
    const { data } = await restaurantApi.patch<InventoryItemCostDetail>(
      `/inventory/items/${id}/cost`,
      { unitCost },
    );
    return data;
  }

  static async getProductCosts() {
    const { data } = await restaurantApi.get<ProductCost[]>(
      "/inventory/product-costs",
    );
    return data;
  }
}
