import { create } from "zustand";
import { persist } from "zustand/middleware";

export type PaperWidth = 58 | 80;

/** Paper width of this computer's receipt printer. */
export const usePrintSettingsStore = create<{
  paperWidth: PaperWidth;
  setPaperWidth: (width: PaperWidth) => void;
}>()(
  persist(
    (set) => ({
      paperWidth: 80,
      setPaperWidth: (paperWidth) => set({ paperWidth }),
    }),
    { name: "web_print_settings" },
  ),
);
