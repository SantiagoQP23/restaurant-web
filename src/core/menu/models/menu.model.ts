// Copied from fast-serve-app core/menu/models/menu.model.ts (decision 9 of plans/completar-web.md). Keep in step.
import { type Category } from "./category.model";
import { type Product } from "./product.model";
import { type Section } from "./section.model";

export interface Menu {
  sections: Section[];
  categories: Category[];
  products: Product[];
}
