// ─── Zustand: стор корзины ────────────────────────────────────────────────────
//
// Используется для ГОСТЕВОЙ корзины (неавторизованные пользователи).
// После входа хук useCart синхронизирует эту корзину с сервером.

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CartItem } from "../types/cart.types";

interface CartState {
  items: CartItem[];

  // Добавить товар (или увеличить количество, если уже есть)
  addItem: (item: CartItem) => void;

  // Уменьшить количество или удалить, если стало <= 0
  removeItem: (productId: number) => void;

  // Установить конкретное количество
  updateQuantity: (productId: number, quantity: number) => void;

  // Удалить позицию из корзины полностью
  deleteItem: (productId: number) => void;

  // Полная очистка корзины (после оформления заказа или logout)
  clearCart: () => void;

  // Перезаписать корзину данными с сервера
  setItems: (items: CartItem[]) => void;

  // Вспомогательные селекторы
  totalItems: () => number;
  totalPrice: () => number;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],

      addItem: (item) =>
        set((state) => {
          const existing = state.items.find((i) => i.productId === item.productId);
          if (existing) {
            return {
              items: state.items.map((i) =>
                i.productId === item.productId
                  ? { ...i, quantity: Math.min(i.quantity + item.quantity, i.stockQuantity) }
                  : i,
              ),
            };
          }
          return { items: [...state.items, item] };
        }),

      removeItem: (productId) =>
        set((state) => {
          const existing = state.items.find((i) => i.productId === productId);
          if (!existing) return state;
          if (existing.quantity <= 1) {
            return { items: state.items.filter((i) => i.productId !== productId) };
          }
          return {
            items: state.items.map((i) =>
              i.productId === productId ? { ...i, quantity: i.quantity - 1 } : i,
            ),
          };
        }),

      updateQuantity: (productId, quantity) =>
        set((state) => {
          if (quantity <= 0) {
            return { items: state.items.filter((i) => i.productId !== productId) };
          }
          return {
            items: state.items.map((i) =>
              i.productId === productId
                ? { ...i, quantity: Math.min(quantity, i.stockQuantity) }
                : i,
            ),
          };
        }),

      deleteItem: (productId) =>
        set((state) => ({
          items: state.items.filter((i) => i.productId !== productId),
        })),

      clearCart: () => set({ items: [] }),

      setItems: (items) => set({ items }),

      totalItems: () =>
        get().items.reduce((acc, item) => acc + item.quantity, 0),

      totalPrice: () =>
        get().items.reduce((acc, item) => acc + item.price * item.quantity, 0),
    }),
    {
      name: "cart-storage", // ключ в localStorage
    },
  ),
);
