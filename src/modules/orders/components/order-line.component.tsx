import { useTranslation } from "react-i18next";
import dayjs from "dayjs";
import { EllipsisVertical, Info, ShieldCheck } from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { cn, formatCurrency } from "@/shared/lib/utils";
import { formatModifierLines } from "@/core/menu/models/customization.model";
import { OrderType } from "@/core/orders/enums/order-type.enum";
import {
  OrderDetailStatus,
  type OrderDetail,
} from "@/core/orders/models/order-detail.model";
import { statusText, statusVariant } from "../models/order-labels";

export interface LineAction {
  label: string;
  onSelect: () => void;
  /** Shown instead of running: why it can't be done. */
  blockedReason?: string | null;
  destructive?: boolean;
}

interface Props {
  detail: OrderDetail;
  /** The products inside a combo line, in the order they were picked. */
  comboChildren?: OrderDetail[];
  /** Shows "Para llevar" on items of a dine-in order. */
  showType?: boolean;
  selected?: boolean;
  onSelectedChange?: (selected: boolean) => void;
  actions?: LineAction[];
  onOpen?: () => void;
}

/** One item of an order: quantity, picks, status and its actions. */
export const OrderLine = ({
  detail,
  comboChildren = [],
  showType,
  selected,
  onSelectedChange,
  actions = [],
  onOpen,
}: Props) => {
  const { t } = useTranslation();
  const labels = { without: t("menu.customization.without") };
  const cancelled = detail.status === OrderDetailStatus.CANCELLED;
  const variant =
    (detail.product.options?.filter((o) => o.isActive).length ?? 0) > 1
      ? detail.productOption?.name
      : null;
  // Combo rows come in pick order, like its product lines: each pick's own
  // options (Sabor…) go right after it.
  let comboIndex = 0;
  const rows = [...(detail.modifiers ?? [])]
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .flatMap((row) => {
      const [own] = formatModifierLines([row], labels);
      if (row.kind !== "COMBO_ITEM") return [own];
      const child = comboChildren[comboIndex++];
      const extra = child?.modifiers?.length
        ? formatModifierLines(child.modifiers, labels).join(" · ")
        : null;
      return extra ? [own, `   ${extra}`] : [own];
    });
  const authorizedBy = detail.authorizedBy?.person?.firstName;

  return (
    <div
      className={cn(
        "flex items-start gap-3 py-3",
        cancelled && "text-muted-foreground",
      )}
    >
      {onSelectedChange && (
        <Checkbox
          className="mt-1"
          checked={selected}
          onCheckedChange={(value) => onSelectedChange(value === true)}
          aria-label={detail.product.name}
        />
      )}
      <button
        type="button"
        className="grid min-w-0 flex-1 gap-0.5 text-left disabled:cursor-default"
        disabled={!onOpen}
        onClick={onOpen}
      >
        <div className={cn("font-medium", cancelled && "line-through")}>
          <span className="tabular-nums">{detail.quantity} ×</span>{" "}
          {detail.product.name}
          {variant && (
            <span className="font-normal text-muted-foreground">
              {" "}
              · {variant}
            </span>
          )}
        </div>
        {rows.map((row, index) => (
          <div
            key={`${row}-${index}`}
            className="text-xs whitespace-pre text-muted-foreground"
          >
            {row}
          </div>
        ))}
        {detail.description && (
          <div className="text-xs text-muted-foreground italic">
            “{detail.description}”
          </div>
        )}
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          <Badge variant={statusVariant(detail.status)}>
            {statusText(t, detail.status)}
          </Badge>
          {!cancelled &&
            detail.qtyDelivered > 0 &&
            detail.status !== OrderDetailStatus.DELIVERED && (
              <Badge variant="neutral">
                {t("orders.edit.delivered")}{" "}
                {t("orders.edit.deliveredCount", {
                  delivered: detail.qtyDelivered,
                  total: detail.quantity,
                })}
              </Badge>
            )}
          {!cancelled &&
            detail.readyQuantity > 0 &&
            detail.status !== OrderDetailStatus.DELIVERED &&
            detail.status !== OrderDetailStatus.READY && (
              <Badge variant="success">
                {t("orders.detailActions.readyCount", {
                  count: detail.readyQuantity,
                })}
              </Badge>
            )}
          {showType && detail.typeOrderDetail === OrderType.TAKE_AWAY && (
            <Badge variant="outline">{t("appCommon.orderType.takeAway")}</Badge>
          )}
          {authorizedBy && (
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <ShieldCheck className="size-3.5" />
              {detail.authorizedAt
                ? t("orders.authorization.authorizedByAt", {
                    name: authorizedBy,
                    time: dayjs(detail.authorizedAt).format("HH:mm"),
                  })
                : t("orders.authorization.authorizedBy", {
                    name: authorizedBy,
                  })}
            </span>
          )}
        </div>
      </button>
      <div className="text-right">
        <div className="font-medium tabular-nums">
          {formatCurrency(detail.quantity * Number(detail.price))}
        </div>
        {detail.quantity > 1 && (
          <div className="text-xs text-muted-foreground tabular-nums">
            {formatCurrency(Number(detail.price))} c/u
          </div>
        )}
      </div>
      {actions.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t("orders.detailActions.title")}
            >
              <EllipsisVertical />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            {actions.map((action, index) => (
              <div key={action.label}>
                {action.destructive && index > 0 && <DropdownMenuSeparator />}
                <DropdownMenuItem
                  variant={action.destructive ? "destructive" : "default"}
                  disabled={!!action.blockedReason}
                  onSelect={action.onSelect}
                >
                  {action.label}
                </DropdownMenuItem>
                {action.blockedReason && (
                  <p className="flex gap-1.5 px-2 pb-1.5 text-xs text-muted-foreground">
                    <Info className="mt-0.5 size-3.5 shrink-0" />
                    {action.blockedReason}
                  </p>
                )}
              </div>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
};
