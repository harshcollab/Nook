import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CartItem } from "./types";

type CartState = {
  items: CartItem[];
  add: (item: CartItem) => { ok: boolean; reason?: string };
  remove: (tagId: string) => void;
  clear: () => void;
};

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      add: (item) => {
        if (get().items.some((row) => row.tagId === item.tagId)) {
          return { ok: false, reason: "This pack is already in the cart" };
        }
        set({ items: [...get().items, item] });
        return { ok: true };
      },
      remove: (tagId) => set({ items: get().items.filter((row) => row.tagId !== tagId) }),
      clear: () => set({ items: [] }),
    }),
    { name: "nook-cart" },
  ),
);
