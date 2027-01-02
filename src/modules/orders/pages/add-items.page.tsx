import { useContext, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { ArrowLeft, Replace, ShoppingCart } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { formatCurrency } from "@/shared/lib/utils";
import { SocketContext } from "@/shared/context/SocketContext";
import { isComboProduct, type Product } from "@/core/menu/models/product.model";
import { OrderType } from "@/core/orders/enums/order-type.enum";
import type { NewOrderDetail } from "@/core/orders/dto/new-order-detail.dto";
import { usePosMenu, usePosSettings } from "@/modules/pos/hooks/usePosMenu";
import { useMenuCart } from "@/modules/pos/hooks/useMenuCart";
import { MenuBrowser } from "@/modules/pos/components/menu-browser.component";
import { ProductDialog } from "@/modules/pos/components/product-dialog.component";
import { ComboDialog } from "@/modules/pos/components/combo-dialog.component";
import { CartLine } from "@/modules/pos/components/cart-panel.component";
import type { CartTarget, NewLine } from "@/modules/pos/models/cart-target";
import { toLinePayload } from "@/modules/pos/models/line-payload";
import { useEditOrderCartStore } from "@/modules/pos/store/edit-order-cart.store";
import { generateIdempotencyKey } from "@/helpers/idempotency";
import { useOrderDetail } from "../hooks/useOrderDetail";
import { useOrderActions } from "../hooks/useOrderActions";
import {
  emitterAction,
  useRemovalAuthorization,
} from "../authorization/useRemovalAuthorization";
import { AuthorizationCodeDialog } from "../authorization/authorization-code-dialog.component";
import { orderPlace } from "../models/order-labels";

/**
 * Agregar productos a un pedido (or, with `?replace=<item id>`, pick the
 * product that replaces one item): the menu on the left, the new items on
 * the right, sent together so they print on one comanda.
 */
export const AddItemsPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { orderId } = useParams({ from: "/app/orders/$orderId/add" });
  const { replace: replaceId } = useSearch({
    from: "/app/orders/$orderId/add",
  });
  const { online } = useContext(SocketContext);
  const { order, isLoading } = useOrderDetail(orderId);
  const menu = usePosMenu();
  const { blocksWithoutStock } = usePosSettings();
  const cartStore = useEditOrderCartStore();
  const { addOrderDetails, replaceOrderDetail } = useOrderActions();
  const { authorize } = useRemovalAuthorization();
  const [open, setOpen] = useState<{
    product: Product;
    line: NewOrderDetail | null;
  } | null>(null);
  const replacing = replaceId
    ? order?.details.find((detail) => detail.id === replaceId)
    : undefined;
  const pendingReplace = useRef<NewLine[]>([]);

  useEffect(() => {
    if (!replaceId) cartStore.init(orderId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId, replaceId]);

  const back = () =>
    navigate({ to: "/app/orders/$orderId", params: { orderId } });
  const orderType = order?.type ?? OrderType.IN_PLACE;

  const cartTarget: CartTarget = {
    kind: "edit",
    details: cartStore.details,
    defaultOrderType: orderType,
    allowsCombos: true,
    addLine: (line) => cartStore.addLine(line as NewOrderDetail),
    updateLine: cartStore.updateLine,
    removeLine: cartStore.removeLine,
  };
  // Replacing: the dialog's line replaces the item once it closes.
  const replaceTarget: CartTarget = {
    kind: "edit",
    details: [],
    defaultOrderType: replacing?.typeOrderDetail ?? orderType,
    allowsCombos: false,
    addLine: (line) => pendingReplace.current.push(line),
    updateLine: () => {},
    removeLine: () => {},
  };
  const target = replaceId ? replaceTarget : cartTarget;
  const cart = useMenuCart(target, menu.products, blocksWithoutStock);

  const pick = (product: Product) => {
    if (replaceId || !cart.quickAdd(product)) setOpen({ product, line: null });
  };

  const sendReplace = () => {
    const [first, ...rest] = pendingReplace.current;
    pendingReplace.current = [];
    if (!first || !order || !replacing) return;
    const payload = {
      orderId: order.id,
      detailId: replacing.id,
      newDetail: toLinePayload(first, orderType),
    };
    // Taking the old item off may need an owner/admin code.
    void authorize(
      t("orders.authorization.summaryReplace", {
        from: replacing.product.name,
        to: first.product.name,
      }),
      emitterAction(
        replaceOrderDetail.mutate,
        (code) => ({ ...payload, ...(code && { authorizationCode: code }) }),
        () => {
          // A line split per unit: the other units come as new items.
          if (rest.length)
            addOrderDetails.mutate({
              orderId: order.id,
              newDetails: rest.map((line) => toLinePayload(line, orderType)),
            });
          back();
        },
      ),
    );
  };

  const submit = () => {
    if (!order || cartStore.details.length === 0) return;
    // The key makes a retry after a lost answer add the items only once.
    const payload = {
      orderId: order.id,
      newDetails: cartStore.details.map((line) =>
        toLinePayload(line, orderType),
      ),
      operationId: generateIdempotencyKey(),
    };
    addOrderDetails.mutate(payload, {
      onSuccess: () => {
        cartStore.reset();
        back();
      },
    });
  };

  const opened = open?.product ?? null;
  const closeDialog = () => {
    setOpen(null);
    if (replaceId) sendReplace();
  };

  if (isLoading || !order)
    return (
      <div className="grid gap-4 p-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64" />
      </div>
    );

  return (
    <div className="-m-4 grid h-[calc(100svh-3.5rem)] grid-rows-[auto_1fr] overflow-hidden">
      <header className="flex flex-wrap items-center gap-3 border-b px-4 py-3">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t("appCommon.actions.back")}
          onClick={back}
        >
          <ArrowLeft />
        </Button>
        <h1 className="text-lg font-semibold">
          {replaceId
            ? t("orders.detailActions.replaceItem")
            : t("orders.editCart.addProducts")}
        </h1>
        <span className="text-muted-foreground">
          · {t("orders.details.orderNumber", { num: order.num })} ·{" "}
          {orderPlace(t, order)}
        </span>
      </header>
      <div
        className={
          replaceId ? "min-h-0" : "grid min-h-0 lg:grid-cols-[1fr_24rem]"
        }
      >
        <div className="min-h-0 overflow-y-auto p-4">
          {replaceId && replacing && (
            <p className="mb-4 flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm">
              <Replace className="size-4" />
              {t("orders.replaceItem.banner", {
                quantity: replacing.quantity,
                product: replacing.product.name,
              })}
            </p>
          )}
          <MenuBrowser
            menu={menu.data}
            isLoading={menu.isLoading}
            allowsCombos={!replaceId}
            countByProduct={cart.countByProduct}
            onPick={pick}
          />
        </div>
        {!replaceId && (
          <aside
            className="flex min-h-0 flex-col border-l bg-muted/20"
            aria-label={t("menu.cart.title")}
          >
            <h2 className="px-4 pt-4 font-medium">
              {t("orders.editCart.newItems")} {cartStore.details.length}
            </h2>
            <div className="min-h-0 flex-1 overflow-y-auto px-4">
              {cartStore.details.length === 0 ? (
                <div className="grid justify-items-center gap-1 py-10 text-center text-sm text-muted-foreground">
                  <ShoppingCart className="size-6" />
                  <p>{t("orders.editCart.noItems")}</p>
                </div>
              ) : (
                <div className="divide-y">
                  {cartStore.details.map((line) => (
                    <CartLine
                      key={line.id}
                      line={line}
                      showType={orderType === OrderType.IN_PLACE}
                      onQuantity={(quantity) =>
                        quantity < 1
                          ? cartStore.removeLine(line)
                          : cartStore.updateLine({ ...line, quantity })
                      }
                      onEdit={() => setOpen({ product: line.product, line })}
                      onRemove={() => cartStore.removeLine(line)}
                    />
                  ))}
                </div>
              )}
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
                  cartStore.details.length === 0 ||
                  addOrderDetails.isLoading ||
                  !online
                }
                onClick={submit}
              >
                {t("orders.editCart.addProducts")}
              </Button>
              {!online && (
                <p className="text-center text-xs text-muted-foreground">
                  {t("posWeb.offline")}
                </p>
              )}
            </div>
          </aside>
        )}
      </div>

      <ProductDialog
        product={opened && !isComboProduct(opened) ? opened : null}
        line={open?.line ?? null}
        target={target}
        blocksWithoutStock={blocksWithoutStock}
        onClose={closeDialog}
      />
      <ComboDialog
        product={opened && isComboProduct(opened) ? opened : null}
        line={open?.line ?? null}
        target={target}
        menuProducts={menu.products}
        blocksWithoutStock={blocksWithoutStock}
        onClose={closeDialog}
      />
      <AuthorizationCodeDialog />
    </div>
  );
};
