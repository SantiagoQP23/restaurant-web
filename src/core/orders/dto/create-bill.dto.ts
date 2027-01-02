// Copied from fast-serve-app core/orders/dto/create-bill.dto.ts (decision 9 of plans/completar-web.md). Keep in step.
export interface CreateBillDetailDto {
  orderDetailId: string;
  quantity: number;
}

export interface CreateBillDto {
  idempotencyKey: string;
  orderId: string;
  clientId?: string;
  /** Who the bill is for ("Ana"). */
  label?: string;
  details: CreateBillDetailDto[];
  receivedAmount?: number;
  discount?: number;
  comments?: string;
}
