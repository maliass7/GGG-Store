// ─── Zustand: стор избранного (mobile) ────────────────────────────────────────
//
// ВАЖНО: `toggleFavorite` — это не только локальное состояние. Для
// авторизованных пользователей он синхронизирует изменение с бэкендом через
// POST /favorites/toggle/:productId. Это нужно, чтобы сердечки, которые юзер
// поставил в мобильном приложении, сразу появлялись у него на веб-сайте
// (и наоборот — при следующей гидратации `useHydrateUserData`).
//
// Гидратация использует `useFavoritesStore.setState({ items })` напрямую —
// это минует `toggleFavorite` и, соответственно, не триггерит лишний POST.

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { asyncStorage } from "../storage/async-storage";

export interface FavoriteItem {
  id: number;
  name: string;
  price: number;
  oldPrice?: number | null;
  /** Серверное значение скидки в %, если оно явно задано (приоритетнее, чем
   *  расчёт из oldPrice/price). Сохраняем при гидратации с сервера. */
  discountPercent?: number | null;
  imageUrl?: string | null;
  images?: { id: number; url: string; isMain: boolean; sortOrder: number }[];
  stockQuantity: number;
}

interface FavoritesState {
  items: FavoriteItem[];
  toggleFavorite: (product: FavoriteItem) => void;
  removeFavorite: (productId: number) => void;
  clearFavorites: () => void;
  hasHydrated: boolean;
  setHasHydrated: (v: boolean) => void;
}

/**
 * Санитайзер: гарантирует, что в стор попадают ЧИСЛОВЫЕ цены, даже если
 * вызывающий код передал значения, которые пришли от бэка как Prisma Decimal
 * (то есть строки вроде "15990.00"). Без этого UI карточки в /favorites
 * молча ломался: разделители тысяч не показывались, бейдж скидки не
 * вычислялся (см. подробный комментарий в `shared/api/favorites.api.ts`).
 */
function sanitizeFavoriteItem(p: FavoriteItem): FavoriteItem {
  const num = (v: unknown): number | null => {
    if (v === null || v === undefined) return null;
    const n = typeof v === "number" ? v : Number(v);
    return Number.isFinite(n) ? n : null;
  };
  return {
    ...p,
    price: num(p.price) ?? 0,
    oldPrice: num(p.oldPrice),
    discountPercent: num(p.discountPercent),
    stockQuantity: num(p.stockQuantity) ?? 0,
  };
}

/**
 * Посылает POST /favorites/toggle/:productId, если пользователь авторизован.
 * Ошибки сети глотаем с логом — локальное состояние уже применено,
 * ре-синхронизация произойдёт при следующем запуске через useHydrateUserData.
 *
 * Используется dynamic require, чтобы:
 *   1) избежать циклических импортов (auth.store / favorites.api);
 *   2) не тянуть axios в момент парсинга стора на старте приложения.
 */
async function syncFavoritesWithServer() {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { useAuthStore } = require("./auth.store") as typeof import("./auth.store");
    if (!useAuthStore.getState().accessToken) return;
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { getMyFavoritesApi, toFavoriteItem } = require("../api/favorites.api") as typeof import("../api/favorites.api");
    const products = await getMyFavoritesApi();
    console.log("[FAV SYNC] products from server:", JSON.stringify(products, null, 2));
    const mapped = products.map(toFavoriteItem);
    console.log("[FAV SYNC] mapped for store:", JSON.stringify(mapped, null, 2));
    useFavoritesStore.setState({ items: mapped });
  } catch (err) {
    console.error("[FAV SYNC ERROR fetch]:", err);
  }
}

function syncToggleToServer(productId: number) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { useAuthStore } = require("./auth.store") as typeof import("./auth.store");
    const token = useAuthStore.getState().accessToken;
    if (!token) {
      console.log("[FAV POST] skipped (no auth token), productId:", productId);
      return; // гость — только локально
    }
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { toggleFavoriteApi } = require("../api/favorites.api") as typeof import("../api/favorites.api");
    console.log("[FAV POST] Отправка ID:", productId);
    void toggleFavoriteApi(productId)
      .then((res) => {
        console.log("[FAV POST] OK id:", productId, "→", res);
      })
      .catch((err: unknown) => {
        // НЕ глотаем — выводим полный объект ошибки.
        console.error("[FAV SYNC ERROR]:", err);
      })
      .finally(() => void syncFavoritesWithServer());
  } catch (err) {
    console.error("[FAV SYNC ERROR] (sync throw):", err);
  }
}


export const useFavoritesStore = create<FavoritesState>()(
  persist(
    (set) => ({
      items: [],
      hasHydrated: false,
      setHasHydrated: (v) => set({ hasHydrated: v }),
      toggleFavorite: (product) => {
        const safe = sanitizeFavoriteItem(product);
        set((state) => {
          const exists = state.items.find((i) => i.id === safe.id);
          if (exists) {
            return { items: state.items.filter((i) => i.id !== safe.id) };
          }
          return { items: [...state.items, safe] };
        });
        // Серверная синхронизация — после локального обновления, не блокирует UI.
        syncToggleToServer(safe.id);
      },
      removeFavorite: (productId) => {
        set((state) => ({
          items: state.items.filter((i) => i.id !== productId),
        }));
        syncToggleToServer(productId);
      },
      clearFavorites: () => set({ items: [] }),
    }),
    {
      name: "favorites-storage",
      storage: createJSONStorage(() => asyncStorage),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);
