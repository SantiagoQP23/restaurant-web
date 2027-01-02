import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Search } from "lucide-react";
import { Input } from "@/shared/components/ui/input";
import { Skeleton } from "@/shared/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { useRecentMovements } from "../hooks/useInventory";
import { InventoryMovementType } from "../models/inventory-movement.model";
import { MovementList } from "../components/movement-list.component";

const ALL = "all";

/** Movimientos: the restaurant's latest stock changes, by day. */
export const InventoryMovementsPage = () => {
  const { t } = useTranslation();
  const { data, isLoading } = useRecentMovements();
  const [search, setSearch] = useState("");
  const [type, setType] = useState(ALL);

  const types = useMemo(
    () =>
      // Old order types share a label with the new ones: list each label once.
      Object.values(InventoryMovementType).filter(
        (value) =>
          value !== InventoryMovementType.ORDER_DELIVERED &&
          value !== InventoryMovementType.ORDER_DELIVERY_REVERSED,
      ),
    [],
  );

  const movements = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (data ?? []).filter((movement) => {
      if (type !== ALL) {
        const same =
          movement.type === type ||
          (type === InventoryMovementType.ORDER_CREATED &&
            movement.type === InventoryMovementType.ORDER_DELIVERED) ||
          (type === InventoryMovementType.ORDER_CREATED_REVERSED &&
            movement.type === InventoryMovementType.ORDER_DELIVERY_REVERSED);
        if (!same) return false;
      }
      return (
        !query || movement.inventoryItem?.name.toLowerCase().includes(query)
      );
    });
  }, [data, search, type]);

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            value={search}
            placeholder={t("inventory.searchPlaceholder")}
            aria-label={t("inventory.searchPlaceholder")}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <Select value={type} onValueChange={setType}>
          <SelectTrigger
            className="w-56"
            aria-label={t("inventoryWeb.movementType")}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>
              {t("inventoryWeb.allMovements")}
            </SelectItem>
            {types.map((value) => (
              <SelectItem key={value} value={value}>
                {t(`inventory.movementTypes.${value}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <p className="text-sm text-muted-foreground">
        {t("inventoryWeb.latestMovements")}
      </p>
      {isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : movements.length === 0 ? (
        <p className="rounded-md border p-6 text-center text-sm text-muted-foreground">
          {t("inventory.detail.noMovements")}
        </p>
      ) : (
        <MovementList movements={movements} showItem />
      )}
    </div>
  );
};
