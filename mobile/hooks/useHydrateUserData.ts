// ─── Гидратация пользовательских данных с сервера ────────────────────────────
//
// Назначение: при появлении accessToken (как при свежем логине, так и при
// рестарте приложения с сохранённым токеном) подтянуть с сервера актуальную
// корзину и избранное, чтобы локальные Zustand-сторы повторяли состояние
// аккаунта на веб-сайте. Без этого мобильное приложение показывало пустые
// корзину/избранное, даже когда пользователь уже добавил товары на сайте.
//
// Подключается один раз — в корневом `app/_layout.tsx`.

import { useEffect, useRef } from "react";

import { getCart } from "@/shared/api/cart.api";
import {
  getMyFavoritesApi,
  toFavoriteItem,
} from "@/shared/api/favorites.api";
import { useAuthStore } from "@/shared/store/auth.store";
import { useCartStore } from "@/shared/store/cart.store";
import { useFavoritesStore } from "@/shared/store/favorites.store";
import type { CartItem } from "@/shared/types/cart.types";

export function useHydrateUserData() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const hasAuthHydrated = useAuthStore((s) => s.hasHydrated);
  const hasCartHydrated = useCartStore((s) => s.hasHydrated);
  const hasFavoritesHydrated = useFavoritesStore((s) => s.hasHydrated);

  // Защита от повторных вызовов: гидратируем один раз на каждый уникальный
  // токен (после login / restart). При logout токен меняется на null —
  // следующий login снова гидратирует.
  const lastTokenRef = useRef<string | null>(null);

  useEffect(() => {
    // ждём, пока persist всех сторов закончит чтение AsyncStorage/Keystore
    if (!hasAuthHydrated || !hasCartHydrated || !hasFavoritesHydrated) return;
    
    if (!accessToken) {
      lastTokenRef.current = null;
      return;
    }
    if (lastTokenRef.current === accessToken) return;
    lastTokenRef.current = accessToken;

    // Параллельно тянем корзину и избранное. Ошибки логируем, но молча —
    // сторы остаются с тем, что было в AsyncStorage.
    void hydrateCart();
    void hydrateFavorites();
  }, [accessToken, hasAuthHydrated, hasCartHydrated, hasFavoritesHydrated]);
}

function toNum(v: unknown): number {
  if (v === null || v === undefined) return 0;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
}

async function hydrateCart() {
  try {
    const data = await getCart();
    const mapped: CartItem[] = data.items.map((row) => ({
      productId: row.product.id,
      name: row.product.name,
      // Prisma Decimal сериализуется как строка — приводим к числу.
      price: toNum(row.product.price),
      oldPrice:
        row.product.oldPrice !== null && row.product.oldPrice !== undefined
          ? toNum(row.product.oldPrice)
          : null,
      quantity: row.quantity,
      imageUrl: row.product.imageUrl ?? null,
      stockQuantity: row.product.stockQuantity,
    }));
    // ЖЁСТКАЯ ЗАМЕНА: сервер — единственный источник правды. Если в
    // AsyncStorage были левые товары (например, после смены аккаунта или
    // pre-auth добавления), они полностью затираются.
    useCartStore.setState({ items: mapped });
    console.log(
      `[CART HYDRATE] replaced local state with ${mapped.length} server item(s):`,
      mapped.map((m) => `${m.productId}×${m.quantity}`),
    );
  } catch (err) {
    // Громкий error: раньше был тихий console.log и проблема была невидима.
    console.error("[CART HYDRATE ERROR]:", err);
  }
}

async function hydrateFavorites() {
  try {
    const products = await getMyFavoritesApi();
    const mapped = products.map(toFavoriteItem);
    // ЖЁСТКАЯ ЗАМЕНА: сервер — единственный источник правды для избранного.
    // Никакого merge с локальным стейтом, никакого «оставим то, что было в
    // AsyncStorage». Если на сервере 3 товара, а локально 5 — после
    // setState останется ровно 3. Это исключает рассинхрон между мобилкой
    // и веб-сайтом.
    useFavoritesStore.setState({ items: mapped });
    console.log(
      `[FAV HYDRATE] replaced local state with ${mapped.length} server item(s):`,
      mapped.map((m) => m.id),
    );
  } catch (err) {
    // Громкий error — раньше тут был тихий console.log и проблему не было видно.
    console.error("[FAV HYDRATE ERROR]:", err);
  }
}
