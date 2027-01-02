// Copied from fast-serve-app presentation/tables/hooks/useTableGroups.ts.
import type { Table } from "@/shared/models/table.model";
import type { TableArea } from "./table-area.model";

export interface TableGroup {
  /** null = "Sin zona". */
  area: TableArea | null;
  tables: Table[];
}

export const byOrder = (a: Table, b: Table) =>
  (a.order ?? 0) - (b.order ?? 0) ||
  a.name.localeCompare(b.name, undefined, { numeric: true });

export const sortAreas = (areas: TableArea[]) =>
  [...areas].sort((a, b) => a.order - b.order);

/**
 * Groups tables by zone: zones by `order`, tables by `order` inside each and
 * "Sin zona" last.
 *
 * - `includeHidden`: also hidden zones (settings). Otherwise the tables of a
 *   hidden zone are not shown.
 * - `includeEmpty`: also zones without tables (settings).
 */
export function groupTablesByArea(
  tables: Table[],
  areas: TableArea[],
  { includeHidden = false, includeEmpty = false } = {},
): TableGroup[] {
  const known = new Map(areas.map((area) => [area.id, area]));
  const visibleAreas = sortAreas(
    includeHidden ? areas : areas.filter((area) => area.isActive),
  );
  const groups: TableGroup[] = visibleAreas.map((area) => ({
    area,
    tables: [],
  }));
  const byArea = new Map(groups.map((group) => [group.area!.id, group]));
  const noArea: TableGroup = { area: null, tables: [] };

  for (const table of tables) {
    const area = table.areaId ? known.get(table.areaId) : undefined;
    if (!area) noArea.tables.push(table);
    else byArea.get(area.id)?.tables.push(table);
  }

  groups.forEach((group) => group.tables.sort(byOrder));
  noArea.tables.sort(byOrder);

  return [
    ...groups.filter((group) => includeEmpty || group.tables.length > 0),
    ...(noArea.tables.length > 0 || includeEmpty ? [noArea] : []),
  ];
}
