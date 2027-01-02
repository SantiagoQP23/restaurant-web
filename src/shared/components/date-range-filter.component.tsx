import { useState } from "react";
import dayjs from "dayjs";
import { useTranslation } from "react-i18next";
import { CalendarDays } from "lucide-react";
import { Chip } from "@/shared/components/ui/chip";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/shared/components/ui/popover";
import { DateRangeFilter } from "@/shared/lib/date-range";
import type { DateRangeFilterState } from "@/shared/hooks/useDateRangeFilter";

const FORMAT = "DD/MM/YYYY";

/** Hoy, Esta semana, Este mes, Este año, Personalizado: the app's date chips. */
export const DateRangeFilterBar = ({
  state,
}: {
  state: DateRangeFilterState;
}) => {
  const { t } = useTranslation();
  const { filter, custom, setFilter, applyCustom } = state;
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState(
    dayjs(custom?.startDate).format("YYYY-MM-DD"),
  );
  const [end, setEnd] = useState(dayjs(custom?.endDate).format("YYYY-MM-DD"));

  const chips = [
    { value: DateRangeFilter.TODAY, label: t("dateRange.today") },
    { value: DateRangeFilter.WEEK_TO_DATE, label: t("dateRange.weekToDate") },
    { value: DateRangeFilter.MONTH_TO_DATE, label: t("dateRange.monthToDate") },
    { value: DateRangeFilter.YEAR_TO_DATE, label: t("dateRange.yearToDate") },
  ];

  const customLabel =
    filter === DateRangeFilter.CUSTOM && custom
      ? dayjs(custom.startDate).isSame(custom.endDate, "day")
        ? dayjs(custom.startDate).format(FORMAT)
        : `${dayjs(custom.startDate).format(FORMAT)} – ${dayjs(custom.endDate).format(FORMAT)}`
      : t("dateRange.custom");

  const invalid = !start || !end || dayjs(end).isBefore(dayjs(start), "day");

  const apply = () => {
    if (invalid) return;
    applyCustom({
      startDate: dayjs(start).toDate(),
      endDate: dayjs(end).toDate(),
    });
    setOpen(false);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {chips.map((chip) => (
        <Chip
          key={chip.value}
          selected={filter === chip.value}
          onClick={() => setFilter(chip.value)}
        >
          {chip.label}
        </Chip>
      ))}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Chip
            selected={filter === DateRangeFilter.CUSTOM}
            icon={
              filter === DateRangeFilter.CUSTOM ? undefined : <CalendarDays />
            }
          >
            {customLabel}
          </Chip>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-72">
          <form
            className="grid gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              apply();
            }}
          >
            <div className="grid gap-1.5">
              <Label htmlFor="range-start">{t("dateRange.startDate")}</Label>
              <Input
                id="range-start"
                type="date"
                value={start}
                max={end || undefined}
                onChange={(event) => setStart(event.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="range-end">{t("dateRange.endDate")}</Label>
              <Input
                id="range-end"
                type="date"
                value={end}
                min={start || undefined}
                onChange={(event) => setEnd(event.target.value)}
              />
            </div>
            <Button type="submit" disabled={invalid}>
              {t("dateRange.apply")}
            </Button>
          </form>
        </PopoverContent>
      </Popover>
    </div>
  );
};
