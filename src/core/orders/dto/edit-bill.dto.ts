// Copied from fast-serve-app core/orders/dto/edit-bill.dto.ts (decision 9 of plans/completar-web.md). Keep in step.
export interface EditBillDetailDto {
  orderDetailId: string;
  quantity: number;
}

export interface EditBillDto {
  billId: number;
  details: EditBillDetailDto[];
}
