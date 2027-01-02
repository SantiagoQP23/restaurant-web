import type { LucideIcon } from "lucide-react";
import { Card } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";

/** One number with its label, like the app's StatsCard. */
export const StatCard = ({
  title,
  value,
  icon: Icon,
  hint,
  loading,
}: {
  title: string;
  value: string | number;
  icon?: LucideIcon;
  hint?: string;
  loading?: boolean;
}) => (
  <Card className="gap-1 p-4">
    <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
      <span>{title}</span>
      {Icon && <Icon className="size-4" aria-hidden />}
    </div>
    {loading ? (
      <Skeleton className="mt-1 h-7 w-24" />
    ) : (
      <div className="text-2xl font-semibold tabular-nums">{value}</div>
    )}
    {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
  </Card>
);
