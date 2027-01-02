import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuthStore } from "@/modules/auth/store/auth.store";
import { useInvalidateOnSyncEvents } from "@/shared/hooks/useInvalidateOnSyncEvents";
import {
  DEFAULT_ALLOW_ORDERS_WITHOUT_STOCK,
  DEFAULT_REQUIRE_CODE_TO_REMOVE_ITEMS,
} from "@/core/restaurant/models/restaurant-settings.model";
import { PosService } from "../services/pos.service";

export const posKeys = {
  menu: (restaurantId?: string) => ["pos", "menu", restaurantId] as const,
  settings: ["pos", "settings"] as const,
};

/**
 * The menu for taking orders, refetched when a product, category, section or
 * stock changes anywhere (the app keeps it in a store fed by sync events).
 */
export const usePosMenu = () => {
  const restaurantId = useAuthStore((state) => state.restaurant?.id);
  useInvalidateOnSyncEvents(
    ["product", "category", "section", "inventory_stock"],
    [posKeys.menu(restaurantId)],
  );
  const query = useQuery({
    queryKey: posKeys.menu(restaurantId),
    queryFn: () => PosService.getMenu(restaurantId!),
    enabled: !!restaurantId,
  });
  const products = useMemo(() => query.data?.products ?? [], [query.data]);
  return { ...query, products };
};

/** The restaurant settings that change how orders are taken. */
export const usePosSettings = () => {
  useInvalidateOnSyncEvents(["settings"], [posKeys.settings]);
  const query = useQuery({
    queryKey: posKeys.settings,
    queryFn: PosService.getSettings,
  });
  return {
    ...query,
    /** With ALLOW_ORDERS_WITHOUT_STOCK off, the server refuses more than the stock left. */
    blocksWithoutStock:
      (query.data?.ALLOW_ORDERS_WITHOUT_STOCK ??
        DEFAULT_ALLOW_ORDERS_WITHOUT_STOCK) === false,
    requireCodeToRemove:
      query.data?.REQUIRE_CODE_TO_REMOVE_ITEMS ??
      DEFAULT_REQUIRE_CODE_TO_REMOVE_ITEMS,
  };
};
