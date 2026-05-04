// ─── Хук авторизации (mobile) ─────────────────────────────────────────────────
//
// Содержит:
// - user, isAuthenticated — текущее состояние из Zustand-стора (persisted в SecureStore)
// - loginMutation/registerMutation — обёртки над auth.api с синхронизацией
//   гостевой корзины на сервер при успехе
// - profileQuery — данные профиля для авторизованных
// - logout() — полная очистка состояния и кэша React Query

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getProfile,
  loginApi,
  registerApi,
} from "../shared/api/auth.api";
import { addToCartApi } from "../shared/api/cart.api";
import { useAuthStore } from "../shared/store/auth.store";
import { useCartStore } from "../shared/store/cart.store";
import { useFavoritesStore } from "../shared/store/favorites.store";
import type { LoginDto, RegisterDto } from "../shared/types/auth.types";

export function useAuth() {
  const queryClient = useQueryClient();
  const { setAuth, logout: storeLogout, user, accessToken } = useAuthStore();
  const { items: guestCartItems, clearCart } = useCartStore();

  const isAuthenticated = Boolean(accessToken);

  const profileQuery = useQuery({
    queryKey: ["profile"],
    queryFn: getProfile,
    enabled: isAuthenticated,
    staleTime: 10 * 60 * 1000,
    retry: false,
  });

  const loginMutation = useMutation({
    mutationFn: (dto: LoginDto) => loginApi(dto),
    onSuccess: async (data) => {
      setAuth(data.access_token, data.user);

      if (guestCartItems.length > 0) {
        await Promise.allSettled(
          guestCartItems.map((item) =>
            addToCartApi({
              productId: item.productId,
              quantity: item.quantity,
            }),
          ),
        );
        clearCart();
      }

      await queryClient.invalidateQueries({ queryKey: ["cart"] });
      await queryClient.invalidateQueries({ queryKey: ["profile"] });
    },
  });

  const registerMutation = useMutation({
    mutationFn: (dto: RegisterDto) => registerApi(dto),
    onSuccess: async (data) => {
      setAuth(data.access_token, data.user);

      if (guestCartItems.length > 0) {
        await Promise.allSettled(
          guestCartItems.map((item) =>
            addToCartApi({
              productId: item.productId,
              quantity: item.quantity,
            }),
          ),
        );
        clearCart();
      }

      await queryClient.invalidateQueries({ queryKey: ["profile"] });
      await queryClient.invalidateQueries({ queryKey: ["cart"] });
    },
  });

  const logout = () => {
    storeLogout();
    useFavoritesStore.getState().clearFavorites();
    clearCart();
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
