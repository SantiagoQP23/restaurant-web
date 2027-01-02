export interface Table {
  id: string;
  name: string;
  description: string;
  chairs: number;
  isAvailable: boolean;
  order: number;
  // orders: Order[];
  isActive: boolean;
  /** Zone of the table; null = "Sin zona". `order` is its place inside it. */
  areaId?: string | null;
}
