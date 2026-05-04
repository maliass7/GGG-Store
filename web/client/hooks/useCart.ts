// ─── Хук: корзина покупателя ──────────────────────────────────────────────────
//
// Стратегия:
//  - Гость         → данные хранятся в Zustand (cart.store) + localStorage
//  - Авторизован   → данные синхронизируются с сервером через /cart API
//  - Переключение  → происходит автоматически в хуке useAuth при логине

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { addToCartApi, getCart, removeFromCartApi } from "../shared/api/cart.api";
import { useAuthStore } from "../shared/store/auth.store";
import { useCartStore } from "../shared/store/cart.store";
import type { CartItem } from "../shared/types/cart.types";
import type { Product } from "../shared/types/product.types";

/**
 * useCart — единый хук для работы с корзиной.
 *
 * Возвращает:
 * - items        — позиции корзины (унифицированный формат)
 * - totalItems   — суммарное количество штук (для бейджа на иконке)
 * - totalPrice   — итоговая сумма
 * - addItem()    — добавить товар
 * - removeOne()  — убрать одну единицу товара
 * - deleteItem() — удалить позицию полностью
 * - updateQty()  — установить точное количество
 * - clearCart()  — очистить корзину
 * - isLoading    — идёт запрос к API (только для авторизованных)
 */
export function useCart() {
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);
  const isAuthenticated = Boolean(accessToken);

  // Методы Zustand-стора (используются для гостей и как оптимистичный UI)
  const cartStore = useCartStore();

  // ── Запрос корзины с сервера (только для авторизованных) ───────────────────
  const cartQuery = useQuery({
    queryKey: ["cart"],
    queryFn: getCart,
    enabled: isAuthenticated,
    staleTime: 30 * 1000, // 30 секунд
    select: (data): CartItem[] =>
      data.items.map((item) => ({
        productId: item.product.id,
        name: item.product.name,
        price: item.product.price,
        oldPrice: item.product.oldPrice,
        quantity: item.quantity,
        imageUrl: item.product.imageUrl,
        stockQuantity: item.product.stockQuantity,
      })),
  });

  // ── Мутация: добавить товар ────────────────────────────────────────────────
  const addMutation = useMutation({
    mutationFn: ({ productId, quantity }: { productId: number; quantity: number }) =>
      addToCartApi({ productId, quantity }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["cart"] }),
  });

  // ── Мутация: удалить позицию ───────────────────────────────────────────────
  const removeMutation = useMutation({
    mutationFn: (productId: number) => removeFromCartApi(productId),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["cart"] }),
  });

  // ── Унифицированный интерфейс: зависю от статуса авторизации ──────────────
  const items: CartItem[] = isAuthenticated
    ? (cartQuery.data ?? [])
    : cartStore.items;

  const totalItems = items.reduce((acc, item) => acc + item.quantity, 0);
  const totalPrice = items.reduce((acc, item) => acc + item.price * item.quantity, 0);

  /**
   * Добавить товар в корзину.
   * Принимает объект Product или CartItem для удобного использования.
   */
  const addItem = (product: Product | CartItem, quantity = 1) => {
    const productId = "id" in product ? product.id : product.productId;
    if (isAuthenticated) {
      addMutation.mutate({ productId, quantity });
    } else {
      const cartItem: CartItem = {
        productId,
        name: product.name,
        price: product.price,
        oldPrice: product.oldPrice,
        quantity,
        imageUrl: product.imageUrl,
        stockQuantity: "stockQuantity" in product ? product.stockQuantity : 0,
      };
      cartStore.addItem(cartItem);
    }
  };

  /** Удалить одну единицу товара */
  const removeOne = (productId: number) => {
    if (isAuthenticated) {
      // На сервере нет эндпоинта "минус 1" — удаляем позицию полностью
      removeMutation.mutate(productId);
    } else {
      cartStore.removeItem(productId);
    }
  };

  /** Удалить позицию из корзины целиком */
  const deleteItem = (productId: number) => {
    if (isAuthenticated) {
      removeMutation.mutate(productId);
    } else {
      cartStore.deleteItem(productId);
    }
  };

  /** Установить точное количество товара */
  const updateQty = (productId: number, quantity: number) => {
    if (isAuthenticated) {
      if (quantity <= 0) {
        removeMutation.mutate(productId);
      } else {
        // Для сервера: удаляем и добавляем с новым количеством
        removeMutation.mutate(productId, {
          onSuccess: () => addMutation.mutate({ productId, quantity }),
        });
      }
    } else {
      cartStore.updateQuantity(productId, quantity);
    }
  };

  /** Очистить корзину */
  const clearCart = () => {
    cartStore.clearCart();
    if (isAuthenticated) {
      queryClient.invalidateQueries({ queryKey: ["cart"] });
    }
  };

  return {
    items,
    totalItems,
    totalPrice,
    isLoading: isAuthenticated && cartQuery.isLoading,
    isError: isAuthenticated && cartQuery.isError,
    addItem,
    removeOne,
    deleteItem,
    updateQty,
    clearCart,
  };
}
