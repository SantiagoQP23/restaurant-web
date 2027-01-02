import { useTranslation } from "react-i18next";
import { Chip } from "@/shared/components/ui/chip";
import { Input } from "@/shared/components/ui/input";
import { formatCurrency } from "@/shared/lib/utils";
import {
  CASH_DENOMINATIONS,
  formatDenomination,
  getCashCountSubtotal,
} from "@/core/cash-sessions/utils/cash-count.util";
import type { CashCount } from "../hooks/useCashCount";

/** Bills and coins one by one, or a single total (the app's CashCounter). */
export const CashCounter = ({
  count,
  autoFocus,
}: {
  count: CashCount;
  autoFocus?: boolean;
}) => {
  const { t } = useTranslation();
  return (
    <div className="grid gap-3">
      <div className="flex gap-2">
        <Chip
          selected={count.mode === "count"}
          onClick={() => count.setMode("count")}
        >
          {t("appCommon.cashRegister.count.modeCount")}
        </Chip>
        <Chip
          selected={count.mode === "amount"}
          onClick={() => count.setMode("amount")}
        >
          {t("appCommon.cashRegister.count.modeAmount")}
        </Chip>
      </div>
      {count.mode === "amount" ? (
        <Input
          autoFocus={autoFocus}
          inputMode="decimal"
          placeholder="0.00"
          aria-label={t("appCommon.cashRegister.count.total")}
          value={count.amount}
          onChange={(event) => count.setAmount(event.target.value)}
        />
      ) : (
        <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
          {CASH_DENOMINATIONS.map((value, index) => {
            const quantity = count.quantities[value] ?? 0;
            return (
              <label key={value} className="flex items-center gap-2 text-sm">
                <span className="w-14 font-medium tabular-nums">
                  {formatDenomination(value)}
                </span>
                <span className="text-muted-foreground">×</span>
                <Input
                  autoFocus={autoFocus && index === 0}
                  className="h-8 w-20 text-right tabular-nums"
                  inputMode="numeric"
                  value={quantity ? String(quantity) : ""}
                  placeholder="0"
                  aria-label={formatDenomination(value)}
                  onFocus={(event) => event.target.select()}
                  onChange={(event) =>
                    count.setQuantity(
                      value,
                      Number(event.target.value.replace(/\D/g, "") || 0),
                    )
                  }
                />
                <span className="ml-auto text-muted-foreground tabular-nums">
                  {quantity
                    ? formatCurrency(getCashCountSubtotal(value, quantity))
                    : ""}
                </span>
              </label>
            );
          })}
        </div>
      )}
      <div className="flex items-center justify-between rounded-md bg-muted px-3 py-2 font-medium">
        <span>{t("appCommon.cashRegister.count.total")}</span>
        <span className="tabular-nums">
          {formatCurrency(Number.isFinite(count.value) ? count.value : 0)}
        </span>
      </div>
    </div>
  );
};

/** "Cuadrada", "Sobrante $2.00" or "Faltante $1.50". */
export const DifferenceText = ({
  difference,
}: {
  difference: number | null;
}) => {
  const { t } = useTranslation();
  if (difference == null)
    return (
      <span className="text-muted-foreground">
        {t("appCommon.cashRegister.summary.notCounted")}
      </span>
    );
  if (Math.abs(difference) < 0.005)
    return (
      <span className="text-emerald-700 dark:text-emerald-400">
        {t("appCommon.cashRegister.summary.balanced")}
      </span>
    );
  return (
    <span
      className={
        difference > 0
          ? "text-amber-700 dark:text-amber-400"
          : "text-destructive"
      }
    >
      {t(
        difference > 0
          ? "appCommon.cashRegister.summary.over"
          : "appCommon.cashRegister.summary.short",
        { amount: formatCurrency(Math.abs(difference)) },
      )}
    </span>
  );
};
