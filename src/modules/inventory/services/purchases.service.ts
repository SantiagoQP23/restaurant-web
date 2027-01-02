import restaurantApi from "@/app/api/restaurant-api";
import type { InventoryPurchase } from "../models/inventory-purchase.model";

export interface InventoryPurchasesPage {
  purchases: InventoryPurchase[];
  count: number;
}

export interface CreatePurchaseDto {
  items: { inventoryItemId: string; quantity: number; totalCost?: number }[];
  note?: string;
  /** The same draft never registers twice, even if the request is retried. */
  idempotencyKey?: string;
}

// Same routes as the app (presentation/inventory/services/inventory-purchase.service.ts).
export class PurchasesService {
  static async getAll(params: { limit: number; offset: number }) {
    const { data } = await restaurantApi.get<InventoryPurchasesPage>(
      "/inventory/purchases",
      { params },
    );
    return data;
  }

  static async getById(id: string) {
    const { data } = await restaurantApi.get<InventoryPurchase>(
      `/inventory/purchases/${id}`,
    );
    return data;
  }

  static async create(dto: CreatePurchaseDto) {
    const { data } = await restaurantApi.post<InventoryPurchase>(
      "/inventory/purchases",
      dto,
    );
    return data;
  }

  /** `totalCost: null` clears the price; left out keeps it. */
  static async updateItem(
    purchaseId: string,
    itemId: string,
    changes: { quantity?: number; totalCost?: number | null },
  ) {
    const { data } = await restaurantApi.patch<InventoryPurchase>(
      `/inventory/purchases/${purchaseId}/items/${itemId}`,
      changes,
    );
    return data;
  }

  static async removeItem(purchaseId: string, itemId: string) {
    const { data } = await restaurantApi.delete<InventoryPurchase>(
      `/inventory/purchases/${purchaseId}/items/${itemId}`,
    );
    return data;
  }
}
