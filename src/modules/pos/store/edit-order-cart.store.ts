import { create } from "zustand";
import type { NewOrderDetail } from "@/core/orders/dto/new-order-detail.dto";
import { isSameOrderLine } from "../models/same-order-line";

/**
 * New items for an order that already exists (the app's editOrderCartStore).
 * Kept in memory only: leaving the page drops them.
 */
interface EditOrderCartState {
  orderId: string | null;
  details: NewOrderDetail[];
  init: (orderId: string) => void;
  addLine: (line: NewOrderDetail) => void;
  updateLine: (line: NewOrderDetail) => void;
  removeLine: (line: NewOrderDetail) => void;
  reset: () => void;
}

export const useEditOrderCartStore = create<EditOrderCartState>()(
  (set, get) => ({
    orderId: null,
    details: [],
    init: (orderId) => {
      if (get().orderId !== orderId) set({ orderId, details: [] });
    },
    addLine: (line) => {
      const details = get().details;
      const existing = details.find((d) => isSameOrderLine(d, line));
      if (existing) {
        set({
          details: details.map((d) =>
            d === existing ? { ...d, quantity: d.quantity + line.quantity } : d,
          ),
        });
        return;
      }
      set({
        details: [...details, { ...line, id: crypto.randomUUID() }],
      });
    },
    updateLine: (line) =>
      set({
        details: get().details.map((d) => (d.id === line.id ? line : d)),
      }),
    removeLine: (line) =>
      set({ details: get().details.filter((d) => d.id !== line.id) }),
    reset: () => set({ orderId: null, details: [] }),
  }),
);
