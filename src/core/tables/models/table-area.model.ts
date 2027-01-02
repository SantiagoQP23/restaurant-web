// Copied from fast-serve-app core/tables/models/table-area.model.ts (decision 9 of plans/completar-web.md). Keep in step.
/** Zona del restaurante (Salón, Terraza...) que agrupa mesas. */
export interface TableArea {
  id: string;
  name: string;
  order: number;
  isActive: boolean;
}
