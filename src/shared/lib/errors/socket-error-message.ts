import i18n from "@/app/i18n/i18n.config";

/** A socket answer that failed: `code` and `details` come from newer servers. */
export interface SocketErrorResponse {
  ok: boolean;
  msg: string;
  code?: string;
  details?: Record<string, unknown>;
}

/**
 * Message for a failed socket answer: the translation of its error code
 * (like getErrorMessage for HTTP), else the screen's fallback, else the
 * server's text.
 */
export const socketErrorMessage = (
  resp: SocketErrorResponse,
  fallback?: string,
) =>
  resp.code && i18n.exists(`errors.${resp.code}`)
    ? i18n.t(`errors.${resp.code}`, resp.details ?? {})
    : (fallback ?? resp.msg ?? i18n.t("errors.UNKNOWN_ERROR"));
