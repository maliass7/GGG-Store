// ─── API-функции для избранного ───────────────────────────────────────────────
// Бэкенд: GET /favorites (список) и POST /favorites/toggle/:productId.
// Контроллер требует авторизации (JwtAuthGuard) — вызывать только для
// залогиненных пользователей.
//
// ВАЖНО ПО ТИПАМ:
// Prisma сериализует поля Decimal (`price`, `oldPrice`, `discountPercent`) в
// JSON как СТРОКИ (например "15990.00"). До нынешнего фикса фронт описывал их
// как `number`, и в RN-карточке ломались:
//   - сравнения цен (oldPrice > price на строках сравнивается ЛЕКСИКОГРАФИЧЕСКИ),
//   - форматирование `toLocaleString` (на строке возвращает её саму без
//     разделителей разрядов),
//   - расчёт скидки.
// Здесь мы принимаем оба варианта (`number | string`) и приводим к числу
// через `toNumber`. Дальше по приложению число — единственная форма правды.

import type { FavoriteItem } from "../store/favorites.store";
import { apiClient } from "./axios";

/** Сырое представление товара из ответа GET /favorites. Поля Decimal могут
 *  быть строкой ИЛИ числом — поэтому объявлены как union. */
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

/** Безопасный коэрс к числу: undefined/null/NaN/строки невалидной формы → null. */
function toNumber(v: number | string | null | undefined): number | null {
  if (v === null || v === undefined) return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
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

/** Нормализация серверного товара в локальный FavoriteItem. Гарантирует, что
 *  все числовые поля — настоящие числа, а не строки от Prisma Decimal. */
export function toFavoriteItem(raw: FavoriteProductFromApi): FavoriteItem {
  // Если бэкенд возвращает обертку (Favorite объект), берем вложенный product.
  // Иначе считаем, что raw — это и есть сам товар.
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
