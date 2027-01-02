import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { KeyRound } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { socketErrorMessage } from "@/shared/lib/errors/socket-error-message";
import { AUTHORIZATION_CODE_LENGTH } from "@/core/orders/authorization/authorization-code.model";
import {
  useAuthorizationCodeStore,
  type AuthorizationRequest,
} from "./authorization.store";

const CodeForm = ({
  request,
  onDone,
}: {
  request: AuthorizationRequest;
  onDone: () => void;
}) => {
  const { t } = useTranslation();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (code.length !== AUTHORIZATION_CODE_LENGTH || sending) return;
    setSending(true);
    setError(null);
    const result = await request.submit(code);
    setSending(false);
    if (result.ok) return onDone();
    setError(
      socketErrorMessage(
        { ok: false, msg: result.msg ?? "", code: result.code },
        result.msg,
      ),
    );
  };

  return (
    <form onSubmit={submit} className="grid gap-4">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <KeyRound className="size-4" />
          {t("orders.authorization.sheetTitle")}
        </DialogTitle>
        <DialogDescription>{request.summary}</DialogDescription>
      </DialogHeader>
      <div className="grid gap-2">
        <Label htmlFor="authorization-code">
          {t("orders.authorization.codeLabel")}
        </Label>
        <Input
          id="authorization-code"
          autoFocus
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={AUTHORIZATION_CODE_LENGTH}
          className="text-center font-mono text-2xl tracking-[0.5em]"
          value={code}
          aria-invalid={!!error}
          onChange={(event) =>
            setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
          }
        />
        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">
            {t("orders.authorization.sheetHint")}
          </p>
        )}
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          {t("appCommon.actions.cancel")}
        </Button>
        <Button
          type="submit"
          disabled={code.length !== AUTHORIZATION_CODE_LENGTH || sending}
        >
          {t("orders.authorization.confirm")}
        </Button>
      </DialogFooter>
    </form>
  );
};

/** The one owner/admin code dialog; mount it once on pages that remove items. */
export const AuthorizationCodeDialog = () => {
  const request = useAuthorizationCodeStore((state) => state.request);
  const close = useAuthorizationCodeStore((state) => state.close);
  return (
    <Dialog open={!!request} onOpenChange={(open) => !open && close()}>
      <DialogContent className="sm:max-w-sm">
        {request && (
          <CodeForm key={request.summary} request={request} onDone={close} />
        )}
      </DialogContent>
    </Dialog>
  );
};
