// Copied from fast-serve-app core/orders/models/bill.detail.model.ts (decision 9 of plans/completar-web.md). Keep in step.
import { type Product } from "@/core/menu/models/product.model";
import { type Bill } from "./bill.model";
import { type OrderDetail } from "./order-detail.model";
import { type ProductOption } from "@/core/menu/models/product-optionl.model";
import type { OrderDetailModifier } from "@/core/menu/models/customization.model";

export interface BillDetail {
  id: number;
  quantity: number;
  price: number;
  total: number;
  bill: Bill;
  orderDetail?: OrderDetail;
  product?: Product;
  productOption: ProductOption;
  /** Direct-sale lines: their own frozen customization. */
  modifiers?: OrderDetailModifier[];
  createdAt: Date;
  updatedAt: Date;
}
