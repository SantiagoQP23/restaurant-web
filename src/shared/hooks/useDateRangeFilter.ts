import { useMemo, useState } from "react";
import {
  DateRangeFilter,
  getDateRangeFor,
  type CustomRange,
} from "@/shared/lib/date-range";

interface Stored {
  filter: DateRangeFilter;
  startDate?: string;
  endDate?: string;
}

const read = (key?: string): Stored | null => {
  if (!key) return null;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Stored;
    return Object.values(DateRangeFilter).includes(parsed.filter)
      ? parsed
      : null;
  } catch {
    return null;
  }
};

/**
 * Selected range for a report page ("Hoy" by default). With a storage key
 * the choice survives a reload, like the app's Ingresos tab.
 */
export const useDateRangeFilter = (storageKey?: string) => {
  const [initial] = useState(() => read(storageKey));
  const [filter, setFilterState] = useState<DateRangeFilter>(
    initial?.filter ?? DateRangeFilter.TODAY,
  );
  const [custom, setCustom] = useState<CustomRange | undefined>(() =>
    initial?.filter === DateRangeFilter.CUSTOM &&
    initial.startDate &&
    initial.endDate
      ? {
          startDate: new Date(initial.startDate),
          endDate: new Date(initial.endDate),
        }
      : undefined,
  );

  const persist = (next: DateRangeFilter, range?: CustomRange) => {
    if (!storageKey) return;
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          filter: next,
          startDate: range?.startDate.toISOString(),
          endDate: range?.endDate.toISOString(),
        }),
      );
    } catch {
      // Private mode or full storage: keep it in memory only.
    }
  };

  const setFilter = (next: DateRangeFilter) => {
    setFilterState(next);
    persist(next, custom);
  };

  const applyCustom = (range: CustomRange) => {
    setCustom(range);
    setFilterState(DateRangeFilter.CUSTOM);
    persist(DateRangeFilter.CUSTOM, range);
  };

  const range = useMemo(
    () => getDateRangeFor(filter, custom),
    [filter, custom],
  );

  return { filter, custom, range, setFilter, applyCustom };
};

export type DateRangeFilterState = ReturnType<typeof useDateRangeFilter>;
