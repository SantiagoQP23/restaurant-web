// From fast-serve-app presentation/orders/components/change-items-type-bottom-sheet.tsx.
import type { OrderType } from "@/core/orders/enums/order-type.enum";
import type { NewOrderDetail } from "@/core/orders/dto/new-order-detail.dto";

/** Lines whose type differs from `newType` (they may change with the order). */
export const itemsToChangeType = (
  lines: NewOrderDetail[],
  newType: OrderType,
  currentOrderType: OrderType,
) =>
  lines.filter(
    (line) =>
      !!line.id && (line.typeOrderDetail ?? currentOrderType) !== newType,
  );
