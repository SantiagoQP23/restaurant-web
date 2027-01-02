import { useContext } from "react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { SocketContext } from "@/shared/context/SocketContext";
import { useIsAdmin } from "@/modules/auth/hooks/useIsAdmin";
import { usePosSettings } from "@/modules/pos/hooks/usePosMenu";
import type { SocketErrorResponse } from "@/shared/lib/errors/socket-error-message";
import {
  useAuthorizationCodeStore,
  type AuthorizationResult,
} from "./authorization.store";

/** Sends the action; `code` is undefined when no code is needed. */
export type AuthorizedAction = (code?: string) => Promise<AuthorizationResult>;

/**
 * "Pedir código para quitar productos" (from the app's
 * useRemovalAuthorization): who isn't owner/admin needs an owner/admin code
 * to delete items, lower quantities, replace items or cancel the order, and
 * can't change prices.
 */
export const useRemovalAuthorization = () => {
  const { t } = useTranslation();
  const { online } = useContext(SocketContext);
  const { requireCodeToRemove } = usePosSettings();
  const isAdmin = useIsAdmin();
  const openDialog = useAuthorizationCodeStore((state) => state.open);
  const needsCode = requireCodeToRemove && !isAdmin;

  /**
   * Runs `run` right away when no code is needed. Otherwise asks for the
   * code first. If the server asks for a code the page didn't know about
   * (settings not loaded yet), the dialog opens then.
   */
  const authorize = async (summary: string, run: AuthorizedAction) => {
    if (needsCode) {
      if (!online) {
        toast.error(t("orders.authorization.needsConnection"));
        return;
      }
      openDialog({ summary, submit: (code) => run(code) });
      return;
    }
    const result = await run(undefined);
    if (!result.ok && result.code === "ORDER_AUTH_CODE_REQUIRED") {
      openDialog({ summary, submit: (code) => run(code) });
    }
  };

  return { needsCode, canChangePrice: !needsCode, isAdmin, authorize };
};

type Mutate<TVariables, TResp> = (
  data: TVariables,
  options?: {
    onSuccess?: (resp: TResp) => void;
    onError?: (resp: SocketErrorResponse) => void;
  },
) => unknown;

/**
 * Wraps an emitter's `mutate` as an AuthorizedAction: `build` makes the
 * payload with the code, `onSuccess` runs on success.
 */
export const emitterAction =
  <TVariables, TResp>(
    mutate: Mutate<TVariables, TResp>,
    build: (code?: string) => TVariables,
    onSuccess?: (resp: TResp) => void,
  ): AuthorizedAction =>
  (code) =>
    new Promise<AuthorizationResult>((resolve) => {
      void mutate(build(code), {
        onSuccess: (resp) => {
          onSuccess?.(resp);
          resolve({ ok: true });
        },
        onError: (resp) =>
          resolve({ ok: false, code: resp?.code, msg: resp?.msg }),
      });
    });
