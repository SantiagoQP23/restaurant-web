// Copied from fast-serve-app core/menu/models/category.model.ts (decision 9 of plans/completar-web.md). Keep in step.
import { type Product } from "./product.model";

// export interface CategorySection {
//   id: string;
//   name: string;
// }

export interface Category {
  id: string;
  name: string;
  products: Product[];
  sectionId: string;
  // section: CategorySection;
  isActive: boolean;
  isPublic: boolean;
}
