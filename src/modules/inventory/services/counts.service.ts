import restaurantApi from "@/app/api/restaurant-api";
import type {
  InventoryCount,
  InventoryCountAnswer,
  InventoryCountStatus,
} from "../models/inventory-count.model";

export interface InventoryCountsPage {
  counts: InventoryCount[];
  count: number;
}

// Same routes as the app (presentation/inventory/services/inventory-count.service.ts).
export class CountsService {
  static async getAll(params: {
    limit: number;
    offset: number;
    status?: InventoryCountStatus;
  }) {
    const { data } = await restaurantApi.get<InventoryCountsPage>(
      "/inventory/counts",
      {
        params,
      },
    );
    return data;
  }

  static async getById(id: string) {
    const { data } = await restaurantApi.get<InventoryCount>(
      `/inventory/counts/${id}`,
    );
    return data;
  }

  static async create(inventoryItemIds: string[], idempotencyKey: string) {
    const { data } = await restaurantApi.post<InventoryCount>(
      "/inventory/counts",
      {
        inventoryItemIds,
        idempotencyKey,
      },
    );
    return data;
  }

  static async addItems(countId: string, inventoryItemIds: string[]) {
    const { data } = await restaurantApi.post<InventoryCount>(
      `/inventory/counts/${countId}/items`,
      { inventoryItemIds },
    );
    return data;
  }

  static async answer(
    countId: string,
    lineId: string,
    answer: InventoryCountAnswer,
    countedQuantity?: number,
  ) {
    const { data } = await restaurantApi.patch<InventoryCount>(
      `/inventory/counts/${countId}/items/${lineId}`,
      { answer, countedQuantity },
    );
    return data;
  }

  static async complete(countId: string) {
    const { data } = await restaurantApi.post<InventoryCount>(
      `/inventory/counts/${countId}/complete`,
    );
    return data;
  }
}
