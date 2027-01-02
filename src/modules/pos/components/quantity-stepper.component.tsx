import { Minus, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/lib/utils";

/** `− n +` with limits, like the app's QuantityStepper. */
export const QuantityStepper = ({
  value,
  min = 1,
  max = 99,
  onChange,
  incrementDisabled,
  size = "sm",
  label,
}: {
  value: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
  incrementDisabled?: boolean;
  size?: "sm" | "xs";
  label?: string;
}) => {
  const { t } = useTranslation();
  const icon = size === "xs" ? "icon-xs" : "icon-sm";
  return (
    <div className="flex items-center gap-1" role="group" aria-label={label}>
      <Button
        type="button"
        variant="outline"
        size={icon}
        disabled={value <= min}
        aria-label={t("menu.product.decrease")}
        onClick={() => onChange(value - 1)}
      >
        <Minus />
      </Button>
      <span
        className={cn(
          "min-w-7 text-center tabular-nums",
          size === "sm" && "font-medium",
        )}
      >
        {value}
      </span>
      <Button
        type="button"
        variant="outline"
        size={icon}
        disabled={value >= max || incrementDisabled}
        aria-label={t("menu.product.increase")}
        onClick={() => onChange(value + 1)}
      >
        <Plus />
      </Button>
    </div>
  );
};
