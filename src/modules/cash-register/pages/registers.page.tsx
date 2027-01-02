import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "@tanstack/react-router";
import dayjs from "dayjs";
import { History, Vault } from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";
import {
  isRegisterHolder,
  registerHolder,
  type CashRegister,
} from "@/core/cash-sessions/models/cash-session.model";
import {
  useCashRegisters,
  useCashRoles,
  useCashSessionsRealtime,
} from "../hooks/useCashSessions";
import { OpenRegisterDialog } from "../components/cash-dialogs.component";

const holderName = (register: CashRegister) => {
  const holder = register.session ? registerHolder(register.session) : null;
  return holder?.person?.firstName ?? holder?.username ?? "";
};

/** Cajas: every register, open or closed, with open and view. */
export const RegistersPage = () => {
  const { t } = useTranslation();
  const { canRunRegisters, isManager, userId } = useCashRoles();
  const { registers, isLoading } = useCashRegisters(canRunRegisters);
  useCashSessionsRealtime();
  const [opening, setOpening] = useState<CashRegister | null>(null);

  const statusLine = (register: CashRegister) => {
    const session = register.session;
    if (!session) return t("appCommon.cashRegister.closed");
    const name = holderName(register);
    const opened = dayjs(session.openedAt);
    return opened.isSame(dayjs(), "day")
      ? t("appCommon.cashRegister.openSince", {
          time: opened.format("HH:mm"),
          name,
        })
      : t("appCommon.cashRegister.openSinceYesterday", { name });
  };

  return (
    <div className="flex flex-col gap-6 p-6 md:p-10">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">
          {t("appCommon.cashRegister.title")}
        </h1>
        <Button variant="outline" asChild>
          <Link to="/app/cash/history">
            <History data-icon="inline-start" />
            {t("appCommon.cashRegister.history")}
          </Link>
        </Button>
      </header>
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-36" />
          <Skeleton className="h-36" />
        </div>
      ) : registers.length === 0 ? (
        <p className="text-muted-foreground">
          {t("appCommon.cashRegister.noRegisters")}
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {registers.map((register) => {
            const session = register.session;
            const canView =
              !!session && (isManager || isRegisterHolder(session, userId));
            return (
              <Card key={register.account.id}>
                <CardContent className="grid gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Vault className="size-5 text-muted-foreground" />
                      <h2 className="font-medium">{register.account.name}</h2>
                    </div>
                    <Badge variant={session ? "success" : "neutral"}>
                      {session
                        ? t("appCommon.cashRegister.open")
                        : t("appCommon.cashRegister.closed")}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {statusLine(register)}
                  </p>
                  {session ? (
                    canView ? (
                      <Button variant="outline" asChild>
                        <Link
                          to="/app/cash/$sessionId"
                          params={{ sessionId: String(session.id) }}
                        >
                          {t("cashWeb.viewRegister")}
                        </Link>
                      </Button>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        {t("appCommon.cashRegister.notYours")}
                      </p>
                    )
                  ) : (
                    canRunRegisters && (
                      <Button onClick={() => setOpening(register)}>
                        {t("appCommon.cashRegister.openRegister")}
                      </Button>
                    )
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
      <OpenRegisterDialog register={opening} onClose={() => setOpening(null)} />
    </div>
  );
};
