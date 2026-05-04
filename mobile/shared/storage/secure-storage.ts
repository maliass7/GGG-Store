// ─── Адаптер expo-secure-store под Zustand persist ────────────────────────────
// Реализует интерфейс StateStorage (getItem/setItem/removeItem) поверх
// expo-secure-store, чтобы Zustand-стор мог хранить чувствительные данные
// (JWT-токен, user) в системном Keychain (iOS) / Keystore (Android).
//
// ВАЖНО: SecureStore имеет лимит ~2KB на ключ — для токена и компактного
// User-объекта этого достаточно. Корзину/избранное храним отдельно в
// AsyncStorage.

import * as SecureStore from "expo-secure-store";
import type { StateStorage } from "zustand/middleware";

export const secureStorage: StateStorage = {
  getItem: async (name) => {
    const value = await SecureStore.getItemAsync(name);
    return value ?? null;
  },
  setItem: async (name, value) => {
    await SecureStore.setItemAsync(name, value);
  },
  removeItem: async (name) => {
    await SecureStore.deleteItemAsync(name);
  },
};
