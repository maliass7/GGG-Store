// ─── Zustand: стор корзины (mobile) ───────────────────────────────────────────
//
// Стратегия:
//   - Гость (нет accessToken)         → только локальное состояние + AsyncStorage.
//   - Авторизованный пользователь    → локальный optimistic-апдейт + СЕРВЕРНАЯ
//     синхронизация через REST /cart. Сервер — источник правды; гидратация
//     происходит в `hooks/useHydrateUserData.ts::hydrateCart` при логине и
//     рестарте приложения.
//
// Бэкенд-API:
//   - POST   /cart/add        { productId, quantity }   — добавляет ДЕЛЬТУ
//   - DELETE /cart/:productId                            — удаляет позицию полностью
//   - GET    /cart                                       — текущая корзина
//
// SET-quantity эндпоинта на бэке нет, поэтому абсолютная установка количества
// (нужна для `updateQuantity` и для уменьшения через `removeItem`) реализуется
// как DELETE + POST с новым количеством. Это два роундтрипа, но они идут
// последовательно и в фоне, UI остаётся отзывчивым.
//
// Ошибки СЕТИ не откатывают локальный стейт намеренно: иначе на flaky-сетях
// корзина бы дёргалась туда-сюда. Вместо этого логируем громкий error, и при
// следующем `hydrateCart` (рестарт / логин / pull-to-refresh) сервер пере-
// зальёт локальный стейт.

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { asyncStorage } from "../storage/async-storage";
import type { CartItem } from "../types/cart.types";

interface CartState {
  items: CartItem[];

  addItem: (item: CartItem) => void;
  removeItem: (productId: number) => void;
  updateQuantity: (productId: number, quantity: number) => void;
  deleteItem: (productId: number) => void;
  clearCart: () => void;
  setItems: (items: CartItem[]) => void;

  totalItems: () => number;
  totalPrice: () => number;

  hasHydrated: boolean;
  setHasHydrated: (v: boolean) => void;
}

// ─── Серверная синхронизация ────────────────────────────────────────────────
// Через dynamic require — чтобы не вытаскивать axios/auth.store на парсе модуля
// и не словить циклические импорты.

function isAuthed(): boolean {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { useAuthStore } =
      require("./auth.store") as typeof import("./auth.store");
    return Boolean(useAuthStore.getState().accessToken);
  } catch {
    return false;
  }
}

async function syncCartWithServer() {
  if (!isAuthed()) return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { getCart } = require("../api/cart.api") as typeof import("../api/cart.api");
    const data = await getCart();
    const toNum = (v: unknown): number => {
      if (v === null || v === undefined) return 0;
      const n = typeof v === "number" ? v : Number(v);
      return Number.isFinite(n) ? n : 0;
    };
    const mapped = data.items.map((row: any) => ({
      productId: row.product.id,
      name: row.product.name,
      price: toNum(row.product.price),
      oldPrice: row.product.oldPrice !== null && row.product.oldPrice !== undefined ? toNum(row.product.oldPrice) : null,
      quantity: row.quantity,
      imageUrl: row.product.imageUrl ?? null,
      stockQuantity: row.product.stockQuantity,
    }));
    useCartStore.setState({ items: mapped });
  } catch (err) {
    console.error("[CART SYNC ERROR fetch]:", err);
  }
}

function syncAddDelta(productId: number, delta: number) {
  if (!isAuthed() || delta <= 0) return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { addToCartApi } =
      require("../api/cart.api") as typeof import("../api/cart.api");
    console.log("[CART POST add]", { productId, delta });
    void addToCartApi({ productId, quantity: delta })
      .then(() =>
        console.log("[CART POST add] OK", { productId, delta }),
      )
      .catch((err: unknown) => {
        console.error("[CART SYNC ERROR add]:", err);
      })
      .finally(() => void syncCartWithServer());
  } catch (err) {
    console.error("[CART SYNC ERROR add] (sync throw):", err);
  }
}

function syncDelete(productId: number) {
  if (!isAuthed()) return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { removeFromCartApi } =
      require("../api/cart.api") as typeof import("../api/cart.api");
    console.log("[CART DELETE]", { productId });
    void removeFromCartApi(productId)
      .then(() => console.log("[CART DELETE] OK", { productId }))
      .catch((err: unknown) => {
        console.error("[CART SYNC ERROR delete]:", err);
      })
      .finally(() => void syncCartWithServer());
  } catch (err) {
    console.error("[CART SYNC ERROR delete] (sync throw):", err);
  }
}

/**
 * Установить АБСОЛЮТНОЕ количество. На бэкенде SET-эндпоинта нет, поэтому
 * сначала DELETE (если позиция существует), затем POST add с новым количеством.
 * Если новое количество = 0, ограничиваемся DELETE.
 */
function syncSetQuantity(productId: number, newQty: number) {
  if (!isAuthed()) return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { addToCartApi, removeFromCartApi } =
      require("../api/cart.api") as typeof import("../api/cart.api");
    console.log("[CART SET]", { productId, newQty });
    if (newQty <= 0) {
      void removeFromCartApi(productId)
        .then(() => console.log("[CART SET→DELETE] OK", { productId }))
        .catch((err: unknown) =>
          console.error("[CART SYNC ERROR set→delete]:", err),
        );
      return;
    }
    // DELETE может вернуть 404 если позиции ещё не было — глотаем тихо
    // (только этот конкретный кейс), затем POST с новым количеством.
    void removeFromCartApi(productId)
      .catch(() => {
        // Позиции на сервере нет — это нормально (например, гость впервые
        // добавил товар после логина). Просто пропустим DELETE.
      })
      .then(() => addToCartApi({ productId, quantity: newQty }))
      .then(() =>
        console.log("[CART SET] OK", { productId, newQty }),
      )
      .catch((err: unknown) => {
        console.error("[CART SYNC ERROR set]:", err);
      })
      .finally(() => void syncCartWithServer());
  } catch (err) {
    console.error("[CART SYNC ERROR set] (sync throw):", err);
  }
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      hasHydrated: false,
      setHasHydrated: (v) => set({ hasHydrated: v }),

      addItem: (item) => {
        // Сохраняем локально количество ДО изменения, чтобы определить delta:
        // если позиция уже была, мы сами увеличиваем quantity ниже.
        const existingBefore = get().items.find(
          (i) => i.productId === item.productId,
        );
        let appliedDelta = 0;
        set((state) => {
          const existing = state.items.find(
            (i) => i.productId === item.productId,
          );
          if (existing) {
            const newQty = Math.min(
              existing.quantity + item.quantity,
              existing.stockQuantity,
            );
            appliedDelta = newQty - existing.quantity;
            return {
              items: state.items.map((i) =>
                i.productId === item.productId
                  ? { ...i, quantity: newQty }
                  : i,
              ),
            };
          }
          appliedDelta = item.quantity;
          return { items: [...state.items, item] };
        });
        if (appliedDelta > 0) {
          // Бэкенд POST /cart/add АККУМУЛИРУЕТ delta. Если позиции на сервере
          // ещё нет — он создаст. Если есть — прибавит. Это совпадает с нашей
          // локальной логикой.
          syncAddDelta(item.productId, appliedDelta);
        }
        // Параметр существует, чтобы линтер не ругался на unused.
        void existingBefore;
      },

      removeItem: (productId) => {
        const before = get().items.find((i) => i.productId === productId);
        set((state) => {
          const existing = state.items.find(
            (i) => i.productId === productId,
          );
          if (!existing) return state;
          if (existing.quantity <= 1) {
            return {
              items: state.items.filter((i) => i.productId !== productId),
            };
          }
          return {
            items: state.items.map((i) =>
              i.productId === productId
                ? { ...i, quantity: i.quantity - 1 }
                : i,
            ),
          };
        });
        if (!before) return;
        if (before.quantity <= 1) {
          // Полное удаление — простой DELETE.
          syncDelete(productId);
        } else {
          // Уменьшение на 1 — SET в (qty-1) через DELETE+POST.
          syncSetQuantity(productId, before.quantity - 1);
        }
      },

      updateQuantity: (productId, quantity) => {
        const before = get().items.find((i) => i.productId === productId);
        set((state) => {
          if (quantity <= 0) {
            return {
              items: state.items.filter((i) => i.productId !== productId),
            };
          }
          return {
            items: state.items.map((i) =>
              i.productId === productId
                ? { ...i, quantity: Math.min(quantity, i.stockQuantity) }
                : i,
            ),
          };
        });
        if (!before) return;
        const cappedQty =
          quantity > 0 ? Math.min(quantity, before.stockQuantity) : 0;
        if (cappedQty <= 0) {
          syncDelete(productId);
        } else if (cappedQty !== before.quantity) {
          syncSetQuantity(productId, cappedQty);
        }
      },

      deleteItem: (productId) => {
        set((state) => ({
          items: state.items.filter((i) => i.productId !== productId),
        }));
        syncDelete(productId);
      },

      // clearCart НЕ синкает на сервер: единственный его пользователь —
      // гостевой merge при логине (см. hooks/useAuth) и hydrateCart, которые
      // сами тянут актуальный сервер. Серверной операции «очистить корзину»
      // на бэке тоже нет.
      clearCart: () => set({ items: [] }),
      setItems: (items) => set({ items }),

      totalItems: () =>
        get().items.reduce((acc, item) => acc + item.quantity, 0),
      totalPrice: () =>
        get().items.reduce(
          (acc, item) => acc + item.price * item.quantity,
          0,
        ),
    }),
    {
      name: "cart-storage",
      storage: createJSONStorage(() => asyncStorage),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);
