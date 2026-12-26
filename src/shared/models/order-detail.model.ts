import type { OrderDetailModifier } from "./order-detail-modifier.model";
import type { OrderDetailStatus, OrderType } from "./order.model";
import type { ProductOption } from "./product-option.model";
import type { Product } from "./product.model";
import type { User } from "./user.model";

export interface OrderDetail {
  id: string;
  quantity: number;
  qtyDelivered: number;
  readyQuantity: number;
  qtyPaid: number;
  amount: number;
  description: string;
  createdAt: string;
  updatedAt: string;
  product: Product;
  status: OrderDetailStatus;
  isActive: boolean;
  price: number;
  typeOrderDetail: OrderType;
  productOption?: ProductOption;
  /** Options, extras and removed ingredients picked for this line. */
  modifiers?: OrderDetailModifier[];
  /** Set on the products inside a combo: the combo's own line. */
  parentDetailId?: string | null;
  tags?: { id: string; name: string }[];
  createdBy?: User;
  updatedBy?: User;
}
