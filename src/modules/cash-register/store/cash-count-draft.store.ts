// Adapted from fast-serve-app presentation/cash-sessions/store/cashCountDraftStore.ts
// (plans/conteo-caja-borrador.md), kept in localStorage.
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { CashCountQuantities } from "@/core/cash-sessions/utils/cash-count.util";

export type CashCountMode = "count" | "amount";

/** What a draft keeps of the count itself. */
export interface CashCountSnapshot {
  mode: CashCountMode;
  quantities: CashCountQuantities;
  amount: string;
}

/** Server's answer when a blind count doesn't match: the count is locked. */
export interface CashCountResult {
  expectedAmount: number | null;
  countedAmount: number | null;
  difference: number | null;
}

export interface CashCountDraft {
  count: CashCountSnapshot;
  step: "count" | "note";
  result: CashCountResult | null;
  note: string;
  /** Screen-specific bits, e.g. who the register goes to on Reassign. */
  extra?: Record<string, string | number | boolean | null>;
  savedAt: string;
}

export type CashCountDraftKind = "open" | "close" | "reassign";

const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/** One draft per restaurant, user, screen and register. */
export const cashCountDraftKey = (
  restaurantId: string | number,
  userId: string | number,
  kind: CashCountDraftKind,
  id: string | number,
) => `${restaurantId}:${userId}:${kind}:${id}`;

interface CashCountDraftState {
  drafts: Record<string, CashCountDraft>;
  save: (key: string, draft: Omit<CashCountDraft, "savedAt">) => void;
  discard: (...keys: string[]) => void;
}

export const useCashCountDraftStore = create<CashCountDraftState>()(
  persist(
    (set, get) => ({
      drafts: {},
      save: (key, draft) =>
        set({
          drafts: {
            ...get().drafts,
            [key]: { ...draft, savedAt: new Date().toISOString() },
          },
        }),
      discard: (...keys) => {
        const drafts = get().drafts;
        if (!keys.some((key) => key in drafts)) return;
        const next = { ...drafts };
        keys.forEach((key) => delete next[key]);
        set({ drafts: next });
      },
    }),
    {
      name: "web_cash_count_drafts",
      storage: createJSONStorage(() => localStorage),
      version: 1,
      partialize: (state) => ({ drafts: state.drafts }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        const now = Date.now();
        const stale = Object.entries(state.drafts)
          .filter(([, draft]) => now - Date.parse(draft.savedAt) > MAX_AGE_MS)
          .map(([key]) => key);
        if (stale.length) state.discard(...stale);
      },
    },
  ),
);
