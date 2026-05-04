// ─── Zustand: стор авторизации (mobile) ──────────────────────────────────────
//
// Persisted в expo-secure-store (Keychain/Keystore) — токен лежит безопасно.
// Axios-интерсептор читает accessToken напрямую из стора через
// useAuthStore.getState() (без circular dep, т.к. стор не зависит от axios).

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { secureStorage } from "../storage/secure-storage";
import type { User } from "../types/auth.types";

interface AuthState {
  accessToken: string | null;
  user: User | null;
  /** true после того, как persist завершил гидратацию из SecureStore */
  hasHydrated: boolean;

  setAuth: (token: string, user: User) => void;
  setUser: (user: User) => void;
  logout: () => void;
  isAuthenticated: () => boolean;
  setHasHydrated: (v: boolean) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      accessToken: null,
      user: null,
      hasHydrated: false,

      setAuth: (token, user) => set({ accessToken: token, user }),
      setUser: (user) => set({ user }),
      logout: () => set({ accessToken: null, user: null }),
      isAuthenticated: () => Boolean(get().accessToken),
      setHasHydrated: (v) => set({ hasHydrated: v }),
    }),
    {
      // SecureStore key: только латиница/цифры/.-_ — этим именам соответствует.
      name: "auth-storage",
      storage: createJSONStorage(() => secureStorage),
      partialize: (state) => ({
        accessToken: state.accessToken,
        user: state.user,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);
