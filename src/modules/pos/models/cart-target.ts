import type { NewOrderDetail } from "@/core/orders/dto/new-order-detail.dto";
import type { OrderType } from "@/core/orders/enums/order-type.enum";

export type NewLine = Omit<NewOrderDetail, "id">;

/**
 * Where products picked from the menu go: the new-order draft, new items for
 * an order being edited, or the lines of a direct sale. The menu and the
 * product dialog only talk to this (the app's useMenuCart modes).
 */
export interface CartTarget {
  kind: "cart" | "edit" | "sale";
  /** Lines already in this target (to count them and to edit them). */
  details: NewOrderDetail[];
  /** Order type a new line starts with. */
  defaultOrderType: OrderType;
  /** Combos go to orders and sales, not as the replacement of a line. */
  allowsCombos: boolean;
  /** Adds a line, or raises the quantity of an identical one. */
  addLine: (line: NewLine) => void;
  /** Replaces the line with the same id. */
  updateLine: (line: NewOrderDetail) => void;
  removeLine: (line: NewOrderDetail) => void;
}
