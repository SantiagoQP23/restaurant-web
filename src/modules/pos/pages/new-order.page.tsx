import { useContext, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { ArrowLeft, ShoppingCart } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/components/ui/alert-dialog";
import { formatCurrency } from "@/shared/lib/utils";

import { SocketContext } from "@/shared/context/SocketContext";
import { isComboProduct, type Product } from "@/core/menu/models/product.model";
import { OrderType } from "@/core/orders/enums/order-type.enum";
import type { NewOrderDetail } from "@/core/orders/dto/new-order-detail.dto";
import type { Table } from "@/core/tables/models/table.model";
import type { Order as WebOrder } from "@/shared/models/order.model";
import { useOrdersStore } from "@/modules/orders/store/orders.store";
import { useTables } from "@/modules/tables/hooks/useTables";
import { itemsToChangeType } from "../models/items-to-change-type";
import { mapStoreToCreateOrderDto } from "../models/create-order.mapper";
import type { CartTarget } from "../models/cart-target";
import { useNewOrderStore } from "../store/new-order.store";
import { usePosMenu, usePosSettings } from "../hooks/usePosMenu";
import { useMenuCart } from "../hooks/useMenuCart";
import { useCreateOrder } from "../hooks/useCreateOrder";
import { useBillActions } from "@/modules/bills/hooks/useBills";
import { lineCustomization } from "@/core/menu/models/customization.model";
import { toComboPayload } from "@/core/menu/models/combo.model";
import { MenuBrowser } from "../components/menu-browser.component";
import { ProductDialog } from "../components/product-dialog.component";
import { ComboDialog } from "../components/combo-dialog.component";
import {
  CartLine,
  ChangeItemsTypeDialog,
  OrderPlaceFields,
} from "../components/cart-panel.component";

/**
 * Nuevo pedido (counter POS): the menu on the left and the order being built
 * on the right, kept as a draft in the browser until it's created. With
 * mode "sale" it builds a direct sale (no table, type or people) instead.
 */
export const NewOrderPage = ({
  mode = "order",
}: {
  mode?: "order" | "sale";
}) => {
  const isSale = mode === "sale";
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { online } = useContext(SocketContext);
  const menu = usePosMenu();
  const { blocksWithoutStock } = usePosSettings();
  const draft = useNewOrderStore();
  const tablesQuery = useTables().getAllTablesQuery;
  const orders = useOrdersStore((state) => state.orders);
  const addOrder = useOrdersStore((state) => state.addOrder);
  const createOrder = useCreateOrder();
  const { createSale } = useBillActions();
  const [open, setOpen] = useState<{
    product: Product;
    line: NewOrderDetail | null;
  } | null>(null);
  const [typeChange, setTypeChange] = useState<{
    type: OrderType;
    table: Table | null;
  } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  // The cart adds to the draft that's showing, so show this page's one.
  useEffect(() => {
    const state = useNewOrderStore.getState();
    if (state.cartType !== mode) state.openDraft(mode);
  }, [mode]);
  const details =
    draft.cartType === mode ? draft.details : draft.parked.details;
  const target: CartTarget = {
    kind: "cart",
    details,
    defaultOrderType: draft.orderType,
    allowsCombos: true,
    addLine: (line) => draft.addDetail(line),
    updateLine: (line) => draft.updateDetail(line),
    removeLine: (line) => draft.removeDetail(line),
  };
  const cart = useMenuCart(target, menu.products, blocksWithoutStock);

  const tables = useMemo(
    () => (tablesQuery.data ?? []).filter((table) => table.isActive !== false),
    [tablesQuery.data],
  );
  const occupiedIds = useMemo(() => {
    const ids = new Set(
      orders.filter((o) => !o.isClosed && o.table).map((o) => o.table!.id),
    );
    tables.forEach((table) => table.isAvailable === false && ids.add(table.id));
    return ids;
  }, [orders, tables]);

  const pick = (product: Product) => {
    if (!cart.quickAdd(product)) setOpen({ product, line: null });
  };

  const changeType = (type: OrderType, table: Table | null) => {
    if (type === draft.orderType) return;
    const items = itemsToChangeType(details, type, draft.orderType);
    if (items.length === 0) {
      draft.setOrderType(type);
      draft.setTable(table);
      return;
    }
    setTypeChange({ type, table });
  };

  const submitSale = () => {
    if (draft.cartType !== "sale") draft.openDraft("sale");
    const state = useNewOrderStore.getState();
    createSale.mutate(
      {
        idempotencyKey: state.idempotencyKey,
        details: state.details.map((line) => ({
          productId: line.product.id,
          quantity: line.quantity,
          price: line.price ?? line.productOption.price,
          productOptionId: line.productOption.id,
          customization: lineCustomization(line),
          ...(line.combo && { combo: toComboPayload(line.combo) }),
        })),
      },
      {
        onSuccess: (resp) => {
          draft.reset("sale");
          toast.success(t("posWeb.saleCreated", { number: resp.data?.num }));
          if (resp.data)
            navigate({
              to: "/app/bills/$billId",
              params: { billId: String(resp.data.id) },
            });
          else navigate({ to: "/app/sales" });
        },
      },
    );
  };

  const submit = () => {
    if (isSale) return submitSale();
    if (draft.cartType !== "order") draft.openDraft("order");
    const state = useNewOrderStore.getState();
    if (state.orderType === OrderType.IN_PLACE && !state.table)
      return toast.error(t("orders.alerts.selectTable"));
    createOrder.mutate(mapStoreToCreateOrderDto(state), {
      onSuccess: (resp) => {
        draft.reset("order");
        if (!resp.data) return;
        addOrder(resp.data as unknown as WebOrder);
        toast.success(
          t("orders.confirmation.orderNumber", { number: resp.data.num }),
        );
        navigate({ to: "/app/orders" });
      },
    });
  };

  const opened = open?.product ?? null;

  return (
    <div className="-m-4 grid h-[calc(100svh-3.5rem)] grid-rows-[auto_1fr] overflow-hidden">
      <header className="flex items-center gap-3 border-b px-4 py-3">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t("appCommon.actions.back")}
          onClick={() =>
            navigate({ to: isSale ? "/app/sales" : "/app/orders" })
          }
        >
          <ArrowLeft />
        </Button>
        <h1 className="text-lg font-semibold">
          {isSale ? t("bills.list.newSale") : t("orders.newOrder.title")}
        </h1>
        {!isSale && draft.table && draft.orderType === OrderType.IN_PLACE && (
          <span className="text-muted-foreground">
            · {t("tables.card.table", { name: draft.table.name })}
          </span>
        )}
      </header>
      <div className="grid min-h-0 lg:grid-cols-[1fr_24rem]">
        <div className="min-h-0 overflow-y-auto p-4">
          <MenuBrowser
            menu={menu.data}
            isLoading={menu.isLoading}
            allowsCombos
            countByProduct={cart.countByProduct}
            onPick={pick}
          />
        </div>
        <aside
          className="flex min-h-0 flex-col border-l bg-muted/20"
          aria-label={t("menu.cart.title")}
        >
          <div className="flex items-center justify-between px-4 pt-4">
            <h2 className="font-medium">
              {t("menu.cart.title")} ·{" "}
              {t("orders.draft.units", { count: cart.count })}
            </h2>
            {details.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setConfirmClear(true)}
              >
                {t("orders.newOrder.resetCart")}
              </Button>
            )}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-4">
            {details.length === 0 ? (
              <div className="grid justify-items-center gap-1 py-10 text-center text-sm text-muted-foreground">
                <ShoppingCart className="size-6" />
                <p className="font-medium text-foreground">
                  {t("menu.cart.empty")}
                </p>
                <p>{t("menu.cart.emptyDescription")}</p>
              </div>
            ) : (
              <div className="divide-y">
                {details.map((line) => (
                  <CartLine
                    key={line.id}
                    line={line}
                    showType={!isSale && draft.orderType === OrderType.IN_PLACE}
                    onQuantity={(quantity) =>
                      quantity < 1
                        ? draft.removeDetail(line)
                        : draft.updateDetail({ ...line, quantity })
                    }
                    onEdit={() => setOpen({ product: line.product, line })}
                    onRemove={() => draft.removeDetail(line)}
                  />
                ))}
              </div>
            )}
            <div className={isSale ? "hidden" : "border-t py-4"}>
              <OrderPlaceFields
                orderType={draft.orderType}
                tableId={draft.table?.id ?? null}
                people={draft.people}
                notes={draft.notes}
                tables={tables}
                occupiedIds={occupiedIds}
                onType={(type) =>
                  changeType(
                    type,
                    type === OrderType.IN_PLACE ? draft.table : null,
                  )
                }
                onTable={(table) => draft.setTable(table)}
                onPeople={draft.setPeople}
                onNotes={draft.setNotes}
              />
            </div>
          </div>
          <div className="grid gap-3 border-t bg-background p-4">
            <div className="flex items-center justify-between">
              <span className="font-medium">{t("menu.cart.total")}</span>
              <span className="text-xl font-semibold tabular-nums">
                {formatCurrency(cart.total)}
              </span>
            </div>
            <Button
              size="lg"
              disabled={
                details.length === 0 ||
                createOrder.isLoading ||
                createSale.isLoading ||
                !online
              }
              onClick={submit}
            >
              {isSale ? t("menu.cart.createSale") : t("menu.cart.createOrder")}
            </Button>
            {!online && (
              <p className="text-center text-xs text-muted-foreground">
                {t("posWeb.offline")}
              </p>
            )}
          </div>
        </aside>
      </div>

      <ProductDialog
        product={opened && !isComboProduct(opened) ? opened : null}
        line={open?.line ?? null}
        target={target}
        blocksWithoutStock={blocksWithoutStock}
        onClose={() => setOpen(null)}
      />
      <ComboDialog
        product={opened && isComboProduct(opened) ? opened : null}
        line={open?.line ?? null}
        target={target}
        menuProducts={menu.products}
        blocksWithoutStock={blocksWithoutStock}
        onClose={() => setOpen(null)}
      />
      <ChangeItemsTypeDialog
        change={typeChange}
        lines={
          typeChange
            ? details.filter(
                (line) =>
                  itemsToChangeType([line], typeChange.type, draft.orderType)
                    .length,
              )
            : []
        }
        onCancel={() => setTypeChange(null)}
        onConfirm={(ids) => {
          if (!typeChange) return;
          const set = new Set(ids);
          draft.setDetails(
            details.map((line) =>
              line.id && set.has(line.id)
                ? { ...line, typeOrderDetail: typeChange.type }
                : line,
            ),
          );
          draft.setOrderType(typeChange.type);
          draft.setTable(typeChange.table);
          setTypeChange(null);
        }}
      />
      <AlertDialog open={confirmClear} onOpenChange={setConfirmClear}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("orders.draft.startNew")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("orders.draft.startNewMessage")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              {t("appCommon.actions.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => draft.reset(mode)}
            >
              {t("orders.draft.clear")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

/** Nueva venta: the same POS, building a direct sale. */
export const NewSalePage = () => <NewOrderPage mode="sale" />;
