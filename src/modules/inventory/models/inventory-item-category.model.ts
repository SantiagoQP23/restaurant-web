// Copied from the app: core/inventory/models/inventory-item-category.model.ts
export interface InventoryItemCategory {
  id: string;
  name: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
  deletedAt?: string | null;
}
