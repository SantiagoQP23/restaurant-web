import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import dayjs from "dayjs";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowLeftRight,
  EllipsisVertical,
  GitMerge,
  KeyRound,
  Lock,
  Pencil,
  Plus,
  Trash2,
  Truck,
  Printer,
} from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Chip } from "@/shared/components/ui/chip";
import { Skeleton } from "@/shared/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { formatCurrency } from "@/shared/lib/utils";
import { isComboProduct } from "@/core/menu/models/product.model";
import { OrderStatus } from "@/core/orders/enums/order-status.enum";
import { OrderType } from "@/core/orders/enums/order-type.enum";
import {
  AddAgainBlockReason,
  OrderDetailStatus,
  getAddAgainBlockReason,
  getComboChildren,
  getOrderDetailDeleteBlockReason,
  getReplaceBlockReason,
  isComboChild,
  type OrderDetail,
} from "@/core/orders/models/order-detail.model";
import {
  getOrderDeleteBlockReason,
  type Order,
} from "@/core/orders/models/order.model";
import type { UpdateOrderDto } from "@/core/orders/dto/update-order.dto";
import { getBillAmountDue } from "@/core/orders/utils/bill-payment.util";
import {
  toCustomizationPayload,
  selectionFromRows,
  calculateUnitPrice,
} from "@/core/menu/models/customization.model";
import type { NewOrderDetail } from "@/core/orders/dto/new-order-detail.dto";
import { usePosMenu, usePosSettings } from "@/modules/pos/hooks/usePosMenu";
import { ChangeItemsTypeDialog } from "@/modules/pos/components/cart-panel.component";
import { itemsToChangeType } from "@/modules/pos/models/items-to-change-type";
import { useTables } from "@/modules/tables/hooks/useTables";
import { useOrderDetail } from "../hooks/useOrderDetail";
import { OrderBillsCard } from "@/modules/bills/components/order-bills.component";
import { OrderTicketsCard } from "@/modules/printing/components/order-tickets.component";
import { PrintDialog } from "@/modules/printing/components/print-dialog.component";
import {
  OrderComanda,
  OrderReceipt,
} from "@/modules/printing/components/receipts.component";
import { useOrderActions } from "../hooks/useOrderActions";
import { useOrdersStore } from "../store/orders.store";
import {
  emitterAction,
  useRemovalAuthorization,
} from "../authorization/useRemovalAuthorization";
import { AuthorizationCodeDialog } from "../authorization/authorization-code-dialog.component";
import { OrderLine, type LineAction } from "../components/order-line.component";
import { EditLineDialog } from "../components/edit-line-dialog.component";
import {
  ConfirmDialog,
  EditOrderDialog,
  MergeOrderDialog,
} from "../components/order-dialogs.component";
import {
  orderPlace,
  orderTypeText,
  paymentText,
  paymentVariant,
  statusText,
  statusVariant,
} from "../models/order-labels";

type Filter = "all" | "pending" | "delivered";

const isOpenItem = (detail: OrderDetail) =>
  detail.status !== OrderDetailStatus.DELIVERED &&
  detail.status !== OrderDetailStatus.CANCELLED;

const InfoRow = ({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) => (
  <div className="flex justify-between gap-4 text-sm">
    <span className="text-muted-foreground">{label}</span>
    <span className="text-right font-medium">{value}</span>
  </div>
);

/** Un pedido: its items and everything that can be done with them (app's order screen). */
export const OrderDetailPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { orderId } = useParams({ from: "/app/orders/$orderId/" });
  const { order, isLoading } = useOrderDetail(orderId);

  if (isLoading)
    return (
      <div className="grid gap-4 p-6 md:p-10">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-80" />
      </div>
    );
  if (!order)
    return (
      <div className="grid justify-items-center gap-4 p-10">
        <p>{t("orders.details.noActiveOrder")}</p>
        <Button
          variant="outline"
          onClick={() => navigate({ to: "/app/orders" })}
        >
          {t("appCommon.actions.back")}
        </Button>
      </div>
    );
  return <OrderDetailView order={order} />;
};

const OrderDetailView = ({ order }: { order: Order }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const menu = usePosMenu();
  const { blocksWithoutStock, requireCodeToRemove } = usePosSettings();
  const actions = useOrderActions();
  const { authorize, canChangePrice, isAdmin } = useRemovalAuthorization();
  const openOrders = useOrdersStore(
    (state) => state.orders,
  ) as unknown as Order[];
  const tablesQuery = useTables().getAllTablesQuery;
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<OrderDetail | null>(null);
  const [removing, setRemoving] = useState<OrderDetail | null>(null);
  const [dialog, setDialog] = useState<
    "edit" | "merge" | "delete" | "close" | "comanda" | "receipt" | null
  >(null);
  const [mergeTarget, setMergeTarget] = useState<Order | null>(null);
  const [typeChange, setTypeChange] = useState<UpdateOrderDto | null>(null);

  const isClosed = order.isClosed === true;
  const details = order.details ?? [];
  const lines = details.filter((detail) => !isComboChild(detail));
  const cancelled = lines.filter(
    (detail) => detail.status === OrderDetailStatus.CANCELLED,
  );
  const shown = lines
    .filter((detail) => detail.status !== OrderDetailStatus.CANCELLED)
    .filter((detail) =>
      filter === "pending"
        ? detail.status !== OrderDetailStatus.DELIVERED
        : filter === "delivered"
          ? detail.status === OrderDetailStatus.DELIVERED
          : true,
    );
  const selectable = !isClosed && lines.some(isOpenItem);
  const menuProductOf = (detail: OrderDetail) =>
    menu.products.find((product) => product.id === detail.product.id);

  const tables = useMemo(
    () => (tablesQuery.data ?? []).filter((table) => table.isActive !== false),
    [tablesQuery.data],
  );
  const occupiedIds = useMemo(() => {
    const ids = new Set(
      openOrders.filter((o) => !o.isClosed && o.table).map((o) => o.table!.id),
    );
    tables.forEach((table) => table.isAvailable === false && ids.add(table.id));
    return ids;
  }, [openOrders, tables]);

  const bills = order.bills ?? [];
  const inBills = bills.reduce(
    (sum, bill) => sum + Number(bill.total ?? 0) + Number(bill.discount ?? 0),
    0,
  );
  const unpaidAmount =
    Math.max(order.total - inBills, 0) +
    bills.reduce((sum, bill) => sum + getBillAmountDue(bill), 0);
  const canClose =
    !isClosed && order.status === OrderStatus.DELIVERED && order.isPaid;
  const canForceClose =
    isAdmin &&
    !isClosed &&
    order.status === OrderStatus.DELIVERED &&
    !order.isPaid;
  const deleteBlockReason = getOrderDeleteBlockReason(order, bills);

  // — Item actions —
  const deliver = (picked: OrderDetail[]) => {
    const ids = new Set(picked.map((detail) => detail.id));
    // A combo is delivered with every product inside it.
    const all = [
      ...picked,
      ...details.filter(
        (detail) =>
          detail.parentDetailId &&
          ids.has(detail.parentDetailId) &&
          !ids.has(detail.id) &&
          isOpenItem(detail),
      ),
    ];
    if (!all.length) return;
    actions.updateOrderDetails.mutate(
      {
        orderId: order.id,
        details: all.map((detail) => ({
          id: detail.id,
          status: OrderDetailStatus.DELIVERED,
          qtyDelivered: detail.quantity,
        })),
      },
      {
        onSuccess: () => {
          setSelected(new Set());
          toast.success(
            picked.length === 1
              ? t("orders.options.itemMarkedDelivered", { count: 1 })
              : t("orders.options.itemsMarkedDelivered", {
                  count: picked.length,
                }),
          );
        },
      },
    );
  };

  const addAgain = (detail: OrderDetail) => {
    const combo = isComboProduct(detail.product);
    const hasCustomPrice =
      !combo &&
      !!detail.productOption &&
      calculateUnitPrice(
        detail.basePrice ?? detail.productOption.price,
        detail.modifiers,
      ) !== Number(detail.price);
    actions.addOrderDetails.mutate({
      orderId: order.id,
      newDetails: [
        {
          productId: detail.product.id,
          productOptionId: detail.productOption?.id,
          quantity: detail.quantity,
          price: detail.price,
          description: detail.description,
          tagIds: detail.tags?.map((tag) => tag.id) ?? [],
          typeOrderDetail: detail.typeOrderDetail,
          // Same picks again; a hand-typed price stays as it was.
          ...(detail.modifiers?.length && {
            customization: toCustomizationPayload(
              selectionFromRows(detail.modifiers),
              detail.modifiers,
              hasCustomPrice,
            ),
          }),
        },
      ],
    });
  };

  const removeItem = (detail: OrderDetail) => {
    setRemoving(null);
    void authorize(
      t("orders.authorization.summaryDelete", {
        count: detail.quantity,
        product: detail.product.name,
      }),
      emitterAction(actions.removeOrderDetail.mutate, (code) => ({
        detailId: detail.id,
        orderId: order.id,
        ...(code && { authorizationCode: code }),
      })),
    );
  };

  const lineActions = (detail: OrderDetail): LineAction[] => {
    if (isClosed) return [];
    const product = detail.product.name;
    if (detail.status === OrderDetailStatus.CANCELLED) {
      if (isComboProduct(detail.product)) return [];
      const blocked = getAddAgainBlockReason(
        detail,
        menuProductOf(detail),
        blocksWithoutStock,
      );
      return [
        {
          label: t("orders.detailActions.addAgain"),
          onSelect: () => addAgain(detail),
          blockedReason: blocked
            ? blocked.reason === AddAgainBlockReason.NO_STOCK
              ? t("errors.ORDER_INSUFFICIENT_STOCK", {
                  productName: product,
                  available: blocked.remaining,
                })
              : t(`orders.addAgain.reasons.${blocked.reason}`)
            : null,
        },
      ];
    }
    const replaceBlock = getReplaceBlockReason(detail);
    const deleteBlock = getOrderDetailDeleteBlockReason(detail);
    const combo = isComboProduct(detail.product);
    return [
      ...(!combo
        ? [
            {
              label: t("appCommon.actions.edit"),
              onSelect: () => setEditing(detail),
              blockedReason: menuProductOf(detail)
                ? null
                : t("orders.addAgain.reasons.NOT_IN_MENU"),
            },
          ]
        : []),
      ...(isOpenItem(detail)
        ? [
            {
              label: t("orders.options.markDelivered"),
              onSelect: () => deliver([detail]),
            },
          ]
        : []),
      ...(!combo
        ? [
            {
              label: t("orders.detailActions.replaceItem"),
              onSelect: () =>
                navigate({
                  to: "/app/orders/$orderId/add",
                  params: { orderId: order.id },
                  search: { replace: detail.id },
                }),
              blockedReason: replaceBlock
                ? t(`orders.replaceItem.reasons.${replaceBlock}`)
                : null,
            },
          ]
        : []),
      {
        label: t("orders.detailActions.deleteItem"),
        destructive: true,
        onSelect: () => setRemoving(detail),
        blockedReason: deleteBlock
          ? t(`orders.deleteItemBlocked.reasons.${deleteBlock}`, {
              product,
              quantity: detail.quantity,
              billed: detail.qtyPaid,
              delivered: detail.qtyDelivered,
            })
          : null,
      },
    ];
  };

  // — Order actions —
  const applyTypeChange = (dto: UpdateOrderDto, itemIds: string[]) => {
    const typeOrderDetail = dto.typeOrder;
    actions.updateOrder.mutate(dto, {
      onSuccess: () => {
        if (!itemIds.length || !typeOrderDetail) return;
        actions.updateOrderDetails.mutate({
          orderId: dto.id,
          details: itemIds.map((id) => ({ id, typeOrderDetail })),
        });
      },
    });
  };
  const saveOrder = (dto: UpdateOrderDto) => {
    setDialog(null);
    if (dto.typeOrder && dto.typeOrder !== order.type) {
      const items = itemsToChangeType(
        lines.filter(isOpenItem) as unknown as NewOrderDetail[],
        dto.typeOrder,
        order.type,
      );
      if (items.length) return setTypeChange(dto);
      return applyTypeChange(dto, []);
    }
    actions.updateOrder.mutate(dto, {
      onSuccess: () => toast.success(t("orders.edit.saved")),
    });
  };

  const deleteOrder = () => {
    setDialog(null);
    void authorize(
      t("orders.authorization.summaryCancelOrder", {
        order: `#${order.num}`,
      }),
      emitterAction(
        actions.deleteOrder.mutate,
        (code) => (code ? { id: order.id, authorizationCode: code } : order.id),
        () => navigate({ to: "/app/orders" }),
      ),
    );
  };

  const closeOrder = () => {
    setDialog(null);
    actions.updateOrder.mutate(
      { id: order.id, isClosed: true },
      { onSuccess: () => navigate({ to: "/app/orders" }) },
    );
  };

  const merge = () => {
    if (!mergeTarget) return;
    const target = mergeTarget;
    setMergeTarget(null);
    actions.mergeOrder.mutate(
      { sourceOrderId: order.id, targetOrderId: target.id },
      {
        onSuccess: (resp) => {
          if (resp.data?.order)
            navigate({
              to: "/app/orders/$orderId",
              params: { orderId: resp.data.order.id },
            });
        },
      },
    );
  };

  const otherType =
    order.type === OrderType.IN_PLACE
      ? OrderType.TAKE_AWAY
      : OrderType.IN_PLACE;
  const hasOtherOpenOrders = openOrders.some(
    (o) => o.id !== order.id && !o.isClosed,
  );
  const openSelected = lines.filter(
    (detail) => selected.has(detail.id) && isOpenItem(detail),
  );
  const filterCount = (value: Filter) =>
    lines.filter(
      (detail) =>
        detail.status !== OrderDetailStatus.CANCELLED &&
        (value === "all" ||
          (value === "pending") ===
            (detail.status !== OrderDetailStatus.DELIVERED)),
    ).length;

  return (
    <div className="flex flex-col gap-6 p-6 md:p-10">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <Button
            variant="ghost"
            size="icon-sm"
            className="mt-0.5"
            aria-label={t("appCommon.actions.back")}
            onClick={() => navigate({ to: "/app/orders" })}
          >
            <ArrowLeft />
          </Button>
          <div className="grid gap-1">
            <h1 className="text-2xl font-semibold">
              {t("orders.details.orderNumber", { num: order.num })} ·{" "}
              {orderPlace(t, order)}
            </h1>
            <div className="flex flex-wrap gap-1.5">
              <Badge variant={statusVariant(order.status)}>
                {statusText(t, order.status)}
              </Badge>
              <Badge variant={paymentVariant(order.paymentStatus)}>
                {paymentText(t, order.paymentStatus)}
              </Badge>
              {isClosed && (
                <Badge variant="neutral">
                  {t("orders.details.closedOrder")}
                </Badge>
              )}
            </div>
          </div>
        </div>
        {!isClosed && (
          <div className="flex flex-wrap items-center gap-2">
            {canClose && (
              <Button variant="outline" onClick={() => setDialog("close")}>
                <Lock data-icon="inline-start" />
                {t("orders.options.closeOrder")}
              </Button>
            )}
            <Button variant="outline" onClick={() => setDialog("edit")}>
              <Pencil data-icon="inline-start" />
              {t("appCommon.actions.edit")}
            </Button>
            <Button asChild>
              <Link
                to="/app/orders/$orderId/add"
                params={{ orderId: order.id }}
              >
                <Plus data-icon="inline-start" />
                {t("orders.details.addProduct")}
              </Link>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label={t("orders.details.moreOptions")}
                >
                  <EllipsisVertical />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                {order.status !== OrderStatus.DELIVERED && (
                  <DropdownMenuItem
                    onSelect={() =>
                      otherType === OrderType.IN_PLACE
                        ? setDialog("edit")
                        : saveOrder({ id: order.id, typeOrder: otherType })
                    }
                  >
                    <ArrowLeftRight />
                    {t("orders.options.changeType", {
                      type: orderTypeText(t, otherType),
                    })}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onSelect={() => setDialog("comanda")}>
                  <Printer />
                  {t("orders.options.printComanda")}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setDialog("receipt")}>
                  <Printer />
                  {t("printWeb.preBill")}
                </DropdownMenuItem>
                {hasOtherOpenOrders && (
                  <DropdownMenuItem onSelect={() => setDialog("merge")}>
                    <GitMerge />
                    {t("orders.options.mergeOrder")}
                  </DropdownMenuItem>
                )}
                {canForceClose && (
                  <DropdownMenuItem onSelect={() => setDialog("close")}>
                    <Lock />
                    {t("orders.options.forceCloseOrder")}
                  </DropdownMenuItem>
                )}
                {isAdmin && requireCodeToRemove && (
                  <DropdownMenuItem asChild>
                    <Link to="/app/orders/authorization-codes">
                      <KeyRound />
                      {t("orders.authorization.generateCode")}
                    </Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  disabled={!!deleteBlockReason}
                  onSelect={() => setDialog("delete")}
                >
                  <Trash2 />
                  {t("orders.options.deleteOrder")}
                </DropdownMenuItem>
                {deleteBlockReason && (
                  <p className="px-2 pb-1.5 text-xs text-muted-foreground">
                    {t(`orders.deleteBlocked.reasons.${deleteBlockReason}`)}
                  </p>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <section className="grid content-start gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              {(["all", "pending", "delivered"] as Filter[]).map((value) => (
                <Chip
                  key={value}
                  selected={filter === value}
                  onClick={() => setFilter(value)}
                >
                  {value === "all"
                    ? t("orders.details.allItems")
                    : value === "pending"
                      ? t("orders.details.pendingItems")
                      : t("orders.details.deliveredItems")}{" "}
                  · {filterCount(value)}
                </Chip>
              ))}
            </div>
            {selectable && (
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  openSelected.length
                    ? deliver(openSelected)
                    : deliver(lines.filter(isOpenItem))
                }
              >
                <Truck data-icon="inline-start" />
                {openSelected.length
                  ? `${t("orders.details.selection.deliver")} (${openSelected.length})`
                  : t("orders.details.deliverAll")}
              </Button>
            )}
          </div>
          <Card>
            <CardContent className="divide-y py-0">
              {shown.length === 0 && (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  {t("orders.details.noItemsInOrder")}
                </p>
              )}
              {shown.map((detail) => (
                <OrderLine
                  key={detail.id}
                  detail={detail}
                  comboChildren={getComboChildren(details, detail.id)}
                  showType={order.type === OrderType.IN_PLACE}
                  selected={selected.has(detail.id)}
                  onSelectedChange={
                    selectable && isOpenItem(detail)
                      ? (on) =>
                          setSelected((current) => {
                            const next = new Set(current);
                            if (on) next.add(detail.id);
                            else next.delete(detail.id);
                            return next;
                          })
                      : undefined
                  }
                  actions={lineActions(detail)}
                  onOpen={
                    !isClosed &&
                    !isComboProduct(detail.product) &&
                    menuProductOf(detail)
                      ? () => setEditing(detail)
                      : undefined
                  }
                />
              ))}
            </CardContent>
          </Card>
          {cancelled.length > 0 && (
            <>
              <h2 className="mt-2 text-sm font-medium text-muted-foreground">
                {t("orders.details.cancelledItems")} · {cancelled.length}
              </h2>
              <Card>
                <CardContent className="divide-y py-0">
                  {cancelled.map((detail) => (
                    <OrderLine
                      key={detail.id}
                      detail={detail}
                      comboChildren={getComboChildren(details, detail.id)}
                      actions={lineActions(detail)}
                    />
                  ))}
                </CardContent>
              </Card>
            </>
          )}
        </section>

        <aside className="grid content-start gap-4">
          <Card>
            <CardContent className="grid gap-3">
              <InfoRow
                label={t("orders.newOrder.orderType")}
                value={orderTypeText(t, order.type)}
              />
              {order.table && order.type === OrderType.IN_PLACE && (
                <InfoRow
                  label={t("orders.details.table")}
                  value={order.table.name}
                />
              )}
              <InfoRow label={t("orders.form.people")} value={order.people} />
              {order.user?.person && (
                <InfoRow
                  label={t("orders.details.waiter")}
                  value={`${order.user.person.firstName} ${order.user.person.lastName ?? ""}`}
                />
              )}
              <InfoRow
                label={t("orders.details.createdAt")}
                value={dayjs(order.createdAt).format("DD/MM/YYYY HH:mm")}
              />
              {order.deliveryTime && (
                <InfoRow
                  label={t("orders.details.deliveryTime")}
                  value={dayjs(order.deliveryTime).format("HH:mm")}
                />
              )}
              {order.notes && (
                <div className="grid gap-1 text-sm">
                  <span className="text-muted-foreground">
                    {t("orders.details.notes")}
                  </span>
                  <span>{order.notes}</span>
                </div>
              )}
              <div className="flex items-center justify-between border-t pt-3">
                <span className="font-medium">{t("orders.details.total")}</span>
                <span className="text-xl font-semibold tabular-nums">
                  {formatCurrency(order.total)}
                </span>
              </div>
              {!order.isPaid && unpaidAmount > 0 && (
                <InfoRow
                  label={t("appCommon.status.unpaid")}
                  value={formatCurrency(unpaidAmount)}
                />
              )}
            </CardContent>
          </Card>
          <OrderBillsCard order={order} />
          <OrderTicketsCard order={order} />
        </aside>
      </div>

      <PrintDialog
        open={dialog === "comanda"}
        title={t("orders.options.printComanda")}
        onClose={() => setDialog(null)}
        onPrinted={() => setDialog(null)}
      >
        <OrderComanda order={order} />
      </PrintDialog>
      <PrintDialog
        open={dialog === "receipt"}
        title={t("printWeb.preBill")}
        onClose={() => setDialog(null)}
        onPrinted={() => setDialog(null)}
      >
        <OrderReceipt order={order} />
      </PrintDialog>
      <EditLineDialog
        orderId={order.id}
        detail={editing}
        product={editing ? (menuProductOf(editing) ?? null) : null}
        blocksWithoutStock={blocksWithoutStock}
        canChangePrice={canChangePrice}
        onClose={() => setEditing(null)}
        onSave={(payload, decreased) => {
          const detail = editing!;
          const onSaved = () => {
            setEditing(null);
            toast.success(t("orders.edit.saved"));
          };
          if (!decreased)
            return actions.updateOrderDetail.mutate(payload, {
              onSuccess: onSaved,
            });
          // Fewer units than ordered may need an owner/admin code.
          void authorize(
            t("orders.authorization.summaryDecrease", {
              product: detail.product.name,
              from: detail.quantity,
              to: payload.quantity,
            }),
            emitterAction(
              actions.updateOrderDetail.mutate,
              (code) => ({
                ...payload,
                ...(code && { authorizationCode: code }),
              }),
              onSaved,
            ),
          );
        }}
      />
      <EditOrderDialog
        open={dialog === "edit"}
        order={order}
        tables={tables}
        occupiedIds={occupiedIds}
        canChangeType={order.status !== OrderStatus.DELIVERED}
        onCancel={() => setDialog(null)}
        onSave={saveOrder}
      />
      <ChangeItemsTypeDialog
        change={
          typeChange ? { type: typeChange.typeOrder!, table: null } : null
        }
        lines={
          typeChange
            ? itemsToChangeType(
                lines.filter(isOpenItem) as unknown as NewOrderDetail[],
                typeChange.typeOrder!,
                order.type,
              )
            : []
        }
        onCancel={() => setTypeChange(null)}
        onConfirm={(ids) => {
          if (typeChange) applyTypeChange(typeChange, ids);
          setTypeChange(null);
        }}
      />
      <MergeOrderDialog
        open={dialog === "merge"}
        order={order}
        orders={openOrders}
        onCancel={() => setDialog(null)}
        onPick={(target) => {
          setDialog(null);
          setMergeTarget(target);
        }}
      />
      <ConfirmDialog
        open={!!mergeTarget}
        title={t("orders.merge.confirmTitle")}
        message={
          mergeTarget
            ? t("orders.merge.confirmMessage", {
                source: order.num,
                target: mergeTarget.num,
              })
            : ""
        }
        confirmLabel={t("orders.merge.confirm")}
        onConfirm={merge}
        onCancel={() => setMergeTarget(null)}
      />
      <ConfirmDialog
        open={!!removing}
        title={t("orders.dialogs.removeItemTitle")}
        message={
          removing
            ? t("orders.dialogs.removeItemMessage", {
                product: removing.product.name,
              })
            : ""
        }
        confirmLabel={t("orders.dialogs.deleteConfirm")}
        destructive
        onConfirm={() => removing && removeItem(removing)}
        onCancel={() => setRemoving(null)}
      />
      <ConfirmDialog
        open={dialog === "delete"}
        title={t("orders.dialogs.removeTitle")}
        message={
          bills.length
            ? t("orders.dialogs.removeWithBillsMessage", {
                count: bills.length,
              })
            : t("orders.dialogs.removeMessage")
        }
        confirmLabel={t("orders.dialogs.deleteConfirm")}
        destructive
        onConfirm={deleteOrder}
        onCancel={() => setDialog(null)}
      />
      <ConfirmDialog
        open={dialog === "close"}
        title={
          unpaidAmount > 0 && !order.isPaid
            ? t("orders.dialogs.forceCloseTitle")
            : t("orders.dialogs.closeTitle")
        }
        message={
          unpaidAmount > 0 && !order.isPaid
            ? t("orders.dialogs.forceCloseMessage", {
                amount: formatCurrency(unpaidAmount),
              })
            : t("orders.dialogs.closeMessage")
        }
        confirmLabel={
          unpaidAmount > 0 && !order.isPaid
            ? t("orders.options.forceCloseOrder")
            : t("orders.options.closeOrder")
        }
        destructive={unpaidAmount > 0 && !order.isPaid}
        onConfirm={closeOrder}
        onCancel={() => setDialog(null)}
      />
      <AuthorizationCodeDialog />
    </div>
  );
};
