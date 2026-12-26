import type { Order } from "@/shared/models/order.model";
import type { OrderDetail } from "@/shared/models/order-detail.model";
import type { OrderDetailModifier } from "@/shared/models/order-detail-modifier.model";

/**
 * One short line per customization, like the app's comandas:
 * "Sabor: Mora", "+ Extra camarón", "Sin chifles", "2 × Mojito".
 */
export const formatModifierLines = (
  rows: OrderDetailModifier[] | null | undefined,
  labels: { without: string },
): string[] =>
  [...(rows ?? [])]
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((row) => {
      if (row.kind === "REMOVED") return `${labels.without} ${row.name}`;
      if (row.kind === "COMBO_ITEM")
        return `${row.quantity ?? 1} × ${row.name}`;
      if (row.kind === "CHOICE" && row.groupName)
        return `${row.groupName}: ${row.name}`;
      return `+ ${row.name}`;
    });

/**
 * A combo's own line. The kitchen prepares its products (the child lines,
 * each routed to its own area), so boards skip the combo line itself.
 */
export const isComboLine = (detail: OrderDetail, order: Order): boolean =>
  detail.product.type === "COMBO" ||
  order.details.some((other) => other.parentDetailId === detail.id);

/** Name of the combo a product line belongs to, if any. */
export const comboNameOf = (
  detail: OrderDetail,
  order: Order,
): string | null => {
  if (!detail.parentDetailId) return null;
  const parent = order.details.find((d) => d.id === detail.parentDetailId);
  return parent?.product.name ?? null;
};
