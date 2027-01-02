import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/shared/components/ui/button";
import { Chip } from "@/shared/components/ui/chip";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Switch } from "@/shared/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { formatCurrency } from "@/shared/lib/utils";
import {
  getApiError,
  getErrorMessage,
} from "@/shared/lib/errors/get-error-message";
import type {
  CashCountLine,
  CashRegister,
  CashSessionDetail,
} from "@/core/cash-sessions/models/cash-session.model";
import { registerHolder } from "@/core/cash-sessions/models/cash-session.model";
import {
  isSameAmount,
  parseAmount,
} from "@/core/orders/utils/bill-payment.util";
import {
  useAssignableUsers,
  useCashRoles,
  useCloseCashSession,
  useDepositCash,
  useOpenCashSession,
  useReassignCashSession,
  useWithdrawCash,
} from "../hooks/useCashSessions";
import { useCashCount, useCashCountDraftKey } from "../hooks/useCashCount";
import {
  useCashCountDraftStore,
  type CashCountResult,
} from "../store/cash-count-draft.store";
import { CashCounter, DifferenceText } from "./cash-counter.component";

const NOTE_REQUIRED = "FINANCIAL_CASH_SESSION_NOTE_REQUIRED";
const personName = (
  user?: {
    username?: string;
    person?: { firstName?: string; lastName?: string } | null;
  } | null,
) =>
  user
    ? [user.person?.firstName, user.person?.lastName]
        .filter(Boolean)
        .join(" ") ||
      user.username ||
      ""
    : "";

const NoteField = ({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) => {
  const { t } = useTranslation();
  return (
    <div className="grid gap-2">
      <Label htmlFor="cash-note">
        {t("appCommon.cashRegister.summary.note")}
      </Label>
      <textarea
        id="cash-note"
        autoFocus
        rows={3}
        className="rounded-md border bg-transparent px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        placeholder={t("appCommon.cashRegister.close.notePlaceholder")}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
};

const ResultCard = ({ result }: { result: CashCountResult }) => {
  const { t } = useTranslation();
  return (
    <div className="grid gap-1 rounded-md border px-3 py-2 text-sm">
      <div className="flex justify-between">
        <span className="text-muted-foreground">
          {t("appCommon.cashRegister.summary.expected")}
        </span>
        <span className="tabular-nums">
          {result.expectedAmount != null
            ? formatCurrency(result.expectedAmount)
            : "—"}
        </span>
      </div>
      <div className="flex justify-between">
        <span className="text-muted-foreground">
          {t("appCommon.cashRegister.summary.counted")}
        </span>
        <span className="tabular-nums">
          {result.countedAmount != null
            ? formatCurrency(result.countedAmount)
            : "—"}
        </span>
      </div>
      <div className="flex justify-between font-medium">
        <span>{t("appCommon.cashRegister.summary.difference")}</span>
        <DifferenceText difference={result.difference} />
      </div>
    </div>
  );
};

/** Saved draft line with "Empezar de nuevo". */
const DraftBanner = ({
  savedAt,
  onStartOver,
}: {
  savedAt: string;
  onStartOver: () => void;
}) => {
  const { t } = useTranslation();
  return (
    <div className="flex items-center justify-between gap-2 rounded-md bg-accent px-3 py-2 text-sm">
      <span>
        {t("appCommon.cashRegister.draft.savedAt", {
          time: new Date(savedAt).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        })}
      </span>
      <Button
        variant="link"
        size="xs"
        className="h-auto px-0"
        onClick={onStartOver}
      >
        {t("appCommon.cashRegister.draft.startOver")}
      </Button>
    </div>
  );
};

/* ───────────────────────── Abrir caja ───────────────────────── */

const OpenForm = ({
  register,
  onDone,
}: {
  register: CashRegister;
  onDone: () => void;
}) => {
  const { t } = useTranslation();
  const open = useOpenCashSession();
  const key = useCashCountDraftKey("open", register.account.id);
  const saved = useState(() =>
    key ? useCashCountDraftStore.getState().drafts[key] : undefined,
  )[0];
  const [savedAt] = useState(saved?.savedAt ?? null);
  const count = useCashCount(
    saved?.count ?? {
      breakdown: register.lastCountedBreakdown,
      amount:
        register.lastCountedAmount != null
          ? String(register.lastCountedAmount)
          : undefined,
    },
  );
  const snapshot = JSON.stringify(count.snapshot);
  useEffect(() => {
    if (key && count.touched)
      useCashCountDraftStore.getState().save(key, {
        count: JSON.parse(snapshot),
        step: "count",
        result: null,
        note: "",
      });
  }, [key, count.touched, snapshot]);

  const last = register.lastCountedAmount;
  const diff =
    last != null && Number.isFinite(count.value) ? count.value - last : 0;
  const valid = Number.isFinite(count.value) && count.value >= 0;

  const submit = () =>
    open.mutate(
      {
        accountId: register.account.id,
        openingAmount: count.value,
        ...(count.breakdown?.length && { openingBreakdown: count.breakdown }),
      },
      {
        onSuccess: () => {
          if (key) useCashCountDraftStore.getState().discard(key);
          toast.success(
            t("appCommon.cashRegister.opened", {
              register: register.account.name,
            }),
          );
          onDone();
        },
        onError: (error) => toast.error(getErrorMessage(error)),
      },
    );

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t("appCommon.cashRegister.openRegister")}</DialogTitle>
        <DialogDescription>
          {register.account.name} · {t("appCommon.cashRegister.openAmountHint")}
        </DialogDescription>
      </DialogHeader>
      {savedAt && (
        <DraftBanner
          savedAt={savedAt}
          onStartOver={() => {
            if (key) useCashCountDraftStore.getState().discard(key);
            count.clear();
          }}
        />
      )}
      <CashCounter count={count} autoFocus />
      {last != null && (
        <p className="text-sm text-muted-foreground">
          {t("appCommon.cashRegister.lastCount", {
            amount: formatCurrency(last),
          })}
          {!isSameAmount(diff, 0) && valid && (
            <>
              {" · "}
              {t(
                diff < 0
                  ? "appCommon.cashRegister.openedLess"
                  : "appCommon.cashRegister.openedMore",
                {
                  amount: formatCurrency(Math.abs(diff)),
                },
              )}
            </>
          )}
        </p>
      )}
      <DialogFooter>
        <Button variant="outline" onClick={onDone}>
          {t("appCommon.actions.cancel")}
        </Button>
        <Button disabled={!valid || open.isPending} onClick={submit}>
          {t("appCommon.cashRegister.openRegister")} ·{" "}
          {formatCurrency(valid ? count.value : 0)}
        </Button>
      </DialogFooter>
    </>
  );
};

export const OpenRegisterDialog = ({
  register,
  onClose,
}: {
  register: CashRegister | null;
  onClose: () => void;
}) => (
  <Dialog open={!!register} onOpenChange={(o) => !o && onClose()}>
    <DialogContent className="sm:max-w-xl">
      {register && <OpenForm register={register} onDone={onClose} />}
    </DialogContent>
  </Dialog>
);

/* ───────────────────────── Cerrar caja ───────────────────────── */

const CloseForm = ({
  session,
  onDone,
}: {
  session: CashSessionDetail;
  onDone: () => void;
}) => {
  const { t } = useTranslation();
  const { isManager } = useCashRoles();
  const close = useCloseCashSession();
  const key = useCashCountDraftKey("close", session.id);
  const saved = useState(() =>
    key ? useCashCountDraftStore.getState().drafts[key] : undefined,
  )[0];
  const [savedAt] = useState(saved?.savedAt ?? null);
  const count = useCashCount(saved?.count ?? null);
  const snapshot = JSON.stringify(count.snapshot);
  const [step, setStep] = useState<"count" | "note" | "done">(
    saved?.step ?? "count",
  );
  const [result, setResult] = useState<CashCountResult | null>(
    saved?.result ?? null,
  );
  const [note, setNote] = useState(saved?.note ?? "");
  const [skipCount, setSkipCount] = useState(false);

  useEffect(() => {
    if (!key || step === "done") return;
    if (step === "count" && !count.touched) return;
    useCashCountDraftStore.getState().save(key, {
      count: JSON.parse(snapshot),
      step,
      result: step === "note" ? result : null,
      note: step === "note" ? note : "",
    });
  }, [key, step, count.touched, snapshot, result, note]);

  const submit = (data: {
    countedAmount?: number;
    countedBreakdown?: CashCountLine[];
    note?: string;
  }) =>
    close.mutate(
      { id: session.id, ...data },
      {
        onSuccess: (closed) => {
          if (key) useCashCountDraftStore.getState().discard(key);
          toast.success(t("appCommon.cashRegister.close.done"));
          setResult({
            expectedAmount: closed.expectedAmount,
            countedAmount: closed.countedAmount,
            difference: closed.difference,
          });
          setStep("done");
        },
        onError: (error) => {
          const apiError = getApiError(error);
          if (apiError.code === NOTE_REQUIRED && apiError.details) {
            setResult(apiError.details as unknown as CashCountResult);
            setStep("note");
            return;
          }
          toast.error(getErrorMessage(error));
        },
      },
    );

  const pending = session.summary.pendingCount;
  const liveExpected = isManager ? session.summary.expectedAmount : null;
  const valid =
    Number.isFinite(count.value) && count.value >= 0 && !count.isEmpty;

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {step === "note"
            ? t("appCommon.cashRegister.close.noteTitle")
            : t("appCommon.cashRegister.closeRegister")}
        </DialogTitle>
        <DialogDescription>
          {session.account.name} ·{" "}
          {step === "note"
            ? t("appCommon.cashRegister.close.noteHint")
            : t("appCommon.cashRegister.close.countHint")}
        </DialogDescription>
      </DialogHeader>
      {savedAt && step !== "done" && (
        <DraftBanner
          savedAt={savedAt}
          onStartOver={() => {
            if (key) useCashCountDraftStore.getState().discard(key);
            count.clear();
            setStep("count");
            setResult(null);
            setNote("");
          }}
        />
      )}
      {step === "count" && (
        <>
          {pending > 0 && (
            <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
              {t("appCommon.cashRegister.close.pendingWarning", {
                count: pending,
              })}
            </p>
          )}
          <CashCounter count={count} autoFocus />
          {liveExpected != null && (
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">
                {t("appCommon.cashRegister.summary.expected")}
              </span>
              <span className="tabular-nums">
                {formatCurrency(liveExpected)}
              </span>
            </div>
          )}
        </>
      )}
      {(step === "note" || step === "done") && result && (
        <ResultCard result={result} />
      )}
      {step === "note" && <NoteField value={note} onChange={setNote} />}
      <DialogFooter>
        {step === "done" ? (
          <Button onClick={onDone}>{t("appCommon.actions.close")}</Button>
        ) : (
          <>
            {step === "count" && isManager && (
              <Button
                variant="ghost"
                className="mr-auto"
                disabled={close.isPending}
                onClick={() => setSkipCount(true)}
              >
                {t("appCommon.cashRegister.close.closeWithoutCount")}
              </Button>
            )}
            <Button variant="outline" onClick={onDone}>
              {t("appCommon.actions.cancel")}
            </Button>
            {step === "count" ? (
              <Button
                disabled={!valid || close.isPending}
                onClick={() =>
                  submit({
                    countedAmount: count.value,
                    countedBreakdown: count.breakdown,
                  })
                }
              >
                {t("appCommon.cashRegister.close.confirmCount")}
              </Button>
            ) : (
              <Button
                disabled={!note.trim() || close.isPending}
                onClick={() =>
                  submit({
                    countedAmount: result?.countedAmount ?? count.value,
                    countedBreakdown: count.breakdown,
                    note: note.trim(),
                  })
                }
              >
                {t("appCommon.cashRegister.close.closeWithNote")}
              </Button>
            )}
          </>
        )}
      </DialogFooter>
      <Dialog open={skipCount} onOpenChange={setSkipCount}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {t("appCommon.cashRegister.close.closeWithoutCount")}
            </DialogTitle>
            <DialogDescription>
              {t("appCommon.cashRegister.close.closeWithoutCountMessage")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSkipCount(false)}>
              {t("appCommon.actions.cancel")}
            </Button>
            <Button
              disabled={close.isPending}
              onClick={() => {
                setSkipCount(false);
                submit({});
              }}
            >
              {t("appCommon.cashRegister.closeRegister")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export const CloseSessionDialog = ({
  session,
  open,
  onClose,
}: {
  session: CashSessionDetail;
  open: boolean;
  onClose: () => void;
}) => (
  <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
    <DialogContent className="sm:max-w-xl">
      {open && <CloseForm session={session} onDone={onClose} />}
    </DialogContent>
  </Dialog>
);

/* ───────────────────────── Reasignar ───────────────────────── */

const ReassignForm = ({
  session,
  onDone,
}: {
  session: CashSessionDetail;
  onDone: () => void;
}) => {
  const { t } = useTranslation();
  const users = useAssignableUsers(session.id);
  const reassign = useReassignCashSession();
  const key = useCashCountDraftKey("reassign", session.id);
  const saved = useState(() =>
    key ? useCashCountDraftStore.getState().drafts[key] : undefined,
  )[0];
  const count = useCashCount(saved?.count ?? null);
  const snapshot = JSON.stringify(count.snapshot);
  const [toUserId, setToUserId] = useState<string>(
    typeof saved?.extra?.toUserId === "string" ? saved.extra.toUserId : "",
  );
  const [counting, setCounting] = useState(
    saved ? saved.extra?.counting !== false : false,
  );
  const [step, setStep] = useState<"count" | "note">(saved?.step ?? "count");
  const [result, setResult] = useState<CashCountResult | null>(
    saved?.result ?? null,
  );
  const [note, setNote] = useState(saved?.note ?? "");

  useEffect(() => {
    if (!key || (!count.touched && !toUserId)) return;
    useCashCountDraftStore.getState().save(key, {
      count: JSON.parse(snapshot),
      step,
      result: step === "note" ? result : null,
      note: step === "note" ? note : "",
      extra: { toUserId, counting },
    });
  }, [key, step, count.touched, snapshot, result, note, toUserId, counting]);

  const holder = registerHolder(session);
  const target = (users.data ?? []).find((u) => u.id === toUserId);
  const targetName = personName(target);
  const valid =
    !!toUserId &&
    (!counting || (Number.isFinite(count.value) && !count.isEmpty));

  const submit = (withNote?: string) =>
    reassign.mutate(
      {
        id: session.id,
        toUserId,
        ...(counting && {
          countedAmount: result?.countedAmount ?? count.value,
          countedBreakdown: count.breakdown,
        }),
        ...(withNote && { note: withNote }),
      },
      {
        onSuccess: () => {
          if (key) useCashCountDraftStore.getState().discard(key);
          toast.success(
            t("appCommon.cashRegister.reassign.done", { name: targetName }),
          );
          onDone();
        },
        onError: (error) => {
          const apiError = getApiError(error);
          if (apiError.code === NOTE_REQUIRED && apiError.details) {
            setResult(apiError.details as unknown as CashCountResult);
            setStep("note");
            return;
          }
          toast.error(getErrorMessage(error));
        },
      },
    );

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t("appCommon.cashRegister.reassign.title")}</DialogTitle>
        <DialogDescription>
          {step === "note"
            ? t("appCommon.cashRegister.reassign.noteHint")
            : t("appCommon.cashRegister.reassign.hint", {
                name:
                  personName(holder) ||
                  t("appCommon.cashRegister.reassign.noHolder"),
              })}
        </DialogDescription>
      </DialogHeader>
      {step === "count" ? (
        <>
          {users.data && users.data.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("appCommon.cashRegister.reassign.nobody")}
            </p>
          ) : (
            <Select value={toUserId || undefined} onValueChange={setToUserId}>
              <SelectTrigger
                className="w-full"
                aria-label={t("appCommon.cashRegister.reassign.pickSomeone")}
              >
                <SelectValue
                  placeholder={t("appCommon.cashRegister.reassign.pickSomeone")}
                />
              </SelectTrigger>
              <SelectContent>
                {(users.data ?? []).map((user) => (
                  <SelectItem key={user.id} value={user.id}>
                    {personName(user)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <label className="flex items-center justify-between gap-3 text-sm">
            <span>
              <span className="font-medium">
                {t("appCommon.cashRegister.reassign.countFirst")}
              </span>
              <span className="block text-muted-foreground">
                {t("appCommon.cashRegister.reassign.countFirstHint")}
              </span>
            </span>
            <Switch checked={counting} onCheckedChange={setCounting} />
          </label>
          {counting && <CashCounter count={count} />}
        </>
      ) : (
        <>
          {result && <ResultCard result={result} />}
          <NoteField value={note} onChange={setNote} />
        </>
      )}
      <DialogFooter>
        <Button variant="outline" onClick={onDone}>
          {t("appCommon.actions.cancel")}
        </Button>
        <Button
          disabled={
            (step === "note" ? !note.trim() : !valid) || reassign.isPending
          }
          onClick={() => submit(step === "note" ? note.trim() : undefined)}
        >
          {targetName
            ? t("appCommon.cashRegister.reassign.submit", { name: targetName })
            : t("appCommon.cashRegister.reassign.continue")}
        </Button>
      </DialogFooter>
    </>
  );
};

export const ReassignDialog = ({
  session,
  open,
  onClose,
}: {
  session: CashSessionDetail;
  open: boolean;
  onClose: () => void;
}) => (
  <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
    <DialogContent className="sm:max-w-xl">
      {open && <ReassignForm session={session} onDone={onClose} />}
    </DialogContent>
  </Dialog>
);

/* ─────────────────── Agregar / retirar efectivo ─────────────────── */

const REASONS = {
  deposit: ["change", "owner", "safe"],
  withdraw: ["safe", "bank", "owner"],
} as const;

const MovementForm = ({
  kind,
  accountId,
  onDone,
}: {
  kind: "deposit" | "withdraw";
  accountId: number;
  onDone: () => void;
}) => {
  const { t } = useTranslation();
  const { isManager } = useCashRoles();
  const withdraw = useWithdrawCash();
  const deposit = useDepositCash();
  const mutation = kind === "deposit" ? deposit : withdraw;
  const [amountText, setAmountText] = useState("");
  const [reason, setReason] = useState("");
  const amount = parseAmount(amountText);
  const base = `appCommon.cashRegister.${kind}`;
  const valid = amount > 0 && reason.trim().length > 0;

  const submit = () =>
    mutation.mutate(
      { accountId, amount, reason: reason.trim() },
      {
        onSuccess: () => {
          toast.success(
            t(
              kind === "deposit"
                ? "appCommon.cashRegister.deposit.done"
                : isManager
                  ? "appCommon.cashRegister.withdraw.done"
                  : "appCommon.cashRegister.withdraw.requested",
            ),
          );
          onDone();
        },
        onError: (error) => toast.error(getErrorMessage(error)),
      },
    );

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (valid) submit();
      }}
    >
      <DialogHeader>
        <DialogTitle>{t(`${base}.title`)}</DialogTitle>
        {kind === "withdraw" && !isManager && (
          <DialogDescription>
            {t("appCommon.cashRegister.withdraw.needsApproval")}
          </DialogDescription>
        )}
      </DialogHeader>
      <div className="grid gap-2">
        <Label htmlFor="cash-amount">{t(`${base}.amount`)}</Label>
        <Input
          id="cash-amount"
          autoFocus
          inputMode="decimal"
          placeholder="0.00"
          value={amountText}
          onChange={(event) => setAmountText(event.target.value)}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="cash-reason">{t(`${base}.reason`)}</Label>
        <div className="flex flex-wrap gap-2">
          {REASONS[kind].map((key) => {
            const label = t(`${base}.reasons.${key}`);
            return (
              <Chip
                key={key}
                selected={reason === label}
                onClick={() => setReason(label)}
              >
                {label}
              </Chip>
            );
          })}
        </div>
        <Input
          id="cash-reason"
          placeholder={t(`${base}.reasonPlaceholder`)}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          {t("appCommon.actions.cancel")}
        </Button>
        <Button type="submit" disabled={!valid || mutation.isPending}>
          {t(`${base}.submit`, {
            amount: formatCurrency(amount > 0 ? amount : 0),
          })}
        </Button>
      </DialogFooter>
    </form>
  );
};

export const CashMovementDialog = ({
  kind,
  accountId,
  onClose,
}: {
  kind: "deposit" | "withdraw" | null;
  accountId: number;
  onClose: () => void;
}) => (
  <Dialog open={!!kind} onOpenChange={(o) => !o && onClose()}>
    <DialogContent className="sm:max-w-md">
      {kind && (
        <MovementForm kind={kind} accountId={accountId} onDone={onClose} />
      )}
    </DialogContent>
  </Dialog>
);
