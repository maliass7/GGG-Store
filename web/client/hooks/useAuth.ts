// ─── Хук: авторизация ─────────────────────────────────────────────────────────

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { loginApi, registerApi, getProfile } from "../shared/api/auth.api";
import { useAuthStore } from "../shared/store/auth.store";
import { useCartStore } from "../shared/store/cart.store";
import { useFavoritesStore } from "../shared/store/favorites.store";
import { addToCartApi } from "../shared/api/cart.api";
import type { LoginDto, RegisterDto } from "../shared/types/auth.types";

/**
 * useAuth — хук для управления авторизацией.
 *
 * Содержит:
 * - user, isAuthenticated — текущее состояние
 * - login() — мутация входа + синхронизация гостевой корзины
 * - register() — мутация регистрации
 * - logout() — очищает стор
 * - profileQuery — данные профиля (только для авторизованных)
 */
export function useAuth() {
  const queryClient = useQueryClient();
  const { setAuth, logout: storeLogout, user, accessToken } = useAuthStore();
  const { items: guestCartItems, clearCart } = useCartStore();

  const isAuthenticated = Boolean(accessToken);

  // ── Профиль текущего юзера (запрашивается только когда авторизован) ─────────
  const profileQuery = useQuery({
    queryKey: ["profile"],
    queryFn: getProfile,
    enabled: isAuthenticated,
    staleTime: 10 * 60 * 1000, // 10 минут
    retry: false,
  });

  // ── Мутация: вход ─────────────────────────────────────────────────────────────
  const loginMutation = useMutation({
    mutationFn: (dto: LoginDto) => loginApi(dto),
    onSuccess: async (data) => {
      setAuth(data.access_token, data.user);

      // Синхронизируем гостевую корзину с сервером
      if (guestCartItems.length > 0) {
        await Promise.allSettled(
          guestCartItems.map((item) =>
            addToCartApi({ productId: item.productId, quantity: item.quantity }),
          ),
        );
        clearCart(); // Очищаем localStorage-корзину
      }

      await queryClient.invalidateQueries({ queryKey: ["cart"] });
      await queryClient.invalidateQueries({ queryKey: ["profile"] });
    },
  });

  // ── Мутация: регистрация ──────────────────────────────────────────────────────
  // После успеха сразу кладём токен в стор и инвалидируем профиль/корзину,
  // чтобы шапка сайта и вся авторизационная UI-логика обновились синхронно.
  // Дополнительно — переносим гостевую корзину на сервер (как при логине),
  // чтобы товары, добавленные до регистрации, не терялись.
  const registerMutation = useMutation({
    mutationFn: (dto: RegisterDto) => registerApi(dto),
    onSuccess: async (data) => {
      setAuth(data.access_token, data.user);

      if (guestCartItems.length > 0) {
        await Promise.allSettled(
          guestCartItems.map((item) =>
            addToCartApi({ productId: item.productId, quantity: item.quantity }),
          ),
        );
        clearCart();
      }

      await queryClient.invalidateQueries({ queryKey: ["profile"] });
      await queryClient.invalidateQueries({ queryKey: ["cart"] });
    },
  });

  // ── Выход ─────────────────────────────────────────────────────────────────────
  // Полная очистка состояния, чтобы после логаута приложение стало «чистым»,
  // как в инкогнито, и данные предыдущего пользователя не всплывали у гостя
  // или у нового залогиненного аккаунта.
  const logout = () => {
    // 1. Токен и пользователь из auth-стора (+ localStorage "auth-storage")
    storeLogout();
    // 2. Избранное (+ localStorage "favorites-storage")
    useFavoritesStore.getState().clearFavorites();
    // 3. Локальная (гостевая) корзина (+ localStorage "cart-storage")
    clearCart();
    // 4. Весь кэш React Query — профиль, корзина, заказы, отзывы и т.д.
    queryClient.clear();
  };

  return {
    user: profileQuery.data ?? user,
    isAuthenticated,
    profileQuery,
    login: loginMutation.mutateAsync,
    loginMutation,
    register: registerMutation.mutateAsync,
    registerMutation,
    logout,
  };
}
