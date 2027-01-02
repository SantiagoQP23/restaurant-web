// Copied from fast-serve-app core/menu/models/producion-area.model.ts (decision 9 of plans/completar-web.md). Keep in step.
import { type Printer } from "@/core/common/models/printer.model";

export interface ProductionArea {
  id: number;
  name: string;
  description: string;
  isActive: boolean;
  printers: Printer[];
  createdAt: Date;
  updatedAt: Date;
}
