import { Fragment, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import dayjs from "dayjs";
import { formatCurrency } from "@/shared/lib/utils";
import { formatModifierLines } from "@/core/menu/models/customization.model";
import { OrderType } from "@/core/orders/enums/order-type.enum";
import type { Order } from "@/core/orders/models/order.model";
import {
  OrderDetailStatus,
  type OrderDetail,
} from "@/core/orders/models/order-detail.model";
import { BillSource, type Bill } from "@/core/orders/models/bill.model";
import type { Ticket } from "@/core/tickets/models/ticket.model";
import type { TicketItem } from "@/core/tickets/models/ticket-item.model";
import { TicketType } from "@/core/tickets/enums/ticket-type.enum";
import { useAuthStore } from "@/modules/auth/store/auth.store";
import { billTitle } from "@/modules/bills/models/bill-labels";

const Rule = () => <div className="my-1 border-t border-dashed border-black" />;
const Center = ({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) => <div className={`text-center ${className}`}>{children}</div>;
const Line = ({
  left,
  right,
  bold,
}: {
  left: ReactNode;
  right?: ReactNode;
  bold?: boolean;
}) => (
  <div className={`flex justify-between gap-2 ${bold ? "font-bold" : ""}`}>
    <span className="min-w-0">{left}</span>
    {right != null && <span className="shrink-0 text-right">{right}</span>}
  </div>
);
const fmtDate = (d: Date | string) => dayjs(d).format("DD/MM/YYYY HH:mm");
const waiterName = (order: Order, deleted: string) =>
  order.user?.person
    ? `${order.user.person.firstName} ${order.user.person.lastName ?? ""}`.trim()
    : deleted;

const useLabels = () => {
  const { t } = useTranslation();
  return { t, without: t("menu.customization.without") };
};

/** Header every kitchen ticket starts with (the app's printTicket layout). */
const ComandaHeader = ({
  order,
  area,
  kind,
}: {
  order: Order;
  area: string;
  kind?: string;
}) => {
  const { t } = useLabels();
  return (
    <>
      <Center>{t("orders.comanda.title")}</Center>
      <Center className="font-bold">{area.toUpperCase()}</Center>
      {kind && <Center className="font-bold">*** {kind} ***</Center>}
      <Center className="mt-1">
        {t("orders.comanda.order", { num: order.num })}
      </Center>
      <Center className="text-[18px] font-bold">
        {order.table
          ? t("orders.comanda.table", { name: order.table.name })
          : t("orders.comanda.takeAway")}
      </Center>
      {order.isScheduled && order.deliveryTime && (
        <Center className="text-[16px] font-bold">
          {t("orders.comanda.deliveryTime")}:{" "}
          {dayjs(order.deliveryTime).format("HH:mm")}
        </Center>
      )}
      <div className="mt-1">
        {t("orders.comanda.waiter")}:{" "}
        {waiterName(order, t("appCommon.labels.deletedUser"))}
      </div>
      <div>
        {t("orders.comanda.date")}: {fmtDate(order.createdAt)}
      </div>
      <div>
        {t("orders.comanda.people")}: {order.people}
      </div>
      {order.notes && (
        <>
          <Rule />
          <div>
            {t("orders.comanda.notes")}: {order.notes}
          </div>
        </>
      )}
      <Rule />
    </>
  );
};

const Extras = ({
  variant,
  modifiers,
  tags,
  note,
  typeLabel,
}: {
  variant?: string | null;
  modifiers?: Parameters<typeof formatModifierLines>[0];
  tags?: string | null;
  note?: string | null;
  typeLabel?: string | null;
}) => {
  const { without } = useLabels();
  return (
    <div className="pl-3">
      {variant && <div>{variant}</div>}
      {formatModifierLines(modifiers, { without }).map((line, i) => (
        <div key={i} className="whitespace-pre">
          {line}
        </div>
      ))}
      {tags && <div>+ {tags}</div>}
      {note && <div className="font-bold">*** {note} ***</div>}
      {typeLabel && <div>[{typeLabel}]</div>}
    </div>
  );
};

/** Items grouped by production area, in order of first appearance. */
const byArea = <T,>(items: T[], area: (item: T) => string) => {
  const groups = new Map<string, T[]>();
  items.forEach((item) => {
    const key = area(item);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  });
  return [...groups.entries()];
};

/** One kitchen ticket (NEW / ADD / UPDATE / CANCEL), a page per area. */
export const TicketComanda = ({
  ticket,
  order,
}: {
  ticket: Ticket;
  order: Order;
}) => {
  const { t } = useLabels();
  const isCancel = ticket.type === TicketType.CANCEL;
  const isUpdate = ticket.type === TicketType.UPDATE;
  const groups = byArea<TicketItem>(
    ticket.items,
    (item) => item.productionAreaName ?? "—",
  );
  return (
    <>
      {groups.map(([area, items]) => (
        <div key={area} className="print-page">
          <ComandaHeader
            order={order}
            area={area}
            kind={
              ticket.type === TicketType.NEW
                ? undefined
                : t(`orders.comanda.ticketType.${ticket.type}`)
            }
          />
          {items.map((item) => (
            <div key={item.id} className="mb-1">
              <div className="font-bold">
                {isUpdate &&
                  `${t(`orders.comanda.itemActionPrefix.${item.action}`)}: `}
                {isCancel ? "-" : ""}
                {Number(item.quantity)} -{" "}
                {item.comboName ? `${item.comboName} › ` : ""}
                {item.productName}
              </div>
              <Extras
                variant={item.productOptionName}
                modifiers={item.modifiersSnapshot}
                tags={item.tagsSnapshot}
                note={item.description}
              />
            </div>
          ))}
          <Rule />
          <Center>{fmtDate(ticket.createdAt)}</Center>
        </div>
      ))}
    </>
  );
};

/** Full comanda of what's still to make, a page per area. */
export const OrderComanda = ({ order }: { order: Order }) => {
  const { t } = useLabels();
  const pending = order.details.filter(
    (d) =>
      d.status !== OrderDetailStatus.CANCELLED &&
      d.quantity - d.qtyDelivered > 0 &&
      !d.product?.comboParts?.length,
  );
  const groups = byArea<OrderDetail>(
    pending,
    (d) => d.product?.productionArea?.name ?? "—",
  );
  if (groups.length === 0)
    return <Center>{t("printWeb.nothingPending")}</Center>;
  return (
    <>
      {groups.map(([area, details]) => (
        <div key={area} className="print-page">
          <ComandaHeader order={order} area={area} />
          {details.map((d) => (
            <div key={d.id} className="mb-1">
              <div className="font-bold">
                {d.quantity - d.qtyDelivered} - {d.product.name}
              </div>
              <Extras
                variant={
                  (d.product.options?.length ?? 0) > 1
                    ? d.productOption?.name
                    : null
                }
                modifiers={d.modifiers}
                tags={d.tags?.map((tag) => tag.name).join(", ")}
                note={d.description}
                typeLabel={
                  d.typeOrderDetail !== order.type
                    ? d.typeOrderDetail === OrderType.TAKE_AWAY
                      ? t("orders.comanda.detailTakeAway")
                      : t("orders.comanda.inPlace")
                    : null
                }
              />
            </div>
          ))}
          <Rule />
          <Center>{fmtDate(new Date())}</Center>
        </div>
      ))}
    </>
  );
};

const RestaurantHeader = () => {
  const restaurant = useAuthStore((s) => s.restaurant);
  if (!restaurant) return null;
  return (
    <>
      <Center className="text-[14px] font-bold">{restaurant.name}</Center>
      {restaurant.address && <Center>{restaurant.address}</Center>}
      {restaurant.phone && <Center>{restaurant.phone}</Center>}
      <Rule />
    </>
  );
};

/** Pre-cuenta: the whole order with prices, before billing. */
export const OrderReceipt = ({ order }: { order: Order }) => {
  const { t } = useLabels();
  const details = order.details.filter(
    (d) => !d.parentDetailId && d.status !== OrderDetailStatus.CANCELLED,
  );
  return (
    <div className="print-page">
      <RestaurantHeader />
      <Center className="font-bold">
        {t("orders.details.orderNumber", { num: order.num })}
      </Center>
      <Center>
        {order.table
          ? `${t("bills.details.table")} ${order.table.name}`
          : t("bills.details.takeAway")}
      </Center>
      <div>
        {t("orders.comanda.waiter")}:{" "}
        {waiterName(order, t("appCommon.labels.deletedUser"))}
      </div>
      <div>
        {t("orders.comanda.date")}: {fmtDate(order.createdAt)}
      </div>
      <Rule />
      {details.map((d) => (
        <Fragment key={d.id}>
          <Line
            left={`${d.quantity} x ${d.product.name}`}
            right={formatCurrency(d.quantity * Number(d.price))}
          />
          <Extras
            variant={
              (d.product.options?.length ?? 0) > 1
                ? d.productOption?.name
                : null
            }
            modifiers={d.modifiers}
          />
        </Fragment>
      ))}
      <Rule />
      <Line
        left={t("bills.details.total")}
        right={formatCurrency(order.total)}
        bold
      />
      <Rule />
      <Center>{fmtDate(new Date())}</Center>
    </div>
  );
};

/** Recibo of one bill: items, discount, total and payments. */
export const BillReceipt = ({ bill }: { bill: Bill }) => {
  const { t } = useLabels();
  const payments = (bill.transactions ?? []).filter(
    (tr) => tr.isActive !== false,
  );
  const paid = payments.reduce((sum, tr) => sum + Number(tr.amount), 0);
  const discount = Number(bill.discount) || 0;
  return (
    <div className="print-page">
      <RestaurantHeader />
      <Center className="font-bold">{billTitle(t, bill)}</Center>
      {bill.label && <Center>{billTitle(t, { ...bill, label: null })}</Center>}
      {bill.order && (
        <Center>
          {t("bills.details.orderNumber", { number: bill.order.num })}
          {bill.order.table
            ? ` · ${t("bills.details.table")} ${bill.order.table.name}`
            : ""}
        </Center>
      )}
      <div>
        {t("orders.comanda.date")}: {fmtDate(bill.createdAt)}
      </div>
      <Rule />
      {bill.details.map((d) => {
        const product = d.orderDetail?.product ?? d.product;
        const option = d.orderDetail?.productOption ?? d.productOption;
        return (
          <Fragment key={d.id}>
            <Line
              left={`${Number(d.quantity)} x ${product?.name ?? ""}`}
              right={formatCurrency(
                Number(d.total ?? Number(d.price) * Number(d.quantity)),
              )}
            />
            <Extras
              variant={
                (product?.options?.length ?? 0) > 1 ? option?.name : null
              }
              modifiers={
                bill.source === BillSource.DIRECT
                  ? d.modifiers
                  : d.orderDetail?.modifiers
              }
            />
          </Fragment>
        );
      })}
      <Rule />
      <Line
        left={t("bills.details.subtotal")}
        right={formatCurrency(Number(bill.subtotal))}
      />
      {discount > 0 && (
        <Line
          left={t("bills.details.discount")}
          right={`-${formatCurrency(discount)}`}
        />
      )}
      <Line
        left={t("bills.details.total")}
        right={formatCurrency(Number(bill.total))}
        bold
      />
      {payments.length > 0 && (
        <>
          <Rule />
          {payments.map((tr) => (
            <Line
              key={tr.id}
              left={tr.paymentMethod?.name ?? t("bills.details.paid")}
              right={formatCurrency(Number(tr.amount))}
            />
          ))}
          {Number(bill.total) - paid > 0.005 && (
            <Line
              left={t("bills.details.remaining")}
              right={formatCurrency(Number(bill.total) - paid)}
            />
          )}
        </>
      )}
      <Rule />
      <Center>{t("printWeb.thanks")}</Center>
      <Center>{fmtDate(new Date())}</Center>
    </div>
  );
};
