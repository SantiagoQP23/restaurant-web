// Copied from fast-serve-app core/menu/models/section.model.ts (decision 9 of plans/completar-web.md). Keep in step.
import { type Category } from "./category.model";

export interface Section {
  id: string;
  name: string;
  categories: Category[];
  order: number;
  isPublic: boolean;
  isActive: boolean;
}
