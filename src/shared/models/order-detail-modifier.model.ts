/**
 * Frozen copy of one customization on an order line, as the backend sends it
 * (plans/personalizacion-productos.md, plans/combos.md).
 * COMBO_ITEM: one product picked in a combo, on the combo's own line.
 */
export type OrderDetailModifierKind =
  | "CHOICE"
  | "EXTRA"
  | "REMOVED"
  | "COMBO_ITEM";

export interface OrderDetailModifier {
  id?: string;
  kind: OrderDetailModifierKind;
  /** Group label as it was when ordered ("Sabor"). */
  groupName: string | null;
  name: string;
  quantity?: number | null;
  priceDelta: number;
  order?: number;
}
