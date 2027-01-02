// Copied from fast-serve-app core/orders/dto/update-bill.dto.ts (decision 9 of plans/completar-web.md). Keep in step.
import { type CreateBillDto } from "./create-bill.dto";

export interface UpdateBillDto extends Partial<CreateBillDto> {
  id: number;
  // paymentMethod: string;
  // cashRegisterId?: number;
  // accountId?: number;
  // transferNote?: string;
}
