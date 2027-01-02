import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "@tanstack/react-router";
import dayjs from "dayjs";
import { ArrowLeft, Check, Plus, SkipForward } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Card } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Progress } from "@/shared/components/ui/progress";
import { Skeleton } from "@/shared/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/components/ui/alert-dialog";
import { cn } from "@/shared/lib/utils";
import {
  getCountUserName,
  InventoryCountAnswer,
  InventoryCountItemStatus,
  InventoryCountStatus,
  isCountItemAnswered,
  type InventoryCountItem,
} from "../models/inventory-count.model";
import { useCount, useCountMutations } from "../hooks/useCounts";
import { CountItemsDialog } from "../components/count-items-dialog.component";
import { formatAmount, formatQuantity } from "../components/inventory-format";

const STATUS_VARIANT = {
  [InventoryCountItemStatus.PENDING]: "neutral",
  [InventoryCountItemStatus.MATCHED]: "success",
  [InventoryCountItemStatus.ADJUSTED]: "warning",
  [InventoryCountItemStatus.SKIPPED]: "neutral",
} as const;

/** One line: what the system says, what was counted, and the answer buttons. */
const CountLine = ({
  countId,
  line,
  editable,
}: {
  countId: string;
  line: InventoryCountItem;
  editable: boolean;
}) => {
  const { t } = useTranslation();
  const { answer } = useCountMutations();
  const item = line.inventoryItem;
  const answered = isCountItemAnswered(line);
  // Answered lines keep the stock the system had then; open ones show today's.
  const system = Number(answered ? line.expectedQuantity : item.quantity);
  const [value, setValue] = useState(
    line.countedQuantity != null ? formatAmount(line.countedQuantity) : "",
  );
  const counted = value === "" ? null : Number(value);
  const difference =
    counted === null ? null : Number((counted - system).toFixed(3));
  const busy = answer.isPending && answer.variables?.lineId === line.id;

  const send = (kind: InventoryCountAnswer) =>
    answer.mutate({
      countId,
      lineId: line.id,
      answer: kind,
      ...(kind === InventoryCountAnswer.ADJUST && {
        countedQuantity: counted ?? 0,
      }),
    });

  return (
    <div className="grid items-center gap-3 px-4 py-3 md:grid-cols-[1fr_140px_180px_auto]">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="truncate font-medium">{item.name}</span>
          <Badge variant={STATUS_VARIANT[line.status]} size="sm">
            {t(`inventory.counts.status.${line.status}`)}
          </Badge>
        </div>
        {line.status === InventoryCountItemStatus.ADJUSTED &&
          line.difference != null && (
            <div className="text-xs text-muted-foreground">
              {t("inventory.counts.adjustedBy", {
                difference: `${Number(line.difference) > 0 ? "+" : ""}${formatAmount(line.difference)}`,
                unit: t(`inventory.units.${item.unit}`, {
                  count: Math.abs(Number(line.difference)),
                }),
              })}
            </div>
          )}
      </div>
      <div className="text-sm">
        <div className="text-xs text-muted-foreground">
          {t("inventory.counts.systemSays")}
        </div>
        <div className="tabular-nums">
          {formatQuantity(t, system, item.unit)}
        </div>
      </div>
      {editable ? (
        <form
          className="grid gap-1"
          onSubmit={(event) => {
            event.preventDefault();
            if (counted === null) return;
            send(
              difference === 0
                ? InventoryCountAnswer.MATCH
                : InventoryCountAnswer.ADJUST,
            );
          }}
        >
          <Input
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            value={value}
            placeholder={t("inventory.counts.quantityFound")}
            aria-label={`${t("inventory.counts.quantityFound")} · ${item.name}`}
            onChange={(event) => setValue(event.target.value)}
          />
          {difference !== null && difference !== 0 && (
            <span
              className={cn(
                "text-xs tabular-nums",
                difference < 0 ? "text-red-700" : "text-emerald-800",
              )}
            >
              {t("inventory.counts.difference", {
                difference: `${difference > 0 ? "+" : ""}${formatAmount(difference)}`,
                unit: t(`inventory.units.${item.unit}`, {
                  count: Math.abs(difference),
                }),
              })}
            </span>
          )}
        </form>
      ) : (
        <div className="text-sm">
          <div className="text-xs text-muted-foreground">
            {t("inventory.counts.quantityFound")}
          </div>
          <div className="tabular-nums">
            {line.countedQuantity != null
              ? formatQuantity(t, line.countedQuantity, item.unit)
              : t("inventory.counts.notCounted")}
          </div>
        </div>
      )}
      {editable && (
        <div className="flex gap-1">
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => {
              setValue(formatAmount(system));
              send(InventoryCountAnswer.MATCH);
            }}
          >
            <Check data-icon="inline-start" />
            {t("inventory.counts.correct")}
          </Button>
          <Button
            size="sm"
            disabled={busy || counted === null || difference === 0}
            onClick={() => send(InventoryCountAnswer.ADJUST)}
          >
            {t("inventory.counts.saveQuantity")}
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            disabled={busy}
            aria-label={t("inventory.counts.skip")}
            title={t("inventory.counts.skip")}
            onClick={() => send(InventoryCountAnswer.SKIP)}
          >
            <SkipForward />
          </Button>
        </div>
      )}
    </div>
  );
};

/**
 * A count on one page: every line with the system stock and an input for
 * what was found. Each answer corrects the stock right away, like the app.
 */
export const CountRunPage = () => {
  const { t } = useTranslation();
  const { countId } = useParams({ strict: false }) as { countId: string };
  const { data: count, isLoading } = useCount(countId);
  const { addItems, complete } = useCountMutations();
  const [addOpen, setAddOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);

  const lines = [...(count?.items ?? [])].sort(
    (a, b) => a.position - b.position,
  );
  const done = lines.filter(isCountItemAnswered).length;
  const unanswered = lines.length - done;
  const inProgress = count?.status === InventoryCountStatus.IN_PROGRESS;
  const creator = getCountUserName(count?.createdBy);

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          asChild
          variant="ghost"
          size="icon-sm"
          aria-label={t("inventory.tabs.counts")}
        >
          <Link to="/app/inventory/counts">
            <ArrowLeft />
          </Link>
        </Button>
        <h2 className="text-lg font-semibold">{t("inventory.counts.name")}</h2>
        {count && (
          <Badge variant={inProgress ? "warning" : "neutral"}>
            {t(`inventory.counts.countStatus.${count.status}`)}
          </Badge>
        )}
        <div className="ml-auto flex gap-2">
          {inProgress && (
            <>
              <Button variant="outline" onClick={() => setAddOpen(true)}>
                <Plus data-icon="inline-start" />
                {t("inventory.counts.addProducts")}
              </Button>
              <Button
                disabled={complete.isPending}
                onClick={() =>
                  unanswered > 0
                    ? setFinishOpen(true)
                    : complete.mutate(countId)
                }
              >
                {t("inventory.counts.finish")}
              </Button>
            </>
          )}
        </div>
      </div>

      {isLoading || !count ? (
        <Skeleton className="h-48 w-full" />
      ) : (
        <>
          <Card className="gap-2 p-4">
            <div className="flex flex-wrap justify-between gap-2 text-sm text-muted-foreground">
              <span>
                {[
                  dayjs(count.createdAt).format("DD/MM/YYYY HH:mm"),
                  creator && t("inventory.counts.startedBy", { name: creator }),
                  count.completedAt &&
                    `${t("inventory.activity.finished")} ${dayjs(count.completedAt).format("DD/MM HH:mm")}`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
              <span>
                {t("inventory.counts.reviewed")}: {done}/{lines.length}
              </span>
            </div>
            <Progress value={lines.length ? (done / lines.length) * 100 : 0} />
            {inProgress && (
              <p className="text-xs text-muted-foreground">
                {t("inventoryWeb.countHint")}
              </p>
            )}
          </Card>
          <div className="divide-y rounded-md border">
            {lines.map((line) => (
              <CountLine
                key={`${line.id}-${line.status}-${line.countedQuantity}`}
                countId={count.id}
                line={line}
                editable={inProgress}
              />
            ))}
          </div>
        </>
      )}

      <CountItemsDialog
        open={addOpen}
        title={t("inventory.counts.addProducts")}
        confirmLabel={(n) => t("inventory.counts.addSelected", { count: n })}
        exclude={new Set(lines.map((line) => line.inventoryItem.id))}
        pending={addItems.isPending}
        onOpenChange={setAddOpen}
        onConfirm={(ids) =>
          addItems.mutate(
            { countId, itemIds: ids },
            { onSuccess: () => setAddOpen(false) },
          )
        }
      />
      <AlertDialog open={finishOpen} onOpenChange={setFinishOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("inventory.counts.finishTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("inventory.counts.finishMessage", { count: unanswered })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("inventory.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={() => complete.mutate(countId)}>
              {t("inventory.counts.finish")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
