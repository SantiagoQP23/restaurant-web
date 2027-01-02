// Adapted from fast-serve-app presentation/cash-sessions/hooks/useCashCount.ts.
import { useState } from "react";
import type { CashCountLine } from "@/core/cash-sessions/models/cash-session.model";
import { parseAmount } from "@/core/orders/utils/bill-payment.util";
import {
  fromCashCountLines,
  getCashCountTotal,
  MAX_CASH_QUANTITY,
  toCashCountLines,
} from "@/core/cash-sessions/utils/cash-count.util";
import { useAuthStore } from "@/modules/auth/store/auth.store";
import {
  cashCountDraftKey,
  type CashCountDraftKind,
  type CashCountMode,
  type CashCountSnapshot,
} from "../store/cash-count-draft.store";

/**
 * Cash typed bill by bill ("count") or as one total ("amount"). Starts from
 * a saved draft, else from a previous count (its bills, else its total).
 */
export const useCashCount = (
  initial:
    | CashCountSnapshot
    | { breakdown?: CashCountLine[] | null; amount?: string }
    | null,
) => {
  const start = (): CashCountSnapshot & { touched: boolean } => {
    if (initial && "mode" in initial) return { ...initial, touched: true };
    const hasBreakdown = !!initial?.breakdown?.length;
    return {
      mode: hasBreakdown || !initial?.amount ? "count" : "amount",
      quantities: fromCashCountLines(initial?.breakdown),
      amount: initial?.amount ?? "",
      touched: false,
    };
  };
  const [state, setState] = useState(start);

  const setMode = (mode: CashCountMode) =>
    setState((s) => ({ ...s, mode, touched: true }));
  const setAmount = (amount: string) =>
    setState((s) => ({ ...s, amount, touched: true }));
  const setQuantity = (value: number, quantity: number) => {
    const n = Number.isFinite(quantity)
      ? Math.min(Math.max(Math.floor(quantity), 0), MAX_CASH_QUANTITY)
      : 0;
    setState((s) => ({
      ...s,
      quantities: { ...s.quantities, [value]: n },
      touched: true,
    }));
  };
  const clear = () =>
    setState({ mode: "count", quantities: {}, amount: "", touched: false });

  const total = getCashCountTotal(state.quantities);
  const value = state.mode === "count" ? total : parseAmount(state.amount);
  const breakdown =
    state.mode === "count" ? toCashCountLines(state.quantities) : undefined;
  const isEmpty =
    state.mode === "count" ? !breakdown?.length : state.amount.trim() === "";
  const snapshot: CashCountSnapshot = {
    mode: state.mode,
    quantities: state.quantities,
    amount: state.amount,
  };

  return {
    ...state,
    setMode,
    setAmount,
    setQuantity,
    clear,
    total,
    value,
    breakdown,
    isEmpty,
    snapshot,
  };
};

export type CashCount = ReturnType<typeof useCashCount>;

/** This user's draft key for one register screen. */
export const useCashCountDraftKey = (
  kind: CashCountDraftKind,
  id: string | number | null | undefined,
) => {
  const userId = useAuthStore((state) => state.user?.id);
  const restaurantId = useAuthStore((state) => state.restaurant?.id);
  return userId && restaurantId && id != null && id !== ""
    ? cashCountDraftKey(restaurantId, userId, kind, id)
    : null;
};
