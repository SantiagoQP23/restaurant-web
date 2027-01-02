/** Zone of the restaurant (Salón, Terraza...) grouping tables. Copied from fast-serve-app core/tables/models/table-area.model.ts. */
export interface TableArea {
  id: string;
  name: string;
  order: number;
  isActive: boolean;
}
