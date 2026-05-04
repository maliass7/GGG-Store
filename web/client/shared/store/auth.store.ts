// ─── Zustand: стор авторизации ────────────────────────────────────────────────
//
// Имя ключа в localStorage: "auth-storage"
// Важно: Axios-перехватчик читает токен именно по этому ключу напрямую,
// чтобы не создавать циклическую зависимость.

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { User } from "../types/auth.types";

interface AuthState {
  accessToken: string | null;
  user: User | null;

  // Сохранить токен и пользователя после успешного входа/регистрации
  setAuth: (token: string, user: User) => void;

  // Обновить данные пользователя (например после редактирования профиля)
  setUser: (user: User) => void;

  // Выйти из аккаунта
  logout: () => void;

  // Проверить, авторизован ли пользователь
  isAuthenticated: () => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      accessToken: null,
      user: null,

      setAuth: (token, user) => set({ accessToken: token, user }),

      setUser: (user) => set({ user }),

      logout: () => set({ accessToken: null, user: null }),

      isAuthenticated: () => Boolean(get().accessToken),
    }),
    {
      name: "auth-storage", // ← ключ в localStorage (согласован с axios.ts)
      partialize: (state) => ({
        accessToken: state.accessToken,
        user: state.user,
      }),
    },
  ),
);
