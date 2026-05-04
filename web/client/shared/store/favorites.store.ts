import { create } from "zustand";
import { persist } from "zustand/middleware";
import { getMyFavoritesApi, toggleFavoriteApi, toFavoriteItem } from "../api/favorites.api";
import { useAuthStore } from "./auth.store";

export interface FavoriteItem {
  id: number;
  name: string;
  price: number;
  oldPrice?: number | null;
  discountPercent?: number | null;
  imageUrl?: string | null;
  images?: { id: number; url: string; isMain: boolean; sortOrder: number }[];
  stockQuantity: number;
}

interface FavoritesState {
  items: FavoriteItem[];
  hasHydrated: boolean;
  toggleFavorite: (product: FavoriteItem) => void;
  removeFavorite: (productId: number) => void;
  clearFavorites: () => void;
  setHasHydrated: (v: boolean) => void;
}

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

export async function syncFavoritesWithServer() {
  try {
    if (!useAuthStore.getState().accessToken) return;
    const products = await getMyFavoritesApi();
    const mapped = products.map(toFavoriteItem);
    useFavoritesStore.setState({ items: mapped });
  } catch (err) {
    console.error("[FAV SYNC ERROR fetch]:", err);
  }
}

function syncToggleToServer(productId: number) {
  try {
    const token = useAuthStore.getState().accessToken;
    if (!token) return; // гость — только локально

    void toggleFavoriteApi(productId)
      .catch((err: unknown) => {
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
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
