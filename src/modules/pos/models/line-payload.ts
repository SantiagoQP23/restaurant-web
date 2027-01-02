import type { NewOrderDetail } from "@/core/orders/dto/new-order-detail.dto";
import type { OrderDetailBatchItemDto } from "@/core/orders/dto/update-order.dto";
import { OrderType } from "@/core/orders/enums/order-type.enum";
import { lineCustomization } from "@/core/menu/models/customization.model";
import { toComboPayload } from "@/core/menu/models/combo.model";

/** A cart line as add-order-details and replace-order-detail take it (app's cart-panel). */
export const toLinePayload = (
  line: Omit<NewOrderDetail, "id">,
  fallbackType: OrderType = OrderType.IN_PLACE,
): OrderDetailBatchItemDto => ({
  productId: line.product.id,
  quantity: line.quantity,
  price: line.price ?? line.productOption.price,
  description: line.description,
  productOptionId: line.productOption.id,
  typeOrderDetail: line.typeOrderDetail || fallbackType,
  tagIds: line.tagIds,
  customization: lineCustomization(line),
  ...(line.combo && { combo: toComboPayload(line.combo) }),
});
