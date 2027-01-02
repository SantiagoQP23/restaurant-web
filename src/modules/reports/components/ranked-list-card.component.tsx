import type { ReactNode } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";

export interface RankedRow {
  key: string;
  name: string;
  detail?: string;
  value: string;
  secondary?: string;
}

/** Top-N list (best sellers, areas), like the app's analytics cards. */
export const RankedListCard = ({
  title,
  rows,
  loading,
  empty,
  action,
}: {
  title: string;
  rows: RankedRow[];
  loading?: boolean;
  empty: string;
  action?: ReactNode;
}) => (
  <Card className="gap-3">
    <CardHeader className="flex flex-row items-center justify-between gap-2">
      <CardTitle>{title}</CardTitle>
      {action}
    </CardHeader>
    <CardContent>
      {loading ? (
        <div className="grid gap-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-5 w-full" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className="py-4 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ol className="grid gap-3">
          {rows.map((row, index) => (
            <li key={row.key} className="flex items-center gap-3">
              <span className="w-5 shrink-0 text-sm text-muted-foreground tabular-nums">
                {index + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{row.name}</div>
                {row.detail && (
                  <div className="truncate text-xs text-muted-foreground">
                    {row.detail}
                  </div>
                )}
              </div>
              <div className="text-right">
                <div className="text-sm font-medium tabular-nums">{row.value}</div>
                {row.secondary && (
                  <div className="text-xs text-muted-foreground tabular-nums">
                    {row.secondary}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </CardContent>
  </Card>
);
