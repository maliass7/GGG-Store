import { apiClient } from "./axios";
import type { FavoriteItem } from "../store/favorites.store";

function toNumber(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}
export interface FavoriteProductFromApi {
  id: number;
  name?: string;
  price?: number | string;
  oldPrice?: number | string | null;
  discountPercent?: number | string | null;
  imageUrl?: string | null;
  images?: { id: number; url: string; isMain: boolean; sortOrder: number }[];
  stockQuantity?: number;
  product?: {
    id: number;
    name: string;
    price: number | string;
    oldPrice?: number | string | null;
    discountPercent?: number | string | null;
    imageUrl?: string | null;
    images?: { id: number; url: string; isMain: boolean; sortOrder: number }[];
    stockQuantity: number;
  };
}

/** GET /favorites — мои избранные товары */
export async function getMyFavoritesApi(): Promise<FavoriteProductFromApi[]> {
  const response = await apiClient.get<FavoriteProductFromApi[]>("/favorites");
  return response.data;
}

/** POST /favorites/toggle/:productId — добавить/убрать из избранного на сервере */
export async function toggleFavoriteApi(productId: number): Promise<unknown> {
  const response = await apiClient.post(`/favorites/toggle/${productId}`);
  return response.data;
}

export function toFavoriteItem(raw: FavoriteProductFromApi): FavoriteItem {
  const p = raw.product ? raw.product : raw;
  
  return {
    id: p.id,
    name: p.name ?? "",
    price: toNumber(p.price) ?? 0,
    oldPrice: toNumber(p.oldPrice),
    discountPercent: toNumber(p.discountPercent),
    imageUrl: p.imageUrl ?? null,
    images: p.images,
    stockQuantity: typeof p.stockQuantity === "number" ? p.stockQuantity : 0,
  };
}
