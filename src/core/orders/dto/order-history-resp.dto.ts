// Copied from fast-serve-app core/orders/dto/order-history-resp.dto.ts (decision 9 of plans/completar-web.md). Keep in step.
import { type Order } from "../models/order.model";

export interface OrderHistoryRespDto {
  orders: Order[];
  count?: number;
  totalAmount: number;
}
