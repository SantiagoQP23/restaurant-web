// From fast-serve-app presentation/cash-sessions/hooks/useCashSessions.ts.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import {
  type CashSessionsFilter,
  CashSessionsService,
} from "../services/cash-sessions.service";
import {
  type CashCountLine,
  type CashRegister,
  isRegisterHolder,
} from "@/core/cash-sessions/models/cash-session.model";
import { Roles, isAdminLevelRole } from "@/core/auth/models/user.model";
import { useAuthStore } from "@/modules/auth/store/auth.store";
import { useWebsocketEventListener } from "@/shared/hooks/useWebsocketEventListener";
import { OrderSocketEvent } from "@/core/orders/enums/socket-events.enum";

export const cashKeys = {
  registers: ["cashRegisters"] as const,
  session: (id: number | null) => ["cashSession", id] as const,
  sessions: (filter: CashSessionsFilter) => ["cashSessions", filter] as const,
};

/** Who can open, close and take cash out of registers. */
export const useCashRoles = () => {
  const user = useAuthStore((state) => state.user);
  const role = user?.role?.name as Roles | undefined;
  const isManager = isAdminLevelRole(role);
  const isCashier = role === Roles.CASHIER;
  return {
    userId: user?.id,
    isManager,
    isCashier,
    canRunRegisters: isManager || isCashier,
  };
};

export const useCashRegisters = (enabled = true) => {
  const query = useQuery({
    queryKey: cashKeys.registers,
    queryFn: () => CashSessionsService.getRegisters(),
    staleTime: 15000,
    enabled,
  });
  return {
    registers: query.data ?? [],
    isLoading: query.isLoading,
    refetch: query.refetch,
  };
};

/**
 * Registers a payment of `paymentMethodId` may go into (plans/apertura-cierre-caja.md,
 * 7–9): with none of the method's registers open, all of them; otherwise
 * only open ones, and a cashier only the ones they run. `null`: the rule
 * doesn't apply (not a cash method with registers).
 */
export const getAllowedRegisters = (
  registers: CashRegister[],
  paymentMethodId: number | undefined,
  userId: string | undefined,
  isCashier: boolean,
) => {
  if (!paymentMethodId) return null;
  const linked = registers.filter((r) =>
    r.paymentMethodIds.includes(paymentMethodId),
  );
  if (linked.length === 0) return null;
  const open = linked.filter((r) => r.session);
  if (open.length === 0) return { linked, allowed: linked, anyOpen: false };
  const allowed = isCashier
    ? open.filter((r) => r.session && isRegisterHolder(r.session, userId))
    : open;
  return { linked, allowed, anyOpen: true };
};

export const useAllowedRegisters = (paymentMethodId: number | undefined) => {
  const { registers, isLoading, refetch } = useCashRegisters(!!paymentMethodId);
  const { userId, isCashier } = useCashRoles();
  const rule = useMemo(
    () => getAllowedRegisters(registers, paymentMethodId, userId, isCashier),
    [registers, paymentMethodId, userId, isCashier],
  );
  return { rule, isLoading, refetch };
};

export const useCashSession = (id: number | null) =>
  useQuery({
    queryKey: cashKeys.session(id),
    queryFn: () => CashSessionsService.getSession(id!),
    enabled: !!id,
    staleTime: 5000,
  });

export const useCashSessionsHistory = (filter: CashSessionsFilter) =>
  useQuery({
    queryKey: cashKeys.sessions(filter),
    queryFn: () => CashSessionsService.getSessions(filter),
    placeholderData: (previous) => previous,
  });

const useInvalidateCash = () => {
  const client = useQueryClient();
  return () => {
    client.invalidateQueries({ queryKey: ["cashRegisters"] });
    client.invalidateQueries({ queryKey: ["cashSession"] });
    client.invalidateQueries({ queryKey: ["cashSessions"] });
  };
};

export const useOpenCashSession = () => {
  const invalidate = useInvalidateCash();
  return useMutation({
    mutationFn: CashSessionsService.open,
    onSettled: invalidate,
  });
};

export const useCloseCashSession = () => {
  const invalidate = useInvalidateCash();
  return useMutation({
    mutationFn: ({
      id,
      ...data
    }: {
      id: number;
      countedAmount?: number;
      countedBreakdown?: CashCountLine[];
      note?: string;
    }) => CashSessionsService.close(id, data),
    onSettled: invalidate,
  });
};

export const useAssignableUsers = (sessionId: number | null) =>
  useQuery({
    queryKey: ["cashSessionAssignable", sessionId],
    queryFn: () => CashSessionsService.getAssignableUsers(sessionId!),
    enabled: !!sessionId,
  });

export const useReassignCashSession = () => {
  const invalidate = useInvalidateCash();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      ...data
    }: {
      id: number;
      toUserId: string;
      countedAmount?: number;
      countedBreakdown?: CashCountLine[];
      note?: string;
    }) => CashSessionsService.reassign(id, data),
    onSettled: () => {
      invalidate();
      client.invalidateQueries({ queryKey: ["cashSessionAssignable"] });
    },
  });
};

export const useWithdrawCash = () => {
  const invalidate = useInvalidateCash();
  const client = useQueryClient();
  return useMutation({
    mutationFn: CashSessionsService.withdraw,
    onSuccess: () => {
      invalidate();
      client.invalidateQueries({ queryKey: ["transactions"] });
    },
  });
};

export const useDepositCash = () => {
  const invalidate = useInvalidateCash();
  const client = useQueryClient();
  return useMutation({
    mutationFn: CashSessionsService.deposit,
    onSuccess: () => {
      invalidate();
      client.invalidateQueries({ queryKey: ["transactions"] });
    },
  });
};

/** Undo a register deposit or withdrawal. */
export const useCancelCashMovement = () => {
  const invalidate = useInvalidateCash();
  const client = useQueryClient();
  return useMutation({
    mutationFn: CashSessionsService.cancelMovement,
    onSuccess: () => {
      invalidate();
      client.invalidateQueries({ queryKey: ["transactions"] });
    },
  });
};

/** Keeps registers fresh when any device opens, closes or moves cash. */
export const useCashSessionsRealtime = () => {
  const invalidate = useInvalidateCash();
  useWebsocketEventListener(OrderSocketEvent.cashSessionUpdated, invalidate);
};
