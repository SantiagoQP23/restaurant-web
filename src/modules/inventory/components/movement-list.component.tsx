import { useTranslation } from "react-i18next";
import dayjs from "dayjs";
import { cn } from "@/shared/lib/utils";
import {
  getMovementCreatorName,
  type InventoryMovement,
} from "../models/inventory-movement.model";
import { formatAmount } from "./inventory-format";

/** "Hoy", "Ayer" or the date, like the app's day headers. */
const dayLabel = (date: string, t: (key: string) => string) => {
  const day = dayjs(date);
  if (day.isSame(dayjs(), "day")) return t("dateRange.today");
  if (day.isSame(dayjs().subtract(1, "day"), "day"))
    return t("inventoryWeb.yesterday");
  return day.format("DD/MM/YYYY");
};

/** Movements grouped by day; each shows what changed, why and who did it. */
export const MovementList = ({
  movements,
  unit,
  showItem,
  limit,
}: {
  movements: InventoryMovement[];
  /** The item's unit when every movement is for the same item. */
  unit?: string;
  showItem?: boolean;
  limit?: number;
}) => {
  const { t } = useTranslation();
  const shown = limit ? movements.slice(0, limit) : movements;
  const groups: { label: string; rows: InventoryMovement[] }[] = [];
  for (const movement of shown) {
    const label = dayLabel(movement.createdAt, t);
    const last = groups[groups.length - 1];
    if (last?.label === label) last.rows.push(movement);
    else groups.push({ label, rows: [movement] });
  }

  return (
    <div className="grid gap-4">
      {groups.map((group) => (
        <div key={group.label} className="grid gap-1">
          <div className="text-xs font-semibold uppercase text-muted-foreground">
            {group.label}
          </div>
          <div className="divide-y rounded-md border">
            {group.rows.map((movement) => {
              // The backend sends some types as absolute amounts; before/after
              // always say which way stock moved.
              const delta =
                Number(movement.quantityAfter) -
                  Number(movement.quantityBefore) || Number(movement.quantity);
              const itemUnit = unit ?? movement.inventoryItem?.unit ?? "";
              const creator = getMovementCreatorName(movement);
              return (
                <div
                  key={movement.id}
                  className="flex items-start gap-3 px-3 py-2 text-sm"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">
                      {showItem && movement.inventoryItem
                        ? `${movement.inventoryItem.name} · `
                        : ""}
                      {t(`inventory.movementTypes.${movement.type}`, {
                        defaultValue: movement.type,
                      })}
                      {movement.reason && (
                        <span className="font-normal text-muted-foreground">
                          {" "}
                          · {t(`inventory.adjust.reasons.${movement.reason}`)}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {dayjs(movement.createdAt).format("HH:mm")}
                      {creator &&
                        ` · ${t("inventory.detail.movementBy", { name: creator })}`}
                      {movement.note && ` · ${movement.note}`}
                    </div>
                  </div>
                  <div className="text-right">
                    <div
                      className={cn(
                        "font-semibold tabular-nums",
                        delta < 0 ? "text-red-700" : "text-emerald-800",
                      )}
                    >
                      {delta > 0 ? "+" : ""}
                      {formatAmount(delta)}{" "}
                      {t(`inventory.units.${itemUnit}`, {
                        count: Math.abs(delta),
                      })}
                    </div>
                    <div className="text-xs text-muted-foreground tabular-nums">
                      {formatAmount(movement.quantityBefore)} →{" "}
                      {formatAmount(movement.quantityAfter)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
};
