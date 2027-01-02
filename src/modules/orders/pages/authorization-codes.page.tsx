import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import dayjs from "dayjs";
import { toast } from "sonner";
import { ArrowLeft, KeyRound } from "lucide-react";
import restaurantApi from "@/app/api/restaurant-api";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { useNow } from "@/shared/hooks/useNow";
import { useIsAdmin } from "@/modules/auth/hooks/useIsAdmin";
import {
  AuthorizationAction,
  type AuthorizationCode,
} from "@/core/orders/authorization/authorization-code.model";

const KEY = ["authorization-codes"];

const isActive = (code: AuthorizationCode, now: number) =>
  !code.usedAt && !code.voidedAt && dayjs(code.expiresAt).valueOf() > now;

/**
 * Códigos de autorización (owner/admin): one-time codes someone else types
 * to remove items when "Pedir código para quitar productos" is on.
 */
export const AuthorizationCodesPage = () => {
  const { t } = useTranslation();
  const isAdmin = useIsAdmin();
  const queryClient = useQueryClient();
  const now = useNow(1000).valueOf();
  const from = dayjs().startOf("day").toISOString();
  const codes = useQuery({
    queryKey: KEY,
    queryFn: async () =>
      (
        await restaurantApi.get<AuthorizationCode[]>("authorization-codes", {
          params: { from, to: dayjs().toISOString() },
        })
      ).data,
    enabled: isAdmin,
  });
  const generate = useMutation({
    mutationFn: async () =>
      (await restaurantApi.post<AuthorizationCode>("authorization-codes")).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
    onError: () => toast.error(t("orders.authorization.generateError")),
  });
  const voidCode = useMutation({
    mutationFn: async (id: string) =>
      (await restaurantApi.patch(`authorization-codes/${id}/void`)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });

  const list = codes.data ?? [];
  const active = list.find((code) => isActive(code, now));
  const usage = (code: AuthorizationCode) => {
    const name = code.usedBy?.person?.firstName ?? "";
    switch (code.action) {
      case AuthorizationAction.DELETE_ITEM:
        return t("orders.authorization.usage.deleteItem", {
          name,
          count: (code.quantityBefore ?? 0) - (code.quantityAfter ?? 0) || 1,
          product: code.productName,
        });
      case AuthorizationAction.DECREASE_QUANTITY:
        return t("orders.authorization.usage.decrease", {
          name,
          product: code.productName,
          from: code.quantityBefore,
          to: code.quantityAfter,
        });
      case AuthorizationAction.REPLACE_ITEM:
        return t("orders.authorization.usage.replace", {
          name,
          product: code.productName,
        });
      case AuthorizationAction.CANCEL_ORDER:
        return t("orders.authorization.usage.cancelOrder", { name });
      default:
        return t("orders.authorization.usage.used", { name });
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-6 md:p-10">
      <header className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t("appCommon.actions.back")}
          onClick={() => window.history.back()}
        >
          <ArrowLeft />
        </Button>
        <h1 className="text-2xl font-semibold">
          {t("orders.authorization.screenTitle")}
        </h1>
      </header>
      {!isAdmin ? (
        <p className="text-muted-foreground">
          {t("orders.authorization.onlyAdmins")}
        </p>
      ) : (
        <>
          <Card>
            <CardContent className="grid justify-items-center gap-3 py-6 text-center">
              {active ? (
                <>
                  <p className="text-sm text-muted-foreground">
                    {t("orders.authorization.giveCode")}
                  </p>
                  <p className="font-mono text-5xl font-semibold tracking-[0.3em]">
                    {active.code}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {t("orders.authorization.expiresIn", {
                      time: dayjs(
                        Math.max(0, dayjs(active.expiresAt).valueOf() - now),
                      ).format("mm:ss"),
                    })}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      onClick={() => voidCode.mutate(active.id)}
                    >
                      {t("orders.authorization.void")}
                    </Button>
                    <Button
                      onClick={() => generate.mutate()}
                      disabled={generate.isPending}
                    >
                      {t("orders.authorization.generateAnother")}
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <KeyRound className="size-8 text-muted-foreground" />
                  <p className="max-w-sm text-sm text-muted-foreground">
                    {t("orders.authorization.noActiveCode")}
                  </p>
                  <Button
                    onClick={() => generate.mutate()}
                    disabled={generate.isPending}
                  >
                    {t("orders.authorization.generateCode")}
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
          <section className="grid gap-2">
            <h2 className="font-medium">{t("orders.authorization.today")}</h2>
            {codes.isLoading ? (
              <Skeleton className="h-24" />
            ) : list.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t("orders.authorization.noCodesToday")}
              </p>
            ) : (
              <Card>
                <CardContent className="divide-y py-0">
                  {list.map((code) => (
                    <div
                      key={code.id}
                      className="flex items-start justify-between gap-3 py-3 text-sm"
                    >
                      <div className="grid gap-0.5">
                        <span className="font-medium">
                          {t("orders.authorization.codeTitle", {
                            code: code.code,
                          })}
                        </span>
                        <span className="text-muted-foreground">
                          {t("orders.authorization.createdAt", {
                            time: dayjs(code.createdAt).format("HH:mm"),
                          })}
                          {code.createdBy?.person?.firstName &&
                            ` ${t("orders.authorization.by", { name: code.createdBy.person.firstName })}`}
                        </span>
                        {code.usedAt && (
                          <span>
                            {usage(code)}
                            {code.order &&
                              ` · ${t("orders.authorization.orderNumber", { num: code.order.num })}`}
                          </span>
                        )}
                      </div>
                      {!code.usedAt && (
                        <Badge
                          variant={
                            isActive(code, now)
                              ? "success"
                              : code.voidedAt
                                ? "error"
                                : "neutral"
                          }
                        >
                          {isActive(code, now)
                            ? t("orders.authorization.status.active")
                            : code.voidedAt
                              ? t("orders.authorization.status.voided")
                              : t("orders.authorization.status.expired")}
                        </Badge>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </section>
        </>
      )}
    </div>
  );
};
