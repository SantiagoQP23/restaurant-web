import { useTranslation } from "react-i18next";
import type { Order } from "@/shared/models/order.model";
import type { OrderDetail } from "@/shared/models/order-detail.model";
import {
  comboNameOf,
  formatModifierLines,
} from "../helpers/order-detail-customization.helper";

interface Props {
  detail: OrderDetail;
  order: Order;
  className?: string;
}

/**
 * What the kitchen must not miss under a line's name: the combo it belongs
 * to, picked options, extras, removed ingredients and tags.
 */
export const OrderDetailCustomization = ({
  detail,
  order,
  className,
}: Props) => {
  const { t } = useTranslation();
  const comboName = comboNameOf(detail, order);
  const lines = formatModifierLines(detail.modifiers, {
    without: t("orderDetail.without"),
  });
  const tags = (detail.tags ?? []).map((tag) => tag.name);

  if (!comboName && !lines.length && !tags.length) return null;

  return (
    <div className={`flex flex-col text-sm text-foreground ${className ?? ""}`}>
      {comboName && (
        <span className="text-xs text-muted-foreground">
          {t("orderDetail.inCombo", { name: comboName })}
        </span>
      )}
      {lines.map((line, index) => (
        <span key={`${index}-${line}`}>{line}</span>
      ))}
      {tags.length > 0 && (
        <span className="text-xs text-muted-foreground">{tags.join(", ")}</span>
      )}
    </div>
  );
};
