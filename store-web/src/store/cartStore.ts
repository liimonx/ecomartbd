import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CartItem, Product, Variant } from "@/lib/types";
import { api } from "@/lib/api";

interface CartStore {
  items: CartItem[];
  addItem: (product: Product, variant: Variant | null, quantity?: number) => Promise<void>;
  removeItem: (itemId: number) => Promise<void>;
  updateQuantity: (itemId: number, quantity: number) => Promise<void>;
  syncCart: () => Promise<void>;
  clear: () => void;
}

export const useCartStore = create<CartStore>()(
  persist(
    (set) => ({
      items: [],

      addItem: async (product, variant, quantity = 1) => {
        const { data } = await api.post("/cart/items", {
          product_id: product.id,
          variant_id: variant?.id ?? null,
          quantity,
        });
        set({ items: data.data.items });
      },

      removeItem: async (itemId) => {
        const { data } = await api.delete(`/cart/items/${itemId}`);
        set({ items: data.data.items });
      },

      updateQuantity: async (itemId, quantity) => {
        const { data } = await api.patch(`/cart/items/${itemId}`, { quantity });
        set({ items: data.data.items });
      },

      syncCart: async () => {
        const { data } = await api.get("/cart");
        set({ items: data.data.items });
      },

      clear: () => set({ items: [] }),
    }),
    { name: "cart" }
  )
);
